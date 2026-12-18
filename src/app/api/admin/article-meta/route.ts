import { NextResponse } from "next/server";
import { ZhipuAI } from "zhipuai";
import { createServerSupabaseAdmin, requireUser } from "@/lib/supabaseServer";
import { getClientIp, isRateLimited } from "@/lib/rateLimit";
import { stripMarkdown } from "@/lib/text";

export const runtime = "nodejs";
export const maxDuration = 30;

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 15;
const META_TIMEOUT_MS = 25_000;
const MAX_INPUT_CHARS = 50_000;
const MAX_CONTENT_CHARS = 6_000;
const MAX_OUTPUT_TOKENS = 700;

interface GeneratedArticleMeta {
  title: string;
  summary: string;
  category: string;
  tags: string[];
}

function getClient(): ZhipuAI | null {
  const apiKey = process.env.ZHIPU_API_KEY?.trim();
  if (!apiKey) return null;
  return new ZhipuAI({ apiKey });
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .replace(/^["'“”‘’\s]+|["'“”‘’\s]+$/g, "")
    .replace(/\s+/g, " ")
    .slice(0, maxLength)
    .trim();
}

function normalizeTags(raw: unknown): string[] {
  let values: unknown[] = [];
  if (Array.isArray(raw)) values = raw;
  else if (typeof raw === "string") values = raw.split(/[,，、\n]+/);

  const tags: string[] = [];
  const seen = new Set<string>();
  for (const item of values) {
    if (typeof item !== "string") continue;
    const cleaned = item
      .trim()
      .replace(/^#+/, "")
      .replace(/^["'“”‘’\s]+|["'“”‘’\s]+$/g, "")
      .replace(/\s+/g, " ")
      .slice(0, 20)
      .trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(cleaned);
    if (tags.length >= 6) break;
  }
  return tags;
}

function parseGeneratedMeta(raw: string): GeneratedArticleMeta | null {
  let text = raw.trim();
  text = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    text = text.slice(start, end + 1);
  }

  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const title = cleanText(parsed.title, 60);
    const summary = cleanText(parsed.summary, 220);
    const category = cleanText(parsed.category, 30).replace(/^#+/, "");
    const tags = normalizeTags(parsed.tags);
    if (!title && !summary && !category && tags.length === 0) return null;
    return { title, summary, category, tags };
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const ip = getClientIp(req);
  if (
    await isRateLimited(
      `article-meta:${user.id ?? ip}`,
      RATE_LIMIT_WINDOW_MS,
      RATE_LIMIT_MAX
    )
  ) {
    return NextResponse.json(
      { error: "生成过于频繁，请稍后再试" },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.startsWith("application/json")) {
    return NextResponse.json({ error: "请求格式不正确" }, { status: 415 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求格式不正确" }, { status: 400 });
  }

  const { title: rawTitle, content: rawContent } =
    (body as { title?: unknown; content?: unknown } | null) ?? {};
  const title = typeof rawTitle === "string" ? rawTitle.trim().slice(0, 120) : "";
  const content = typeof rawContent === "string" ? rawContent : "";

  if (!content.trim()) {
    return NextResponse.json(
      { error: "请先输入一些正文内容，AI 再根据正文生成信息" },
      { status: 400 }
    );
  }
  if (content.length > MAX_INPUT_CHARS) {
    return NextResponse.json({ error: "正文内容过长，无法生成" }, { status: 413 });
  }

  const plainContent = stripMarkdown(content).slice(0, MAX_CONTENT_CHARS);
  if (plainContent.trim().length < 20) {
    return NextResponse.json(
      { error: "正文内容太短，至少写一些内容后再让 AI 生成" },
      { status: 400 }
    );
  }

  const client = getClient();
  if (!client) {
    return NextResponse.json({ error: "AI 服务暂未配置" }, { status: 503 });
  }

  // 读取已有分类，让 AI 优先复用，避免分类碎片化
  let existingCategories: string[] = [];
  try {
    const admin = createServerSupabaseAdmin();
    const { data } = await admin
      .from("articles")
      .select("category")
      .not("category", "is", null)
      .neq("category", "");
    if (Array.isArray(data)) {
      existingCategories = Array.from(
        new Set(
          data
            .map((row) => String((row as { category?: unknown }).category ?? "").trim())
            .filter(Boolean)
        )
      ).slice(0, 24);
    }
  } catch {
    // 查询分类失败不影响生成
  }

  const systemPrompt = [
    "你是 Reality Blog 的文章编辑助手。请阅读用户提供的文章标题与 Markdown 正文，为文章生成准确的元数据。",
    "只输出一个 JSON 对象，不要输出 Markdown 代码块、解释或任何多余文字。",
    'JSON 格式：{"title":"...","summary":"...","category":"...","tags":["...","..."]}',
    "要求：",
    "1. title：简洁准确的中文标题，不超过 30 个汉字；如果已有标题请参考并优化，不要偏离正文。",
    "2. summary：80-120 个汉字的中文摘要，概括文章核心内容与价值，不要编造正文没有的信息。",
    existingCategories.length > 0
      ? `3. category：单个分类名称，2-8 个字；如果已有分类中有合适的请优先复用：${existingCategories.join("、")}。`
      : "3. category：单个分类名称，2-8 个字。",
    "4. tags：3-6 个简短标签（每个不超过 12 个字），不要带 # 号。",
  ].join("\n");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), META_TIMEOUT_MS);

  try {
    const completion = await client.chat.completions.create(
      {
        model: "glm-4-flash",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `标题：${title || "（暂无标题，请根据正文生成）"}\n\n正文：\n${plainContent}`,
          },
        ],
        temperature: 0.35,
        max_tokens: MAX_OUTPUT_TOKENS,
      },
      { signal: controller.signal, timeout: META_TIMEOUT_MS }
    );

    const rawText = completion.choices?.[0]?.message?.content ?? "";
    const meta = parseGeneratedMeta(rawText);
    if (!meta) {
      return NextResponse.json(
        { error: "AI 返回格式异常，请重试" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ...meta,
      tags: meta.tags.length > 0 ? meta.tags : [],
    });
  } catch (err) {
    console.error("Article meta AI Error:", err);
    const name = (err as { name?: string })?.name ?? "";
    if (name === "AbortError" || name === "APIUserAbortError") {
      return NextResponse.json(
        { error: "AI 响应超时，请稍后再试" },
        { status: 504 }
      );
    }
    return NextResponse.json(
      { error: "AI 服务异常，请稍后再试" },
      { status: 500 }
    );
  } finally {
    clearTimeout(timeout);
  }
}

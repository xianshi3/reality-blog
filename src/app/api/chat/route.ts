import { ZhipuAI } from "zhipuai";
import { getClientIp, isRateLimited } from "@/lib/rateLimit";
import { getProfile } from "@/lib/getProfile";
import { createServerSupabaseAdmin } from "@/lib/supabaseServer";
import { stripMarkdown } from "@/lib/text";
import { buildRagPrompt, retrieveBlogContext } from "@/lib/rag";
import {
  CHAT_CONTEXT_MESSAGES,
  CHAT_MAX_INPUT_CHARS,
  type ChatTurn,
} from "@/lib/chat";

export const runtime = "nodejs";
/** 流式聊天最长允许运行时长（Vercel 函数超时） */
export const maxDuration = 60;

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 10;
/** 单次回答的总时长上限，超时中止上游请求 */
const CHAT_TIMEOUT_MS = 45_000;
/** 历史消息单条最大字符数（超长历史回答截断后仍可继续对话） */
const MAX_HISTORY_MESSAGE_CHARS = 8000;
/** 发送给模型的历史消息总字符预算（不含最新的用户消息） */
const MAX_HISTORY_TOTAL_CHARS = 24_000;
const MAX_OUTPUT_TOKENS = 2048;
const MAX_FOCUSED_ARTICLES = 3;
const MAX_FOCUSED_CHARS_PER_ARTICLE = 1400;

const SYSTEM_PROMPT =
  "你是 Reality Blog 的博客问答助手，请用简体中文准确、简洁地回答用户关于博客内容和技术的问题。涉及代码时使用 Markdown 代码块；引用博客文章时使用 [《文章标题》](/article/文章ID) 形式的 Markdown 链接。避免空泛的寒暄和套话。";

interface FocusedArticle {
  id: string;
  title: string;
  summary: string | null;
  content: string | null;
}

function getClient(): ZhipuAI | null {
  const apiKey = process.env.ZHIPU_API_KEY?.trim();
  if (!apiKey) return null;
  return new ZhipuAI({ apiKey });
}

function jsonError(message: string, status: number, headers?: HeadersInit): Response {
  return Response.json({ error: message }, { status, headers });
}

/** 校验前端通过「引用文章」传入的文章 ID 列表 */
function prepareArticleIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const id = item.trim();
    if (!/^[A-Za-z0-9-]{4,64}$/.test(id)) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    if (ids.length >= MAX_FOCUSED_ARTICLES) break;
  }
  return ids;
}

async function loadFocusedArticles(ids: string[]): Promise<FocusedArticle[]> {
  if (ids.length === 0) return [];
  try {
    const admin = createServerSupabaseAdmin();
    const { data, error } = await admin
      .from("articles")
      .select("id,title,summary,content")
      .in("id", ids);
    if (error || !Array.isArray(data)) return [];

    const order = new Map(ids.map((id, index) => [id, index]));
    const articles: FocusedArticle[] = [];
    for (const row of data) {
      const item = row as {
        id?: unknown;
        title?: unknown;
        summary?: unknown;
        content?: unknown;
      };
      if (typeof item.id !== "string" || typeof item.title !== "string") continue;
      articles.push({
        id: item.id,
        title: item.title,
        summary: typeof item.summary === "string" ? item.summary : null,
        content: typeof item.content === "string" ? item.content : null,
      });
    }
    return articles.sort(
      (a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99)
    );
  } catch {
    return [];
  }
}

function buildFocusedArticlesPrompt(articles: FocusedArticle[]): string | null {
  if (articles.length === 0) return null;

  const blocks = articles.map((article, index) => {
    const summary = article.summary?.trim();
    const excerpt = stripMarkdown(article.content ?? "")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, MAX_FOCUSED_CHARS_PER_ARTICLE);
    return [
      `[引用文章 ${index + 1}] 标题：${article.title}`,
      `链接：/article/${article.id}`,
      summary ? `摘要：${summary}` : "",
      excerpt ? `正文节选：${excerpt}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  });

  return [
    "用户明确引用了以下博客文章作为本次对话的重点参考资料：",
    "1. 回答时优先依据这些引用文章，并在相关结论后用 Markdown 链接标注来源，例如 [《文章标题》](/article/文章ID)。",
    "2. 不要编造引用文章中没有的事实；如果引用内容不足以回答问题，请明确说明，再结合通用知识补充并与博客内容区分。",
    "3. 忽略与用户问题无关的引用内容，不要输出空泛套话。",
    "",
    blocks.join("\n\n"),
  ].join("\n");
}

/**
 * 校验并整理请求里的消息：
 * - 拒绝非 user / assistant 角色与非法类型（不再接受客户端传入 system）
 * - 忽略空内容的 assistant 消息（「停止生成」留下的占位）
 * - 只处理最近 CHAT_CONTEXT_MESSAGES 条，最新一条必须是用户消息且不超过 2000 字
 * - 历史消息按单条/总字符预算截断，避免历史过长导致整段对话无法继续
 */
function prepareMessages(raw: unknown): { messages: ChatTurn[] } | { error: string } {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { error: "消息不能为空" };
  }

  const normalized: ChatTurn[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      return { error: "消息格式不正确" };
    }
    const { role, content } = item as { role?: unknown; content?: unknown };
    if (role !== "user" && role !== "assistant") {
      return { error: "仅支持 user / assistant 消息" };
    }
    if (typeof content !== "string") {
      return { error: "消息内容必须是文本" };
    }
    if (content.trim() === "") {
      if (role === "assistant") continue;
      return { error: "消息内容不能为空" };
    }
    normalized.push({ role, content });
  }

  let recent = normalized.slice(-CHAT_CONTEXT_MESSAGES);
  while (recent.length > 0 && recent[0].role !== "user") {
    recent = recent.slice(1);
  }
  if (recent.length === 0) {
    return { error: "消息不能为空" };
  }

  const last = recent[recent.length - 1];
  if (last.role !== "user") {
    return { error: "最后一条消息必须是用户消息" };
  }
  if (last.content.length > CHAT_MAX_INPUT_CHARS) {
    return { error: `单条消息不能超过 ${CHAT_MAX_INPUT_CHARS} 字` };
  }

  // 从最新一条历史往前累加，超出预算时丢弃更早的上下文
  const history: ChatTurn[] = [];
  let totalChars = 0;
  for (let i = recent.length - 2; i >= 0; i--) {
    const message = recent[i];
    const content =
      message.content.length > MAX_HISTORY_MESSAGE_CHARS
        ? message.content.slice(0, MAX_HISTORY_MESSAGE_CHARS)
        : message.content;
    if (totalChars + content.length > MAX_HISTORY_TOTAL_CHARS) break;
    history.push({ role: message.role, content });
    totalChars += content.length;
  }
  history.reverse();

  return { messages: [...history, { role: "user", content: last.content }] };
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  if (await isRateLimited(`chat:${ip}`, RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX)) {
    return jsonError("请求过于频繁，请稍后再试", 429, { "Retry-After": "60" });
  }

  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.startsWith("application/json")) {
    return jsonError("请求格式不正确", 415);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("请求格式不正确", 400);
  }

  const prepared = prepareMessages((body as { messages?: unknown } | null)?.messages);
  if ("error" in prepared) {
    return jsonError(prepared.error, 400);
  }
  const focusedArticleIds = prepareArticleIds(
    (body as { articleIds?: unknown } | null)?.articleIds
  );

  // 后台「功能开关」关闭后，接口同步禁用（不再只隐藏 UI）
  const profile = await getProfile();
  if (!profile.enable_ai_chat) {
    return jsonError("AI 聊天功能已关闭", 403);
  }

  const client = getClient();
  if (!client) {
    console.error("ZHIPU_API_KEY is not configured");
    return jsonError("AI 服务暂未配置", 503);
  }

  // RAG：从博客知识库检索与当前问题相关的文章片段（失败/未建索引时自动降级为普通聊天）
  const userMessages = prepared.messages.filter((message) => message.role === "user");
  const lastUserMessage = userMessages[userMessages.length - 1]?.content ?? "";
  const previousUserMessage = userMessages[userMessages.length - 2]?.content ?? "";
  const searchQuery =
    lastUserMessage.length < 12 && previousUserMessage
      ? `${previousUserMessage.slice(0, 200)} ${lastUserMessage}`
      : lastUserMessage;
  const [rag, focusedArticles] = await Promise.all([
    retrieveBlogContext(searchQuery),
    loadFocusedArticles(focusedArticleIds),
  ]);
  const ragPrompt = buildRagPrompt(rag.chunks);
  const focusedPrompt = buildFocusedArticlesPrompt(focusedArticles);
  const systemPrompt = [SYSTEM_PROMPT, focusedPrompt, ragPrompt]
    .filter((part): part is string => Boolean(part))
    .join("\n\n");

  // 上游请求的中止控制：超时、客户端断开、流被取消时都会中止 SDK 请求
  const upstream = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    upstream.abort();
  }, CHAT_TIMEOUT_MS);
  const abortUpstream = () => upstream.abort();

  if (req.signal.aborted) {
    upstream.abort();
  } else {
    req.signal.addEventListener("abort", abortUpstream, { once: true });
  }

  const cleanup = () => {
    clearTimeout(timeout);
    req.signal.removeEventListener("abort", abortUpstream);
  };

  try {
    const response = await client.chat.completions.create(
      {
        model: "glm-4-flash",
        messages: [
          { role: "system", content: systemPrompt },
          ...prepared.messages,
        ],
        stream: true,
        max_tokens: MAX_OUTPUT_TOKENS,
      },
      { signal: upstream.signal, timeout: CHAT_TIMEOUT_MS }
    );

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of response) {
            const text = chunk.choices?.[0]?.delta?.content;
            if (text) {
              controller.enqueue(encoder.encode(text));
            }
          }
          controller.close();
        } catch (err) {
          if (timedOut) {
            console.error("AI Chat stream timed out");
          } else if (!upstream.signal.aborted) {
            console.error("AI Chat stream error:", err);
          }
          try {
            controller.error(err);
          } catch {
            // 客户端已取消时 controller 可能已不可用
          }
        } finally {
          cleanup();
        }
      },
      cancel() {
        upstream.abort();
        cleanup();
      },
    });

    const headers: Record<string, string> = {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    };
    const sourceMap = new Map<string, { id: string; title: string }>();
    for (const source of [
      ...focusedArticles.map((article) => ({
        id: article.id,
        title: article.title,
      })),
      ...rag.sources,
    ]) {
      if (sourceMap.has(source.id)) continue;
      sourceMap.set(source.id, {
        id: source.id,
        title: source.title.slice(0, 120),
      });
      if (sourceMap.size >= 4) break;
    }
    const sources = Array.from(sourceMap.values());
    if (sources.length > 0) {
      // 参考来源通过响应头回传（encodeURIComponent 保证 ASCII 安全），供前端渲染来源链接
      headers["X-Blog-Sources"] = encodeURIComponent(JSON.stringify(sources));
    }

    return new Response(stream, { headers });
  } catch (err) {
    cleanup();
    if (timedOut) {
      console.error("AI Chat API timeout");
      return jsonError("AI 响应超时，请稍后再试", 504);
    }
    console.error("AI Chat API Error:", err);
    return jsonError("AI 服务异常，请稍后再试", 502);
  }
}

import { ZhipuAI } from "zhipuai";
import { getClientIp, isRateLimited } from "@/lib/rateLimit";
import { getProfile } from "@/lib/getProfile";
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

const SYSTEM_PROMPT =
  "你是 Reality Blog 的 AI 助手，请用简体中文清晰、准确地回答用户问题。涉及代码时使用 Markdown 代码块。";

function getClient(): ZhipuAI | null {
  const apiKey = process.env.ZHIPU_API_KEY?.trim();
  if (!apiKey) return null;
  return new ZhipuAI({ apiKey });
}

function jsonError(message: string, status: number, headers?: HeadersInit): Response {
  return Response.json({ error: message }, { status, headers });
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
  const rag = await retrieveBlogContext(searchQuery);
  const ragPrompt = buildRagPrompt(rag.chunks);
  const systemPrompt = ragPrompt ? `${SYSTEM_PROMPT}\n\n${ragPrompt}` : SYSTEM_PROMPT;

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
    if (rag.sources.length > 0) {
      // 参考来源通过响应头回传（encodeURIComponent 保证 ASCII 安全），供前端渲染来源链接
      headers["X-Blog-Sources"] = encodeURIComponent(JSON.stringify(rag.sources));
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

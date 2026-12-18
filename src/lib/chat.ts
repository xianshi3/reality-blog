/**
 * AI 聊天前后端共享的常量与纯函数。
 *
 * 之前前端发送完整历史、后端按「整段历史」校验（每条 ≤2000 字、最多 20 条），
 * 导致长对话或一条长回复之后请求永远 400。这里统一裁剪逻辑：
 * 前端发送前裁剪，后端再做一次防御性裁剪，只对「最新一条用户消息」做严格长度限制。
 */

import type { ChatSource } from "@/types/message";

export type ChatRole = "user" | "assistant";

export interface ChatTurn {
  role: ChatRole;
  content: string;
}

/** 单条用户输入的最大长度（与输入框 maxLength 保持一致） */
export const CHAT_MAX_INPUT_CHARS = 2000;

/** 发送给模型的最大上下文条数（最近的对话，含最新一条用户消息） */
export const CHAT_CONTEXT_MESSAGES = 20;

/**
 * 发送前整理对话历史：
 * - 只保留合法的 user / assistant 消息
 * - 过滤内容为空的 assistant 消息（「停止生成」可能留下占位）
 * - 只保留最近 CHAT_CONTEXT_MESSAGES 条，并保证以 user 消息开头
 */
export function buildChatRequestMessages(
  messages: ReadonlyArray<{ role: string; content: string }>
): ChatTurn[] {
  const cleaned: ChatTurn[] = [];

  for (const message of messages) {
    if (message.role !== "user" && message.role !== "assistant") continue;
    if (typeof message.content !== "string") continue;
    if (message.role === "assistant" && message.content.trim() === "") continue;
    cleaned.push({ role: message.role, content: message.content });
  }

  const recent = cleaned.slice(-CHAT_CONTEXT_MESSAGES);
  while (recent.length > 0 && recent[0].role !== "user") {
    recent.shift();
  }

  return recent;
}

/** 解析 `/api/chat` 响应头里的 RAG 参考来源（服务端 encodeURIComponent 过的 JSON） */
export function parseChatSourcesHeader(value: string | null): ChatSource[] | undefined {
  if (!value) return undefined;

  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(value));
    if (!Array.isArray(parsed)) return undefined;

    const sources: ChatSource[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const { id, title } = item as { id?: unknown; title?: unknown };
      if (typeof id !== "string" || typeof title !== "string") continue;
      if (!/^[A-Za-z0-9-]{4,64}$/.test(id)) continue;
      if (sources.some((source) => source.id === id)) continue;
      sources.push({ id, title: title.slice(0, 120) });
      if (sources.length >= 4) break;
    }
    return sources.length > 0 ? sources : undefined;
  } catch {
    return undefined;
  }
}

/** 从失败的 AI 接口响应中提取可读的错误信息（后端返回 JSON `{ error }`） */
export async function readApiError(res: Response): Promise<string> {
  try {
    const text = await res.text();
    if (text) {
      try {
        const data = JSON.parse(text) as { error?: unknown };
        if (typeof data?.error === "string" && data.error.trim()) {
          return data.error;
        }
      } catch {
        // 非 JSON，直接使用文本
      }
      return text.slice(0, 200);
    }
  } catch {
    // ignore
  }

  if (res.status === 429) return "请求过于频繁，请稍后再试";
  if (res.status === 403) return "AI 功能已关闭";
  return `请求失败（${res.status}），请稍后再试`;
}

// types/message.ts

export interface ChatSource {
  id: string;
  title: string;
}

export interface Message {
  role: "user" | "assistant";  // 角色可以是 'user' 或 'assistant'
  content: string;            // 消息内容是一个字符串
  /** RAG 检索命中的博客文章来源（仅 assistant 消息可能有） */
  sources?: ChatSource[];
}

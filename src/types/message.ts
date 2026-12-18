// types/message.ts

export interface ChatSource {
  id: string;
  title: string;
}

export interface Message {
  role: "user" | "assistant";
  content: string;
  /** RAG 检索命中的博客文章来源，仅 assistant 消息会携带 */
  sources?: ChatSource[];
}

/** 全屏聊天文章库使用的轻量文章信息 */
export interface ChatArticle {
  id: string;
  title: string;
  summary: string;
  category: string;
  date: string;
  tags: string[];
}

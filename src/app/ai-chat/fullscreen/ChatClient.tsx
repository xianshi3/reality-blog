"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import MermaidDiagram from "@/components/common/MermaidDiagram";
import {
  getChildCodeClassName,
  getMermaidCode,
  markdownToText,
} from "@/lib/markdownText";
import { chatRehypePlugins, chatRemarkPlugins } from "@/lib/markdownPlugins";
import {
  buildChatRequestMessages,
  CHAT_MAX_INPUT_CHARS,
  parseChatSourcesHeader,
  readApiError,
} from "@/lib/chat";
import type { ChatArticle, ChatSource } from "@/types/message";
import {
  FiArrowDown,
  FiArrowUpRight,
  FiBookOpen,
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiCopy,
  FiDownload,
  FiEdit3,
  FiHome,
  FiMenu,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiSend,
  FiSquare,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import styles from "./fullscreen-chat.module.css";

type Message = {
  role: "user" | "assistant";
  content: string;
  id: string;
  timestamp: number;
  /** RAG / 引用文章返回的博客来源 */
  sources?: ChatSource[];
  /** 用户发送这条消息时引用的文章 */
  referencedArticles?: ChatSource[];
};

type Conversation = {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  messageCount: number;
};

type MarkdownComponents = NonNullable<
  React.ComponentProps<typeof ReactMarkdown>["components"]
>;

const STORAGE_KEY = "ai-chat-conversations";
const CURRENT_ID_KEY = "ai-chat-current-id";
const SIDEBAR_COLLAPSED_KEY = "ai-chat-sidebar-collapsed";
const MAX_TITLE_LENGTH = 40;
const MAX_REFERENCED_ARTICLES = 3;

const STARTERS = [
  {
    title: "最近更新",
    desc: "最近更新了哪些文章？",
    prompt: "最近更新了哪些文章？",
  },
  {
    title: "按主题查找",
    desc: "推荐几篇关于前端开发的文章",
    prompt: "推荐几篇关于前端开发的文章",
  },
  {
    title: "实战与踩坑",
    desc: "博客里有哪些实战踩坑与解决方案？",
    prompt: "博客里有哪些实战踩坑与解决方案？",
  },
];

const SINGLE_ARTICLE_PROMPTS = [
  "总结这篇文章的核心内容",
  "提炼文章中的关键要点",
  "这篇文章适合哪些读者？",
];

const MULTI_ARTICLE_PROMPTS = [
  "总结这些文章的共同主题",
  "对比这些文章的核心观点",
  "如果只读一篇，推荐哪一篇？",
];

function generateId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function sanitizeSources(raw: unknown): ChatSource[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const sources: ChatSource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const { id, title } = item as { id?: unknown; title?: unknown };
    if (typeof id !== "string" || typeof title !== "string") continue;
    if (!/^[A-Za-z0-9-]{4,64}$/.test(id)) continue;
    if (sources.some((source) => source.id === id)) continue;
    sources.push({ id, title: title.slice(0, 120) });
    if (sources.length >= 4) break;
  }
  return sources.length > 0 ? sources : undefined;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 降级到 execCommand
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function generateTitle(messages: Message[]): string {
  const firstUser = messages.find((message) => message.role === "user");
  if (!firstUser) return "新对话";
  const text = firstUser.content.replace(/\n/g, " ").trim();
  return text.length > MAX_TITLE_LENGTH
    ? `${text.slice(0, MAX_TITLE_LENGTH)}…`
    : text;
}

function getStoredConversations(): Conversation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const conversations: Conversation[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const rawConv = item as Partial<Conversation>;
      if (typeof rawConv.id !== "string" || !Array.isArray(rawConv.messages)) {
        continue;
      }
      const messages: Message[] = [];
      for (const rawMsg of rawConv.messages) {
        if (!rawMsg || typeof rawMsg !== "object") continue;
        const msg = rawMsg as Partial<Message> & {
          id?: unknown;
          timestamp?: unknown;
        };
        if (msg.role !== "user" && msg.role !== "assistant") continue;
        if (typeof msg.content !== "string") continue;
        messages.push({
          role: msg.role,
          content: msg.content,
          id: typeof msg.id === "string" ? msg.id : generateId(),
          timestamp:
            typeof msg.timestamp === "number" ? msg.timestamp : Date.now(),
          sources: msg.role === "assistant" ? sanitizeSources(msg.sources) : undefined,
          referencedArticles:
            msg.role === "user"
              ? sanitizeSources(msg.referencedArticles)
              : undefined,
        });
      }
      if (messages.length === 0) continue;
      const updatedAt =
        typeof rawConv.updatedAt === "number" ? rawConv.updatedAt : Date.now();
      conversations.push({
        id: rawConv.id,
        title:
          typeof rawConv.title === "string" && rawConv.title.trim()
            ? rawConv.title
            : generateTitle(messages),
        messages,
        createdAt:
          typeof rawConv.createdAt === "number" ? rawConv.createdAt : updatedAt,
        updatedAt,
        messageCount: messages.length,
      });
    }
    return conversations;
  } catch {
    return [];
  }
}

function saveConversations(conversations: Conversation[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
  } catch {
    // 本地存储不可用时忽略
  }
}

function getCurrentConversationId(): string | null {
  try {
    return localStorage.getItem(CURRENT_ID_KEY);
  } catch {
    return null;
  }
}

function setCurrentConversationId(id: string | null) {
  try {
    if (id) localStorage.setItem(CURRENT_ID_KEY, id);
    else localStorage.removeItem(CURRENT_ID_KEY);
  } catch {
    // ignore
  }
}

function formatConversationDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "昨天";
  return date.toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
}

function formatMessageTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatArticleDate(date?: string | null): string {
  if (!date) return "";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date.slice(0, 10);
  return parsed.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

/* ===== Markdown 渲染 ===== */

function CopyButton({ text, compact = false }: { text: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyToClipboard(text);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`${styles.codeCopy} ${compact ? styles.codeCopyCompact : ""}`}
      title={copied ? "已复制" : "复制代码"}
      aria-label={copied ? "已复制代码" : "复制代码"}
    >
      {copied ? <FiCheck /> : <FiCopy />}
      <span>{copied ? "已复制" : "复制"}</span>
    </button>
  );
}

function PreBlock({ children }: { children?: React.ReactNode }) {
  const mermaidCode = getMermaidCode(children);
  if (mermaidCode !== null) {
    return <MermaidDiagram code={mermaidCode} />;
  }

  const className = getChildCodeClassName(children);
  const languageMatch = /language-([\w-]+)/.exec(className ?? "");
  const raw = markdownToText(children).replace(/\n$/, "");

  return (
    <div className={styles.codeBlock}>
      <div className={styles.codeBar}>
        <span className={styles.codeLang}>{languageMatch?.[1] ?? "text"}</span>
        <CopyButton text={raw} />
      </div>
      <pre className={styles.codePre}>{children}</pre>
    </div>
  );
}

const MARKDOWN_COMPONENTS: MarkdownComponents = {
  pre: ({ children }) => <PreBlock>{children}</PreBlock>,
  a: ({ href, children }) => {
    if (typeof href === "string" && href.startsWith("/")) {
      return <Link href={href}>{children}</Link>;
    }
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  },
  img: ({ src, alt }) => (
    // 文章里的外链图片懒加载，避免长回答一次加载全部图片
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={typeof src === "string" ? src : undefined}
      alt={alt ?? ""}
      loading="lazy"
      decoding="async"
    />
  ),
  table: ({ children }) => (
    <div className={styles.tableWrap}>
      <table>{children}</table>
    </div>
  ),
};

/* ===== 主组件 ===== */

export default function FullscreenChat({
  initialArticles = [],
}: {
  initialArticles?: ChatArticle[];
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConvId, setCurrentConvId] = useState<string | null>(null);
  const [conversationQuery, setConversationQuery] = useState("");

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  const [articlePanelOpen, setArticlePanelOpen] = useState(false);
  const [articleQuery, setArticleQuery] = useState("");
  const [selectedArticleIds, setSelectedArticleIds] = useState<string[]>([]);
  const [articleNotice, setArticleNotice] = useState("");

  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  const [isNearBottom, setIsNearBottom] = useState(true);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const chatAreaRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nearBottomRef = useRef(true);
  const forceScrollRef = useRef(true);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoredRef = useRef(false);

  const articleMap = useMemo(() => {
    const map = new Map<string, ChatArticle>();
    for (const article of initialArticles) {
      map.set(article.id, article);
    }
    return map;
  }, [initialArticles]);

  const selectedArticles = useMemo(
    () =>
      selectedArticleIds
        .map((id) => articleMap.get(id))
        .filter((article): article is ChatArticle => Boolean(article)),
    [selectedArticleIds, articleMap]
  );

  const filteredArticles = useMemo(() => {
    const query = articleQuery.trim().toLowerCase();
    if (!query) return initialArticles;
    return initialArticles.filter((article) => {
      const haystack = [
        article.title,
        article.summary,
        article.category,
        ...(article.tags ?? []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [initialArticles, articleQuery]);

  const filteredConversations = useMemo(() => {
    const query = conversationQuery.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((conversation) =>
      conversation.title.toLowerCase().includes(query)
    );
  }, [conversations, conversationQuery]);

  const clearFlushTimer = useCallback(() => {
    if (flushTimerRef.current !== null) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
  }, []);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = chatAreaRef.current;
    if (!el) return;
    if (smooth) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    } else {
      el.scrollTop = el.scrollHeight;
    }
    nearBottomRef.current = true;
    setIsNearBottom(true);
  }, []);

  const handleChatScroll = useCallback(() => {
    const el = chatAreaRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 72;
    nearBottomRef.current = near;
    setIsNearBottom((prev) => (prev === near ? prev : near));
  }, []);

  const persistConversations = useCallback(
    (msgs: Message[], convId: string | null) => {
      if (msgs.length === 0) return;
      const id = convId || generateId();
      if (!convId) setCurrentConvId(id);
      const now = Date.now();
      const title = generateTitle(msgs);

      setConversations((prev) => {
        const existing = prev.findIndex((conversation) => conversation.id === id);
        const entry: Conversation = {
          id,
          title,
          messages: msgs,
          createdAt: existing >= 0 ? prev[existing].createdAt : now,
          updatedAt: now,
          messageCount: msgs.length,
        };
        const next =
          existing >= 0
            ? [
                entry,
                ...prev.slice(0, existing),
                ...prev.slice(existing + 1),
              ]
            : [entry, ...prev];
        saveConversations(next);
        setCurrentConversationId(id);
        return next;
      });
    },
    []
  );

  // 初始化：本地对话、侧栏折叠、桌面断点与文章库默认状态
  useEffect(() => {
    setConversations(getStoredConversations());
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1");
    } catch {
      // ignore
    }

    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const articlesQuery = window.matchMedia("(min-width: 1180px)");

    const syncDesktop = () => {
      setIsDesktop(desktopQuery.matches);
      if (!desktopQuery.matches) setSidebarOpen(false);
    };
    syncDesktop();
    if (articlesQuery.matches) setArticlePanelOpen(true);

    desktopQuery.addEventListener("change", syncDesktop);
    return () => desktopQuery.removeEventListener("change", syncDesktop);
  }, []);

  // 恢复浮窗交接消息，或上次停留的本地对话
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;

    try {
      let raw = sessionStorage.getItem("ai-chat-handoff");
      if (raw) {
        sessionStorage.removeItem("ai-chat-handoff");
      } else {
        raw = localStorage.getItem("ai-chat-handoff");
        if (raw) localStorage.removeItem("ai-chat-handoff");
      }

      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const formatted: Message[] = [];
          parsed.forEach((item, index) => {
            if (!item || typeof item !== "object") return;
            const { role, content, timestamp, sources } = item as {
              role?: unknown;
              content?: unknown;
              timestamp?: unknown;
              sources?: unknown;
            };
            if (role !== "user" && role !== "assistant") return;
            if (typeof content !== "string") return;
            if (role === "assistant" && content.trim() === "") return;
            formatted.push({
              role,
              content,
              id: generateId(),
              timestamp:
                typeof timestamp === "number"
                  ? timestamp
                  : Date.now() + index,
              sources: role === "assistant" ? sanitizeSources(sources) : undefined,
            });
          });
          if (formatted.length > 0) {
            setMessages(formatted);
            setCurrentConvId(generateId());
            return;
          }
        }
      }
    } catch (err) {
      console.error("Failed to restore chat handoff:", err);
    }

    const savedId = getCurrentConversationId();
    if (savedId) {
      const saved = getStoredConversations();
      const found = saved.find((conversation) => conversation.id === savedId);
      if (found) {
        setMessages(found.messages);
        setCurrentConvId(found.id);
      }
    }
  }, []);

  // 对话记录持久化（流式生成结束或停止后保存）
  useEffect(() => {
    if (messages.length > 0 && !loading) {
      persistConversations(messages, currentConvId);
    }
  }, [messages, loading, currentConvId, persistConversations]);

  // 输入框自动增高
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [input]);

  // 新消息自动跟随底部
  useEffect(() => {
    if (!nearBottomRef.current && !forceScrollRef.current) return;
    forceScrollRef.current = false;
    const el = chatAreaRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loading]);

  // 编辑消息输入框聚焦
  useEffect(() => {
    if (!editingMsgId) return;
    const el = editTextareaRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editingMsgId]);

  // 卸载清理
  useEffect(() => {
    return () => {
      const controller = abortRef.current;
      abortRef.current = null;
      controller?.abort();
      clearFlushTimer();
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, [clearFlushTimer]);

  const sendMessages = useCallback(
    async (msgs: Message[]) => {
      setError(null);

      const assistantId = generateId();
      const assistantMsg: Message = {
        role: "assistant",
        content: "",
        id: assistantId,
        timestamp: Date.now() + 1,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setLoading(true);

      const controller = new AbortController();
      abortRef.current = controller;
      let timedOut = false;
      const timeout = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 60_000);

      let aiText = "";

      const removeEmptyAssistant = () => {
        setMessages((prev) =>
          prev.filter(
            (message) =>
              !(message.id === assistantId && message.content.trim() === "")
          )
        );
      };

      const flushAssistant = () => {
        setMessages((prev) =>
          prev.map((message) =>
            message.id === assistantId
              ? { ...message, content: aiText }
              : message
          )
        );
      };

      const scheduleFlush = () => {
        if (flushTimerRef.current !== null) return;
        flushTimerRef.current = setTimeout(() => {
          flushTimerRef.current = null;
          flushAssistant();
        }, 55);
      };

      try {
        const lastUser = [...msgs].reverse().find((m) => m.role === "user");
        const articleIds = (lastUser?.referencedArticles ?? [])
          .map((article) => article.id)
          .filter(Boolean)
          .slice(0, MAX_REFERENCED_ARTICLES);

        const payload: {
          messages: ReturnType<typeof buildChatRequestMessages>;
          articleIds?: string[];
        } = {
          messages: buildChatRequestMessages(msgs),
        };
        if (articleIds.length > 0) payload.articleIds = articleIds;

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (!res.ok) throw new Error(await readApiError(res));
        if (!res.body) throw new Error("响应为空，请重试");

        const sources = parseChatSourcesHeader(res.headers.get("x-blog-sources"));
        if (sources) {
          setMessages((prev) =>
            prev.map((message) =>
              message.id === assistantId ? { ...message, sources } : message
            )
          );
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          if (!text) continue;
          aiText += text;
          scheduleFlush();
        }

        const tail = decoder.decode();
        if (tail) aiText += tail;
        clearFlushTimer();

        if (!aiText.trim()) {
          removeEmptyAssistant();
          if (abortRef.current === controller) {
            setError("没有收到有效回答，请重试");
          }
        } else {
          flushAssistant();
        }
      } catch (err: unknown) {
        clearFlushTimer();
        const aborted =
          controller.signal.aborted ||
          (err instanceof Error && err.name === "AbortError");

        if (aborted) {
          if (aiText.trim()) {
            setMessages((prev) =>
              prev.map((message) =>
                message.id === assistantId
                  ? { ...message, content: aiText }
                  : message
              )
            );
          } else {
            removeEmptyAssistant();
          }
          if (timedOut && abortRef.current === controller) {
            setError("回答超时，请重试");
          }
          return;
        }

        console.error("Chat error:", err);
        removeEmptyAssistant();
        if (abortRef.current === controller) {
          setError(
            err instanceof Error && err.message
              ? err.message
              : "发送失败，请重试"
          );
        }
      } finally {
        clearTimeout(timeout);
        clearFlushTimer();
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoading(false);
          textareaRef.current?.focus();
        }
      }
    },
    [clearFlushTimer]
  );

  const handleSend = useCallback(
    (overrideText?: string) => {
      if (loading) return;
      const content = (overrideText ?? input).trim();
      if (!content) return;

      const references: ChatSource[] = selectedArticles.map((article) => ({
        id: article.id,
        title: article.title,
      }));
      const userMsg: Message = {
        role: "user",
        content,
        id: generateId(),
        timestamp: Date.now(),
        referencedArticles: references.length > 0 ? references : undefined,
      };
      const nextMessages = [...messages, userMsg];

      forceScrollRef.current = true;
      setMessages(nextMessages);
      setInput("");
      setError(null);
      setArticleNotice("");

      void sendMessages(nextMessages);
    },
    [input, loading, messages, selectedArticles, sendMessages]
  );

  const handleStop = useCallback(() => {
    const controller = abortRef.current;
    if (!controller) return;
    abortRef.current = null;
    controller.abort();
    clearFlushTimer();
    setLoading(false);
  }, [clearFlushTimer]);

  const handleRetry = useCallback(
    (userMsgIndex: number) => {
      if (loading) return;
      const msgs = messages.slice(0, userMsgIndex + 1);
      if (msgs.length === 0) return;
      setMessages(msgs);
      void sendMessages(msgs);
    },
    [loading, messages, sendMessages]
  );

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (!loading) handleSend();
  };

  const handleNewChat = () => {
    const controller = abortRef.current;
    abortRef.current = null;
    controller?.abort();
    clearFlushTimer();
    setMessages([]);
    setInput("");
    setLoading(false);
    setError(null);
    setCurrentConvId(null);
    setEditingMsgId(null);
    setEditContent("");
    setConversationQuery("");
    setSelectedArticleIds([]);
    setArticleNotice("");
    setSidebarOpen(false);
    forceScrollRef.current = true;
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleToggleCollapse = () => {
    if (!isDesktop) return;
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleMenuButton = () => {
    if (isDesktop) handleToggleCollapse();
    else setSidebarOpen(true);
  };

  const handleLoadConversation = (conversation: Conversation) => {
    const controller = abortRef.current;
    abortRef.current = null;
    controller?.abort();
    clearFlushTimer();
    setLoading(false);
    setMessages(conversation.messages);
    setCurrentConvId(conversation.id);
    setError(null);
    setEditingMsgId(null);
    setSelectedArticleIds([]);
    setArticleNotice("");
    setSidebarOpen(false);
    nearBottomRef.current = true;
    setIsNearBottom(true);
  };

  const handleDeleteConversation = (
    e: React.MouseEvent,
    id: string
  ) => {
    e.stopPropagation();
    setConversations((prev) => {
      const next = prev.filter((conversation) => conversation.id !== id);
      saveConversations(next);
      return next;
    });
    if (currentConvId === id) {
      setMessages([]);
      setCurrentConvId(null);
      setError(null);
      setEditingMsgId(null);
    }
  };

  const handleCopyMessage = async (message: Message) => {
    const ok = await copyToClipboard(message.content);
    if (!ok) return;
    setCopiedMsgId(message.id);
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => setCopiedMsgId(null), 1800);
  };

  const handleExportMarkdown = () => {
    if (messages.length === 0) return;
    let md = "# Reality AI 对话记录\n\n";
    md += `> 导出时间：${new Date().toLocaleString("zh-CN")}\n\n`;

    for (const msg of messages) {
      md += `## ${msg.role === "user" ? "你" : "Reality AI"}\n\n`;
      if (msg.referencedArticles?.length) {
        md += `引用文章：${msg.referencedArticles
          .map((article) => `《${article.title}》`)
          .join("、")}\n\n`;
      }
      md += `${msg.content}\n\n`;
      if (msg.sources?.length) {
        md += "参考文章：\n";
        md += msg.sources
          .map((source) => `- [${source.title}](/article/${source.id})`)
          .join("\n");
        md += "\n\n";
      }
    }

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `reality-ai-chat-${Date.now()}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleEditStart = (message: Message) => {
    if (loading) return;
    setEditingMsgId(message.id);
    setEditContent(message.content);
  };

  const handleEditCancel = () => {
    setEditingMsgId(null);
    setEditContent("");
  };

  const handleEditSave = () => {
    if (!editingMsgId || !editContent.trim() || loading) return;
    const index = messages.findIndex((message) => message.id === editingMsgId);
    if (index < 0) return;

    const updated: Message = {
      ...messages[index],
      content: editContent.trim(),
    };
    const truncated = messages.slice(0, index + 1);
    truncated[index] = updated;

    setMessages(truncated);
    setEditingMsgId(null);
    setEditContent("");
    void sendMessages(truncated);
  };

  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleEditSave();
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleEditCancel();
    }
  };

  const toggleArticle = useCallback(
    (articleId: string) => {
      setArticleNotice("");
      if (selectedArticleIds.includes(articleId)) {
        setSelectedArticleIds((prev) =>
          prev.filter((id) => id !== articleId)
        );
        return;
      }
      if (selectedArticleIds.length >= MAX_REFERENCED_ARTICLES) {
        setArticleNotice(
          `最多同时引用 ${MAX_REFERENCED_ARTICLES} 篇文章，请先取消一篇`
        );
        return;
      }
      setSelectedArticleIds((prev) => [...prev, articleId]);
    },
    [selectedArticleIds]
  );

  const removeArticle = useCallback((articleId: string) => {
    setArticleNotice("");
    setSelectedArticleIds((prev) => prev.filter((id) => id !== articleId));
  }, []);

  const lastUserIndex = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === "user") return i;
    }
    return -1;
  }, [messages]);

  const effectiveCollapsed = collapsed && isDesktop;
  const quickPrompts =
    selectedArticles.length > 1
      ? MULTI_ARTICLE_PROMPTS
      : SINGLE_ARTICLE_PROMPTS;

  return (
    <div className={styles.app}>
      {sidebarOpen && (
        <div
          className={styles.sidebarBackdrop}
          aria-hidden
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ===== 左侧：对话记录 ===== */}
      <aside
        className={`${styles.sidebar} ${
          effectiveCollapsed ? styles.sidebarCollapsed : ""
        } ${sidebarOpen ? styles.sidebarOpen : ""}`}
        aria-label="对话记录"
      >
        <div className={styles.sidebarHead}>
          <Link href="/" prefetch={false} className={styles.brand}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon.svg"
              alt=""
              aria-hidden
              className={`${styles.brandLogo} ${styles.brandLogoLight}`}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/icon-dark.svg"
              alt=""
              aria-hidden
              className={`${styles.brandLogo} ${styles.brandLogoDark}`}
            />
            <span className={styles.brandText}>
              <span className={styles.brandName}>Reality Blog</span>
              <span className={styles.brandSub}>博客问答</span>
            </span>
          </Link>
          <button
            type="button"
            className={styles.sidebarClose}
            onClick={() => setSidebarOpen(false)}
            aria-label="关闭对话列表"
          >
            <FiX />
          </button>
        </div>

        <div className={styles.sidebarActions}>
          <button
            type="button"
            className={styles.newChatBtn}
            onClick={handleNewChat}
            title="新建对话"
          >
            <FiPlus />
            <span className={styles.collapsibleText}>新建对话</span>
          </button>
          <button
            type="button"
            className={styles.collapseBtn}
            onClick={handleToggleCollapse}
            title={effectiveCollapsed ? "展开侧栏" : "收起侧栏"}
            aria-label={effectiveCollapsed ? "展开侧栏" : "收起侧栏"}
          >
            {effectiveCollapsed ? <FiChevronRight /> : <FiChevronLeft />}
          </button>
        </div>

        <div className={styles.sidebarSearchWrap}>
          <FiSearch aria-hidden />
          <input
            type="search"
            className={styles.sidebarSearch}
            value={conversationQuery}
            onChange={(e) => setConversationQuery(e.target.value)}
            placeholder="搜索对话记录"
            aria-label="搜索对话记录"
          />
          {conversationQuery && (
            <button
              type="button"
              className={styles.searchClear}
              onClick={() => setConversationQuery("")}
              aria-label="清空搜索"
            >
              <FiX />
            </button>
          )}
        </div>

        <div className={styles.convList}>
          {filteredConversations.length === 0 ? (
            <p className={styles.convEmpty}>
              {conversationQuery ? "没有匹配的对话" : "还没有对话记录"}
            </p>
          ) : (
            filteredConversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`${styles.convItem} ${
                  conversation.id === currentConvId
                    ? styles.convItemActive
                    : ""
                }`}
              >
                <button
                  type="button"
                  className={styles.convMain}
                  onClick={() => handleLoadConversation(conversation)}
                >
                  <span className={styles.convTitle}>{conversation.title}</span>
                  <span className={styles.convMeta}>
                    {formatConversationDate(conversation.updatedAt)} ·{" "}
                    {conversation.messageCount} 条消息
                  </span>
                </button>
                <button
                  type="button"
                  className={styles.convDelete}
                  onClick={(e) => handleDeleteConversation(e, conversation.id)}
                  aria-label={`删除对话 ${conversation.title}`}
                  title="删除对话"
                >
                  <FiTrash2 />
                </button>
              </div>
            ))
          )}
        </div>

        <div className={styles.sidebarFoot}>
          <span className={styles.footLine}>
            <span className={styles.footDot} aria-hidden /> 对话保存在本地浏览器
          </span>
          <span className={styles.footLine}>{conversations.length} 段对话</span>
        </div>
      </aside>

      {/* ===== 主区域 ===== */}
      <div className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={handleMenuButton}
              aria-label="对话列表"
              title="对话列表"
            >
              <FiMenu />
            </button>
            <div className={styles.pageHeading}>
              <span className={styles.pageEyebrow}>Reality Blog</span>
              <h1 className={styles.pageTitle}>Reality AI</h1>
            </div>
          </div>

          <div className={styles.topbarRight}>
            <button
              type="button"
              className={`${styles.panelToggle} ${
                articlePanelOpen ? styles.panelToggleActive : ""
              }`}
              onClick={() => setArticlePanelOpen((prev) => !prev)}
              aria-expanded={articlePanelOpen}
              aria-controls="article-library"
              title="打开或关闭文章库"
            >
              <FiBookOpen />
              <span>文章库</span>
              {selectedArticleIds.length > 0 && (
                <span className={styles.panelBadge}>
                  {selectedArticleIds.length}
                </span>
              )}
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                className={styles.topbarBtn}
                onClick={handleExportMarkdown}
                title="导出为 Markdown"
              >
                <FiDownload />
                <span>导出</span>
              </button>
            )}
            <Link href="/" prefetch={false} className={styles.topbarBtn}>
              <FiHome />
              <span>返回博客</span>
            </Link>
          </div>
        </header>

        <div className={styles.workspace}>
          <div className={styles.chatColumn}>
            <div
              className={styles.chatScroll}
              ref={chatAreaRef}
              onScroll={handleChatScroll}
            >
              <div className={styles.chatInner}>
                {messages.length === 0 ? (
                  <section className={styles.welcome}>
                    <span className={styles.eyebrow}>REALITY AI · 博客问答</span>
                    <h2 className={styles.welcomeTitle}>
                      {selectedArticles.length > 0
                        ? "基于所选文章来提问"
                        : "从博客里找答案"}
                    </h2>
                    <p className={styles.welcomeDesc}>
                      {selectedArticles.length > 0
                        ? "回答会优先依据下面引用的文章，并在结论后标注来源。"
                        : "我会检索站内文章并标注引用来源。你也可以从文章库选择文章，进行针对性提问。"}
                    </p>

                    {selectedArticles.length > 0 ? (
                      <>
                        <div className={styles.welcomeArticle}>
                          <span className={styles.welcomeArticleLabel}>
                            已引用 {selectedArticles.length} 篇文章
                          </span>
                          <div className={styles.welcomeArticleList}>
                            {selectedArticles.map((article) => (
                              <span
                                key={article.id}
                                className={styles.welcomeArticleItem}
                              >
                                《{article.title}》
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className={styles.quickPrompts}>
                          {quickPrompts.map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              className={styles.quickPromptBtn}
                              onClick={() => handleSend(prompt)}
                              disabled={loading}
                            >
                              <span>{prompt}</span>
                              <FiArrowUpRight aria-hidden />
                            </button>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div className={styles.starterList}>
                        {STARTERS.map((starter, index) => (
                          <button
                            key={starter.title}
                            type="button"
                            className={styles.starterItem}
                            onClick={() => handleSend(starter.prompt)}
                            disabled={loading}
                          >
                            <span className={styles.starterIndex}>
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className={styles.starterBody}>
                              <span className={styles.starterTitle}>
                                {starter.title}
                              </span>
                              <span className={styles.starterDesc}>
                                {starter.desc}
                              </span>
                            </span>
                            <FiArrowUpRight
                              className={styles.starterArrow}
                              aria-hidden
                            />
                          </button>
                        ))}
                      </div>
                    )}

                    <p className={styles.welcomeFoot}>
                      回答基于博客文章 ·{" "}
                      <Link href="/category" prefetch={false}>
                        浏览全部分类
                      </Link>
                    </p>
                  </section>
                ) : (
                  messages.map((message, index) => {
                    const isLast = index === messages.length - 1;
                    const isUser = message.role === "user";

                    return (
                      <article
                        key={message.id}
                        className={`${styles.message} ${
                          isUser ? styles.userMessage : styles.assistantMessage
                        }`}
                      >
                        <div className={styles.messageHead}>
                          {!isUser && (
                            <span className={styles.assistantMark} aria-hidden>
                              R
                            </span>
                          )}
                          <span className={styles.messageRole}>
                            {isUser ? "你" : "Reality AI"}
                          </span>
                          <time className={styles.messageTime}>
                            {formatMessageTime(message.timestamp)}
                          </time>
                          {!isUser && loading && isLast && (
                            <span className={styles.messageStatus}>
                              {message.content ? "正在整理回答…" : "正在检索博客内容…"}
                            </span>
                          )}
                        </div>

                        {isUser && message.referencedArticles?.length ? (
                          <div className={styles.refRow}>
                            <span className={styles.refLabel}>引用</span>
                            {message.referencedArticles.map((article) => (
                              <Link
                                key={article.id}
                                href={`/article/${article.id}`}
                                prefetch={false}
                                className={styles.refChip}
                              >
                                {article.title}
                              </Link>
                            ))}
                          </div>
                        ) : null}

                        {editingMsgId === message.id ? (
                          <div className={styles.editBox}>
                            <textarea
                              ref={editTextareaRef}
                              value={editContent}
                              onChange={(e) => setEditContent(e.target.value)}
                              onKeyDown={handleEditKeyDown}
                              className={styles.editTextarea}
                              rows={3}
                              aria-label="编辑消息"
                            />
                            <div className={styles.editActions}>
                              <span className={styles.editHint}>
                                Enter 保存 · Esc 取消 · Shift+Enter 换行
                              </span>
                              <div className={styles.editBtns}>
                                <button
                                  type="button"
                                  className={styles.ghostBtn}
                                  onClick={handleEditCancel}
                                >
                                  取消
                                </button>
                                <button
                                  type="button"
                                  className={styles.primarySmallBtn}
                                  onClick={handleEditSave}
                                >
                                  保存并重新发送
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : isUser ? (
                          <div className={styles.userBubble}>{message.content}</div>
                        ) : (
                          <div className={styles.assistantBody}>
                            {message.content === "" && loading ? (
                              <div
                                className={styles.typing}
                                role="status"
                                aria-label="正在生成回答"
                              >
                                <span />
                                <span />
                                <span />
                              </div>
                            ) : (
                              <div className={styles.markdown}>
                                <ReactMarkdown
                                  remarkPlugins={chatRemarkPlugins}
                                  rehypePlugins={chatRehypePlugins}
                                  components={MARKDOWN_COMPONENTS}
                                >
                                  {message.content}
                                </ReactMarkdown>
                                {loading && isLast && (
                                  <span className={styles.caret} aria-hidden />
                                )}
                              </div>
                            )}

                            {message.sources && message.sources.length > 0 && (
                              <div className={styles.sources}>
                                <div className={styles.sourcesLabel}>
                                  <FiBookOpen aria-hidden /> 参考文章
                                </div>
                                <div className={styles.sourcesList}>
                                  {message.sources.map((source, sourceIndex) => (
                                    <Link
                                      key={source.id}
                                      href={`/article/${source.id}`}
                                      prefetch={false}
                                      className={styles.sourceItem}
                                    >
                                      <span className={styles.sourceIndex}>
                                        {String(sourceIndex + 1).padStart(2, "0")}
                                      </span>
                                      <span className={styles.sourceTitle}>
                                        {source.title}
                                      </span>
                                      <FiArrowUpRight aria-hidden />
                                    </Link>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {!editingMsgId && (
                          <div className={styles.messageActions}>
                            {isUser ? (
                              !loading && (
                                <button
                                  type="button"
                                  className={styles.messageActionBtn}
                                  onClick={() => handleEditStart(message)}
                                >
                                  <FiEdit3 /> 编辑
                                </button>
                              )
                            ) : (
                              !loading &&
                              message.content.trim() !== "" && (
                                <>
                                  <button
                                    type="button"
                                    className={styles.messageActionBtn}
                                    onClick={() => handleCopyMessage(message)}
                                  >
                                    {copiedMsgId === message.id ? (
                                      <>
                                        <FiCheck /> 已复制
                                      </>
                                    ) : (
                                      <>
                                        <FiCopy /> 复制
                                      </>
                                    )}
                                  </button>
                                  {isLast &&
                                    lastUserIndex >= 0 && (
                                      <button
                                        type="button"
                                        className={styles.messageActionBtn}
                                        onClick={() =>
                                          handleRetry(lastUserIndex)
                                        }
                                      >
                                        <FiRefreshCw /> 重新生成
                                      </button>
                                    )}
                                </>
                              )
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })
                )}

                {error && (
                  <div className={styles.errorBox} role="alert">
                    <span>{error}</span>
                    <div className={styles.errorActions}>
                      {lastUserIndex >= 0 && !loading && (
                        <button
                          type="button"
                          onClick={() => handleRetry(lastUserIndex)}
                        >
                          <FiRefreshCw /> 重试
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setError(null)}
                        aria-label="关闭错误提示"
                      >
                        <FiX />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {messages.length > 0 && !isNearBottom && (
              <button
                type="button"
                className={styles.toBottom}
                onClick={() => scrollToBottom(true)}
                aria-label="回到底部"
              >
                <FiArrowDown /> 回到底部
              </button>
            )}

            <div className={styles.composerWrap}>
              {selectedArticles.length > 0 && (
                <div className={styles.contextBar}>
                  <span className={styles.contextLabel}>已引用文章</span>
                  {selectedArticles.map((article) => (
                    <span key={article.id} className={styles.contextChip}>
                      <span className={styles.contextChipTitle}>
                        {article.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeArticle(article.id)}
                        aria-label={`取消引用 ${article.title}`}
                      >
                        <FiX />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className={styles.composer}>
                <textarea
                  ref={textareaRef}
                  className={styles.chatInput}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  maxLength={CHAT_MAX_INPUT_CHARS}
                  placeholder={
                    selectedArticles.length > 0
                      ? "基于所选文章提问…"
                      : "问博客里的任何问题…"
                  }
                  rows={1}
                  aria-label="输入消息"
                />
                <div className={styles.composerFoot}>
                  <span className={styles.composerHint}>
                    {loading
                      ? "正在回答，可点击右侧按钮停止"
                      : "Enter 发送 · Shift+Enter 换行"}
                  </span>
                  <div className={styles.composerActions}>
                    {input.length > 0 && (
                      <span className={styles.charCount}>
                        {input.length}/{CHAT_MAX_INPUT_CHARS}
                      </span>
                    )}
                    {loading ? (
                      <button
                        type="button"
                        className={styles.stopBtn}
                        onClick={handleStop}
                        aria-label="停止生成"
                        title="停止生成"
                      >
                        <FiSquare />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={styles.sendBtn}
                        onClick={() => handleSend()}
                        disabled={!input.trim()}
                        aria-label="发送消息"
                        title="发送"
                      >
                        <FiSend />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <p className={styles.composerNote}>
                回答基于博客内容生成，引用来源会附在消息下方，仅供参考。
              </p>
            </div>
          </div>

          {/* ===== 右侧：文章库 ===== */}
          <div
            className={`${styles.articleBackdrop} ${
              articlePanelOpen ? styles.articleBackdropOpen : ""
            }`}
            aria-hidden
            onClick={() => setArticlePanelOpen(false)}
          />
          <aside
            id="article-library"
            className={`${styles.articlePanel} ${
              articlePanelOpen ? styles.articlePanelOpen : ""
            }`}
            aria-label="博客文章库"
          >
            <div className={styles.articlePanelHead}>
              <div>
                <span className={styles.panelEyebrow}>文章库</span>
                <h2 className={styles.panelTitle}>选一篇文章来问</h2>
              </div>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => setArticlePanelOpen(false)}
                aria-label="关闭文章库"
              >
                <FiX />
              </button>
            </div>

            <p className={styles.panelHint}>
              引用文章后，回答会优先基于所选内容，最多 3 篇。
            </p>

            <div className={styles.articleSearchWrap}>
              <FiSearch aria-hidden />
              <input
                type="search"
                value={articleQuery}
                onChange={(e) => setArticleQuery(e.target.value)}
                placeholder="搜索标题、分类或摘要"
                aria-label="搜索文章"
              />
              {articleQuery && (
                <button
                  type="button"
                  className={styles.searchClear}
                  onClick={() => setArticleQuery("")}
                  aria-label="清空文章搜索"
                >
                  <FiX />
                </button>
              )}
            </div>

            {articleNotice && (
              <p className={styles.articleNotice} role="status">
                {articleNotice}
              </p>
            )}

            {filteredArticles.length === 0 ? (
              <p className={styles.articleEmpty}>没有找到相关文章</p>
            ) : (
              <div className={styles.articleList}>
                {filteredArticles.map((article) => {
                  const selected = selectedArticleIds.includes(article.id);
                  const meta = [
                    article.category,
                    formatArticleDate(article.date),
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <div
                      key={article.id}
                      className={`${styles.articleItem} ${
                        selected ? styles.articleItemSelected : ""
                      }`}
                    >
                      <button
                        type="button"
                        className={styles.articleMain}
                        onClick={() => toggleArticle(article.id)}
                        aria-pressed={selected}
                      >
                        <span className={styles.articleCheck} aria-hidden>
                          {selected && <FiCheck />}
                        </span>
                        <span className={styles.articleBody}>
                          {meta && (
                            <span className={styles.articleMeta}>{meta}</span>
                          )}
                          <span className={styles.articleTitle}>
                            {article.title}
                          </span>
                          {article.summary && (
                            <span className={styles.articleSummary}>
                              {article.summary}
                            </span>
                          )}
                        </span>
                      </button>
                      <Link
                        href={`/article/${article.id}`}
                        prefetch={false}
                        className={styles.articleOpen}
                        aria-label={`阅读文章 ${article.title}`}
                        title="阅读文章"
                      >
                        <FiArrowUpRight />
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}

            <div className={styles.articlePanelFoot}>
              共 {initialArticles.length} 篇文章 · 点击卡片引用或取消
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

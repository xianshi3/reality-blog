"use client";

import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import MermaidDiagram from "@/components/common/MermaidDiagram";
import { getMermaidCode } from "@/lib/markdownText";
import { chatRemarkPlugins, chatRehypePlugins } from "@/lib/markdownPlugins";
import type { ChatSource, Message } from "@/types/message";
import {
  buildChatRequestMessages,
  parseChatSourcesHeader,
  readApiError,
  CHAT_MAX_INPUT_CHARS,
} from "@/lib/chat";
import { HiOutlineSparkles } from "react-icons/hi";
import {
  IoSend,
  IoStop,
  IoClose,
  IoExpand,
  IoCopyOutline,
  IoCheckmark,
  IoRefreshOutline,
  IoTrashOutline,
  IoArrowDown,
  IoResizeOutline,
} from "react-icons/io5";
import { RiRobot2Line, RiUserLine } from "react-icons/ri";
import styles from "./ai-chat.module.css";

const STORAGE_KEY = "ai-chat-messages";
const GEOMETRY_KEY = "ai-chat-panel-geometry-v1";
const MIN_PANEL_WIDTH = 320;
const MAX_PANEL_WIDTH = 520;
const MIN_PANEL_HEIGHT = 380;
const DEFAULT_PANEL_WIDTH = 384;
const DEFAULT_PANEL_HEIGHT = 580;

const SUGGESTED_PROMPTS = [
  "这个博客主要写什么？",
  "推荐几篇值得读的文章",
  "最近更新了哪些文章？",
] as const;

interface PanelGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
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

function readSavedMessages(): Message[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const result: Message[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const { role, content, sources } = item as {
        role?: unknown;
        content?: unknown;
        sources?: unknown;
      };
      if (role !== "user" && role !== "assistant") continue;
      if (typeof content !== "string") continue;
      if (role === "assistant" && content.trim() === "") continue;

      const message: Message = { role, content };
      if (role === "assistant") {
        const cleanedSources = sanitizeSources(sources);
        if (cleanedSources) message.sources = cleanedSources;
      }
      result.push(message);
    }
    return result.slice(-60);
  } catch {
    return [];
  }
}

function saveMessages(messages: Message[]) {
  try {
    if (messages.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-60)));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // 隐私模式或存储空间不足时忽略
  }
}

function clampGeometry(geometry: PanelGeometry): PanelGeometry {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxWidth = Math.max(260, Math.min(MAX_PANEL_WIDTH, vw - 20));
  const width = Math.min(
    Math.max(geometry.width, Math.min(MIN_PANEL_WIDTH, maxWidth)),
    maxWidth
  );
  const maxHeight = Math.max(300, Math.min(vh - 20, 900));
  const height = Math.min(
    Math.max(geometry.height, Math.min(MIN_PANEL_HEIGHT, maxHeight)),
    maxHeight
  );
  const x = Math.min(Math.max(10, geometry.x), Math.max(10, vw - width - 10));
  const y = Math.min(Math.max(10, geometry.y), Math.max(10, vh - height - 10));
  return { x, y, width, height };
}

function computeDefaultGeometry(anchor: DOMRect | null): PanelGeometry {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(DEFAULT_PANEL_WIDTH, Math.max(MIN_PANEL_WIDTH, vw - 20));
  const height = Math.min(DEFAULT_PANEL_HEIGHT, Math.max(MIN_PANEL_HEIGHT, vh - 24));
  const anchorLeft = anchor ? anchor.left : 16;
  const anchorBottom = anchor ? anchor.bottom : vh - 24;
  const x = Math.min(Math.max(10, anchorLeft), Math.max(10, vw - width - 10));
  const y = Math.min(
    Math.max(10, anchorBottom - height - 12),
    Math.max(10, vh - height - 10)
  );
  return { x, y, width, height };
}

function loadGeometry(): PanelGeometry | null {
  try {
    const raw = localStorage.getItem(GEOMETRY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PanelGeometry> | null;
    if (!parsed) return null;
    const { x, y, width, height } = parsed;
    if (
      typeof x !== "number" ||
      typeof y !== "number" ||
      typeof width !== "number" ||
      typeof height !== "number" ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(width) ||
      !Number.isFinite(height)
    ) {
      return null;
    }
    return { x, y, width, height };
  } catch {
    return null;
  }
}

function saveGeometry(geometry: PanelGeometry) {
  try {
    localStorage.setItem(GEOMETRY_KEY, JSON.stringify(geometry));
  } catch {
    // ignore
  }
}

async function copyText(text: string): Promise<boolean> {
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

function CodeBlock({ children }: { children?: React.ReactNode }) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = useCallback(async () => {
    const text = preRef.current?.textContent ?? "";
    if (!text) return;
    const ok = await copyText(text);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 1500);
  }, []);

  return (
    <div className={styles.codeBlock}>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "已复制代码" : "复制代码"}
        title={copied ? "已复制" : "复制代码"}
        className={styles.codeCopy}
      >
        {copied ? (
          <IoCheckmark className="h-3 w-3" />
        ) : (
          <IoCopyOutline className="h-3 w-3" />
        )}
        <span>{copied ? "已复制" : "复制"}</span>
      </button>
      <pre ref={preRef} className={styles.codePre}>
        {children}
      </pre>
    </div>
  );
}

type MarkdownComponents = NonNullable<
  React.ComponentProps<typeof ReactMarkdown>["components"]
>;

const MARKDOWN_COMPONENTS: MarkdownComponents = {
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[#4f657e] underline decoration-[#4f657e]/30 underline-offset-2 hover:decoration-[#4f657e] dark:text-[#a9bccc] dark:decoration-[#a9bccc]/30 dark:hover:decoration-[#a9bccc]"
    >
      {children}
    </a>
  ),
  pre: ({ children }) => {
    const mermaidCode = getMermaidCode(children);
    if (mermaidCode !== null) {
      return <MermaidDiagram code={mermaidCode} />;
    }
    return <CodeBlock>{children}</CodeBlock>;
  },
};

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/70 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-35 dark:hover:bg-white/10 dark:hover:text-gray-200"
    >
      {children}
    </button>
  );
}

interface MessageBubbleProps {
  message: Message;
  isLast: boolean;
  loading: boolean;
  onRegenerate: () => void;
}

const MessageBubble = memo(function MessageBubble({
  message,
  isLast,
  loading,
  onRegenerate,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = useCallback(async () => {
    const ok = await copyText(message.content);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 1500);
  }, [message.content]);

  if (message.role === "user") {
    return (
      <div className={`flex items-start justify-end gap-2 ${styles.messageIn}`}>
        <div className="max-w-[86%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-gradient-to-br from-[#5b7189] to-[#4a6078] px-3.5 py-2.5 text-sm leading-relaxed text-white shadow-sm">
          {message.content}
        </div>
        <div className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-[#e5e7eb] dark:bg-[#374151]">
          <RiUserLine className="h-4 w-4 text-[#1f2937] dark:text-[#d1d5db]" />
        </div>
      </div>
    );
  }

  const isThinking = loading && isLast && message.content.length === 0;
  const showActions =
    message.content.trim().length > 0 && !(loading && isLast);

  return (
    <div className={`flex items-start gap-2 ${styles.messageIn}`}>
      <div className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#566b82] to-[#42576d] text-white shadow-sm">
        <HiOutlineSparkles className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="rounded-2xl rounded-tl-md border border-gray-200/70 bg-[#fbfbfa] px-3.5 py-2.5 text-[#374151] shadow-sm dark:border-gray-700/60 dark:bg-[#1e2229] dark:text-[#d5dbe3]">
          {isThinking ? (
            <div
              className={styles.typing}
              role="status"
              aria-label="AI 正在思考"
            >
              <span />
              <span />
              <span />
            </div>
          ) : (
            <div className="prose dark:prose-invert min-w-0 max-w-none text-sm leading-relaxed [&_blockquote]:border-l-2 [&_blockquote]:border-gray-300 [&_blockquote]:pl-3 [&_blockquote]:text-gray-500 [&_li]:my-0.5 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:my-1 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-4 dark:[&_blockquote]:border-gray-600">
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
        </div>

        {message.sources && message.sources.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-medium tracking-wide text-gray-400">
              参考文章
            </span>
            {message.sources.map((source) => (
              <Link
                key={source.id}
                href={`/article/${source.id}`}
                className="inline-flex max-w-full items-center rounded-full border border-gray-200/70 bg-white px-2.5 py-0.5 text-[11px] text-[#4f657e] transition-colors hover:border-[#566b82]/40 hover:bg-[#eef1f4] dark:border-gray-700 dark:bg-[#23272f] dark:text-[#b8c4d1] dark:hover:bg-[#2c323c]"
              >
                <span className="max-w-[190px] truncate">{source.title}</span>
              </Link>
            ))}
          </div>
        )}

        {showActions && (
          <div className="mt-1.5 flex items-center gap-1 text-[11px] text-gray-400">
            <button
              type="button"
              onClick={handleCopy}
              aria-label={copied ? "已复制回答" : "复制回答"}
              title={copied ? "已复制" : "复制回答"}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-gray-100 hover:text-[#4f657e] dark:hover:bg-gray-700/60 dark:hover:text-[#a9bccc]"
            >
              {copied ? (
                <IoCheckmark className="h-3.5 w-3.5" />
              ) : (
                <IoCopyOutline className="h-3.5 w-3.5" />
              )}
              <span>{copied ? "已复制" : "复制"}</span>
            </button>
            {isLast && (
              <button
                type="button"
                onClick={onRegenerate}
                aria-label="重新生成回答"
                title="重新生成"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-gray-100 hover:text-[#4f657e] dark:hover:bg-gray-700/60 dark:hover:text-[#a9bccc]"
              >
                <IoRefreshOutline className="h-3.5 w-3.5" />
                <span>重新生成</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

export default function AIChat({
  defaultOpen = false,
}: {
  defaultOpen?: boolean;
} = {}) {
  const [open, setOpen] = useState(defaultOpen);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 640 : true
  );
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [isNearBottom, setIsNearBottom] = useState(true);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesRef = useRef<Message[]>([]);
  const geometryRef = useRef<PanelGeometry>({
    x: 16,
    y: 10,
    width: DEFAULT_PANEL_WIDTH,
    height: DEFAULT_PANEL_HEIGHT,
  });
  const nearBottomRef = useRef(true);
  const forceScrollRef = useRef(true);
  const router = useRouter();

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const clearFlushTimer = useCallback(() => {
    if (flushTimerRef.current !== null) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
  }, []);

  const removeEmptyAssistant = useCallback(() => {
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last?.role === "assistant" && last.content.trim() === "") {
        return prev.slice(0, -1);
      }
      return prev;
    });
  }, []);

  const updateNearBottom = useCallback((near: boolean) => {
    nearBottomRef.current = near;
    setIsNearBottom((prev) => (prev === near ? prev : near));
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 72;
    nearBottomRef.current = near;
    setIsNearBottom((prev) => (prev === near ? prev : near));
  }, []);

  const scrollToBottom = useCallback(
    (smooth = false) => {
      const el = scrollRef.current;
      if (!el) return;
      if (smooth) {
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      } else {
        el.scrollTop = el.scrollHeight;
      }
      updateNearBottom(true);
    },
    [updateNearBottom]
  );

  const applyGeometry = useCallback(() => {
    const el = chatContainerRef.current;
    if (!el) return;
    const { x, y, width, height } = geometryRef.current;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.width = `${width}px`;
    el.style.height = `${height}px`;
  }, []);

  // 载入本地历史记录
  useEffect(() => {
    const saved = readSavedMessages();
    messagesRef.current = saved;
    setMessages(saved);
    setLoaded(true);
  }, []);

  // 节流保存对话，避免流式输出时每个分片都写 localStorage
  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => saveMessages(messages), 250);
    return () => clearTimeout(timer);
  }, [loaded, messages, loading]);

  // 组件卸载时中止未完成请求
  useEffect(() => {
    return () => {
      const controller = abortRef.current;
      abortRef.current = null;
      controller?.abort();
      clearFlushTimer();
    };
  }, [clearFlushTimer]);

  // 桌面端尺寸/位置恢复与视口变化时钳制
  useEffect(() => {
    if (!open) return;
    const el = chatContainerRef.current;
    if (!el) return;
    if (isDesktop) {
      const stored = loadGeometry();
      const anchor = buttonRef.current?.getBoundingClientRect() ?? null;
      geometryRef.current = clampGeometry(
        stored ?? computeDefaultGeometry(anchor)
      );
      applyGeometry();
    } else {
      el.style.left = "";
      el.style.top = "";
      el.style.width = "";
      el.style.height = "";
    }
  }, [open, isDesktop, applyGeometry]);

  useEffect(() => {
    const handleResize = () => {
      const desktop = window.innerWidth >= 640;
      setIsDesktop((prev) => (prev === desktop ? prev : desktop));
      if (desktop && open) {
        geometryRef.current = clampGeometry(geometryRef.current);
        applyGeometry();
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [open, applyGeometry]);

  // 打开动画、初始滚动到底部与输入框聚焦
  useEffect(() => {
    if (!open) {
      setIsVisible(false);
      return;
    }
    setShowClearConfirm(false);
    nearBottomRef.current = true;
    setIsNearBottom(true);

    const raf = requestAnimationFrame(() => {
      setIsVisible(true);
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });

    const focusTimer = window.setTimeout(() => {
      if (window.innerWidth >= 640) textareaRef.current?.focus();
    }, 80);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(focusTimer);
    };
  }, [open]);

  // Esc 关闭面板
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (showClearConfirm) {
        setShowClearConfirm(false);
      } else {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, showClearConfirm]);

  // 新消息或流式增量到来时跟随底部（用户主动上翻后不再打扰）
  useEffect(() => {
    if (!open) return;
    if (forceScrollRef.current || nearBottomRef.current) {
      forceScrollRef.current = false;
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    }
  }, [open, messages, loading]);

  // 输入框高度自适应
  useEffect(() => {
    if (!open) return;
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 108)}px`;
  }, [input, open]);

  const runCompletion = useCallback(
    async (requestMessages: Message[], onNoContentFailure?: () => void) => {
      clearFlushTimer();
      setLoading(true);
      setError(null);

      const controller = new AbortController();
      abortRef.current = controller;
      let assistantAdded = false;
      let assistantMessage = "";
      let sources: ChatSource[] | undefined;

      const flushAssistant = (final: boolean) => {
        if (!assistantAdded) return;
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (!last || last.role !== "assistant") return prev;
          if (!final && last.content === assistantMessage) return prev;
          const next = prev.slice();
          next[next.length - 1] = { ...last, content: assistantMessage };
          return next;
        });
      };

      // 流式分片按约 55ms 合并更新，减少大段 Markdown 重复解析导致的卡顿
      const scheduleFlush = () => {
        if (flushTimerRef.current !== null) return;
        flushTimerRef.current = setTimeout(() => {
          flushTimerRef.current = null;
          flushAssistant(false);
        }, 55);
      };

      try {
        const bodyMessages = buildChatRequestMessages(requestMessages);
        if (bodyMessages.length === 0) throw new Error("消息不能为空");

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: bodyMessages }),
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error(await readApiError(res));
        }

        sources = parseChatSourcesHeader(res.headers.get("x-blog-sources"));
        const reader = res.body?.getReader();
        if (!reader) throw new Error("响应为空，请重试");

        const decoder = new TextDecoder();
        assistantAdded = true;
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "", sources },
        ]);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          if (!text) continue;
          assistantMessage += text;
          scheduleFlush();
        }

        const tail = decoder.decode();
        if (tail) assistantMessage += tail;

        clearFlushTimer();
        if (!assistantMessage.trim()) {
          removeEmptyAssistant();
          setError("AI 没有返回内容，请重试");
          onNoContentFailure?.();
        } else {
          flushAssistant(true);
        }
      } catch (err: unknown) {
        clearFlushTimer();
        if (
          controller.signal.aborted ||
          (err instanceof Error && err.name === "AbortError")
        ) {
          if (abortRef.current === controller) removeEmptyAssistant();
          return;
        }
        console.error("Chat error:", err);
        setError(
          err instanceof Error && err.message
            ? err.message
            : "AI 服务异常，请稍后再试"
        );
        if (assistantMessage.trim() === "") {
          removeEmptyAssistant();
          onNoContentFailure?.();
        }
      } finally {
        clearFlushTimer();
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoading(false);
        }
      }
    },
    [clearFlushTimer, removeEmptyAssistant]
  );

  const sendMessage = useCallback(
    (rawText: string) => {
      const content = rawText.trim();
      if (!content || loading) return;

      const nextMessages: Message[] = [
        ...messagesRef.current,
        { role: "user", content },
      ];
      messagesRef.current = nextMessages;
      forceScrollRef.current = true;
      setMessages(nextMessages);
      setInput("");
      setShowClearConfirm(false);
      textareaRef.current?.focus();

      void runCompletion(nextMessages, () => {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === "user" && last.content === content) {
            return prev.slice(0, -1);
          }
          return prev;
        });
        setInput((prev) => (prev.trim() ? prev : content));
      });
    },
    [loading, runCompletion]
  );

  const stopGeneration = useCallback(() => {
    const controller = abortRef.current;
    if (!controller) return;
    abortRef.current = null;
    controller.abort();
    clearFlushTimer();
    removeEmptyAssistant();
    setLoading(false);
  }, [clearFlushTimer, removeEmptyAssistant]);

  const handleRegenerate = useCallback(() => {
    if (loading) return;
    const current = messagesRef.current;
    const last = current[current.length - 1];
    if (!last || last.role !== "assistant") return;
    const base = current.slice(0, -1);
    const lastUser = base[base.length - 1];
    if (!lastUser || lastUser.role !== "user") return;

    const snapshot = current;
    forceScrollRef.current = true;
    messagesRef.current = base;
    setMessages(base);
    setError(null);
    setShowClearConfirm(false);

    void runCompletion(base, () => {
      messagesRef.current = snapshot;
      setMessages(snapshot);
    });
  }, [loading, runCompletion]);

  const handleClear = useCallback(() => {
    const controller = abortRef.current;
    abortRef.current = null;
    controller?.abort();
    clearFlushTimer();
    messagesRef.current = [];
    setMessages([]);
    setError(null);
    setLoading(false);
    setShowClearConfirm(false);
    saveMessages([]);
    updateNearBottom(true);
  }, [clearFlushTimer, updateNearBottom]);

  const handleFullscreen = useCallback(() => {
    const payload = JSON.stringify(messagesRef.current);
    try {
      sessionStorage.setItem("ai-chat-handoff", payload);
    } catch {
      try {
        localStorage.setItem("ai-chat-handoff", payload);
      } catch {
        // 存储不可用时至少保留当前浮窗会话
      }
    }
    router.push("/ai-chat/fullscreen");
    setOpen(false);
  }, [router]);

  const startDrag = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isDesktop) return;
      const target = e.target as HTMLElement;
      if (target.closest("button")) return;
      e.preventDefault();

      const startX = e.clientX;
      const startY = e.clientY;
      const origin = { ...geometryRef.current };
      const previousUserSelect = document.body.style.userSelect;
      document.body.style.userSelect = "none";

      const handleMove = (ev: MouseEvent) => {
        const next = clampGeometry({
          ...origin,
          x: origin.x + ev.clientX - startX,
          y: origin.y + ev.clientY - startY,
        });
        geometryRef.current = next;
        applyGeometry();
      };
      const handleUp = () => {
        document.removeEventListener("mousemove", handleMove);
        document.removeEventListener("mouseup", handleUp);
        document.body.style.userSelect = previousUserSelect;
        saveGeometry(geometryRef.current);
      };
      document.addEventListener("mousemove", handleMove);
      document.addEventListener("mouseup", handleUp);
    },
    [isDesktop, applyGeometry]
  );

  const resetGeometry = useCallback(() => {
    if (!isDesktop) return;
    const anchor = buttonRef.current?.getBoundingClientRect() ?? null;
    geometryRef.current = clampGeometry(computeDefaultGeometry(anchor));
    applyGeometry();
    saveGeometry(geometryRef.current);
  }, [isDesktop, applyGeometry]);

  const startResize = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isDesktop) return;
      e.preventDefault();
      e.stopPropagation();

      const startX = e.clientX;
      const startY = e.clientY;
      const origin = { ...geometryRef.current };
      const previousUserSelect = document.body.style.userSelect;
      document.body.style.userSelect = "none";

      const handleMove = (ev: MouseEvent) => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const maxWidth = Math.max(
          MIN_PANEL_WIDTH,
          Math.min(MAX_PANEL_WIDTH, vw - origin.x - 10)
        );
        const maxHeight = Math.max(MIN_PANEL_HEIGHT, vh - origin.y - 10);
        const width = Math.min(
          Math.max(origin.width + ev.clientX - startX, MIN_PANEL_WIDTH),
          maxWidth
        );
        const height = Math.min(
          Math.max(origin.height + ev.clientY - startY, MIN_PANEL_HEIGHT),
          maxHeight
        );
        geometryRef.current = { ...origin, width, height };
        applyGeometry();
      };
      const handleUp = () => {
        document.removeEventListener("mousemove", handleMove);
        document.removeEventListener("mouseup", handleUp);
        document.body.style.userSelect = previousUserSelect;
        saveGeometry(geometryRef.current);
      };
      document.addEventListener("mousemove", handleMove);
      document.addEventListener("mouseup", handleUp);
    },
    [isDesktop, applyGeometry]
  );

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        if (e.nativeEvent.isComposing) return;
        e.preventDefault();
        if (!loading) sendMessage(input);
      }
    },
    [input, loading, sendMessage]
  );

  const closePanel = useCallback(() => {
    setOpen(false);
    setShowClearConfirm(false);
  }, []);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="打开 AI 助手"
        aria-expanded={open}
        aria-controls="ai-chat-panel"
        className={`group fixed bottom-6 left-4 z-[999] transition-all duration-200 ${
          open
            ? "pointer-events-none scale-90 opacity-0"
            : "scale-100 opacity-100"
        }`}
        style={{ touchAction: "manipulation" }}
      >
        <div className="relative">
          <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-lg ring-1 ring-gray-200 transition-all duration-200 hover:scale-105 hover:shadow-xl active:scale-95 sm:h-14 sm:w-14 dark:bg-[#23272f] dark:ring-gray-700">
            <HiOutlineSparkles className="h-5 w-5 text-[#4f657e] sm:h-6 sm:w-6 dark:text-[#a9bccc]" />
            {loading && (
              <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-pulse rounded-full border-2 border-white bg-[#566b82] dark:border-[#23272f]" />
            )}
          </div>
          <span className="pointer-events-none absolute left-full top-1/2 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-[#1f2937] px-3 py-1.5 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100 sm:block dark:bg-gray-200 dark:text-gray-800">
            AI 助手
          </span>
        </div>
      </button>

      {open && (
        <>
          {!isDesktop && (
            <div
              className={`fixed inset-0 z-[70] bg-black/30 dark:bg-black/50 ${styles.backdrop}`}
              onClick={closePanel}
              aria-hidden
            />
          )}

          <div
            ref={chatContainerRef}
            id="ai-chat-panel"
            role="dialog"
            aria-label="AI 助手"
            aria-modal={isDesktop ? undefined : true}
            style={
              isDesktop
                ? undefined
                : { height: "min(600px, 86dvh)" }
            }
            className={`fixed z-[80] flex flex-col overflow-hidden bg-white shadow-2xl dark:bg-[#23272f] ${styles.panelBase} ${
              isDesktop
                ? `rounded-2xl border border-gray-200/80 dark:border-gray-700/80 ${
                    isVisible
                      ? styles.panelDesktopVisible
                      : styles.panelDesktopHidden
                  }`
                : `inset-x-0 bottom-0 rounded-t-2xl border-t border-gray-200 dark:border-gray-700 ${
                    isVisible
                      ? styles.panelMobileVisible
                      : styles.panelMobileHidden
                  }`
            }`}
          >
            {/* 顶栏 */}
            <div
              onMouseDown={startDrag}
              onDoubleClick={(e) => {
                if ((e.target as HTMLElement).closest("button")) return;
                resetGeometry();
              }}
              title={isDesktop ? "拖动移动，双击重置位置与大小" : undefined}
              className={`flex items-center justify-between gap-2 border-b border-gray-100 bg-gradient-to-r from-[#f7f7f5] to-[#eef0f2] px-3.5 py-3 dark:border-gray-700/70 dark:from-[#1b1e25] dark:to-[#22262e] ${
                isDesktop ? "cursor-move select-none" : ""
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#566b82] to-[#42576d] text-white shadow-sm">
                  <HiOutlineSparkles className="h-4 w-4" />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#f3f4f2] dark:border-[#1d2027] ${
                      loading ? "bg-amber-400" : "bg-emerald-500"
                    }`}
                  />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-gray-100">
                    AI 助手
                    <span className="rounded-full bg-[#566b82]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#4f657e] dark:bg-[#a9bccc]/10 dark:text-[#a9bccc]">
                      博客知识库
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-gray-400 dark:text-gray-500">
                    {loading
                      ? "正在生成回答…"
                      : messages.length > 0
                        ? `${messages.length} 条消息`
                        : "随时提问，支持 Markdown"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-0.5">
                <IconButton
                  label="清空对话"
                  onClick={() => setShowClearConfirm((v) => !v)}
                  disabled={messages.length === 0 && !loading}
                >
                  <IoTrashOutline className="h-4 w-4" />
                </IconButton>
                <IconButton label="全屏对话" onClick={handleFullscreen}>
                  <IoExpand className="h-4 w-4" />
                </IconButton>
                <IconButton label="关闭 (Esc)" onClick={closePanel}>
                  <IoClose className="h-4 w-4" />
                </IconButton>
              </div>
            </div>

            {showClearConfirm && (
              <div className="flex items-center justify-between gap-2 border-b border-amber-200/60 bg-amber-50/80 px-3.5 py-2 text-xs text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                <span>确定清空全部对话记录？</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(false)}
                    className="rounded-md px-2 py-1 transition-colors hover:bg-amber-100/70 dark:hover:bg-amber-500/10"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="rounded-md bg-red-500/90 px-2 py-1 font-medium text-white transition-colors hover:bg-red-500"
                  >
                    清空
                  </button>
                </div>
              </div>
            )}

            {/* 消息列表 */}
            <div className="relative flex min-h-0 flex-1 flex-col">
              <div
                ref={scrollRef}
                onScroll={handleScroll}
                className={`${styles.messages} flex-1 overflow-y-auto overscroll-contain`}
              >
                {messages.length === 0 ? (
                  <div className="flex min-h-full flex-col items-center justify-center px-5 py-8 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#566b82] to-[#42576d] text-white shadow-md">
                      <HiOutlineSparkles className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                      你好，我是 Reality Blog 的 AI 助手
                    </p>
                    <p className="mt-1.5 max-w-[260px] text-xs leading-relaxed text-gray-400 dark:text-gray-500">
                      可以问我博客里的文章、技术问题，支持 Markdown、代码高亮和图表。
                    </p>
                    <div className="mt-5 grid w-full gap-2">
                      {SUGGESTED_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => sendMessage(prompt)}
                          disabled={loading}
                          className="group flex w-full items-center justify-between gap-3 rounded-xl border border-gray-200/70 bg-white/70 px-3 py-2.5 text-left text-xs font-medium text-gray-600 transition-all hover:border-[#566b82]/35 hover:bg-white hover:text-[#3f556d] hover:shadow-sm disabled:opacity-50 dark:border-gray-700/70 dark:bg-[#2a2f38]/60 dark:text-gray-300 dark:hover:border-[#a9bccc]/30 dark:hover:bg-[#2a2f38] dark:hover:text-[#dce4ec]"
                        >
                          <span>{prompt}</span>
                          <span
                            className="text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#566b82] dark:text-gray-600"
                            aria-hidden
                          >
                            →
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 px-3.5 py-4">
                    {messages.map((message, index) => (
                      <MessageBubble
                        key={index}
                        message={message}
                        isLast={index === messages.length - 1}
                        loading={loading}
                        onRegenerate={handleRegenerate}
                      />
                    ))}
                  </div>
                )}
              </div>

              {messages.length > 0 && !isNearBottom && (
                <button
                  type="button"
                  onClick={() => scrollToBottom(true)}
                  aria-label="回到底部"
                  className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full border border-gray-200/80 bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-gray-600 shadow-md transition-colors hover:bg-gray-50 hover:text-[#4f657e] dark:border-gray-600 dark:bg-[#2a2f38]/95 dark:text-gray-300 dark:hover:bg-[#313742]"
                >
                  <IoArrowDown className="h-3.5 w-3.5" />
                  回到底部
                </button>
              )}
            </div>

            {error && (
              <div
                className="flex items-start gap-2 border-t border-red-200/60 bg-red-50/80 px-3.5 py-2 text-xs text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
                role="alert"
              >
                <span className="flex-1 leading-relaxed">{error}</span>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  aria-label="关闭错误提示"
                  className="mt-0.5 rounded p-0.5 transition-colors hover:bg-red-100 dark:hover:bg-red-500/10"
                >
                  <IoClose className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* 输入区 */}
            <div
              className="border-t border-gray-100 bg-white px-3 pb-3 pr-5 pt-3 dark:border-gray-700/70 dark:bg-[#23272f]"
              style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
            >
              <div className="rounded-2xl border border-gray-200/80 bg-[#f8f8f6] transition-[border-color,box-shadow] focus-within:border-[#566b82]/45 focus-within:ring-2 focus-within:ring-[#566b82]/10 dark:border-gray-700/80 dark:bg-[#2a2f38]">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  maxLength={CHAT_MAX_INPUT_CHARS}
                  placeholder="问点什么…"
                  aria-label="输入消息"
                  className="block max-h-[108px] min-h-[40px] w-full resize-none bg-transparent px-3.5 pb-1 pt-2.5 text-sm leading-relaxed text-gray-800 outline-none placeholder:text-gray-400 dark:text-gray-100 dark:placeholder:text-gray-500"
                />
                <div className="flex items-center justify-between gap-2 pb-2 pl-3.5 pr-2.5">
                  <span className="truncate text-[10px] text-gray-400 dark:text-gray-500">
                    Enter 发送 · Shift+Enter 换行
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    {input.length > 0 && (
                      <span
                        className={`text-[10px] tabular-nums ${
                          input.length > CHAT_MAX_INPUT_CHARS - 100
                            ? "text-amber-500"
                            : "text-gray-400 dark:text-gray-500"
                        }`}
                      >
                        {input.length}/{CHAT_MAX_INPUT_CHARS}
                      </span>
                    )}
                    {loading ? (
                      <button
                        type="button"
                        onClick={stopGeneration}
                        aria-label="停止生成"
                        title="停止生成"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ef4444] text-white shadow-sm transition-all hover:bg-[#dc2626] active:scale-95"
                      >
                        <IoStop className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => sendMessage(input)}
                        disabled={!input.trim()}
                        aria-label="发送消息"
                        title="发送"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#5b7088] to-[#4a6078] text-white shadow-sm transition-all hover:brightness-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <IoSend className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <p className="mt-1.5 text-center text-[10px] text-gray-400 dark:text-gray-500">
                AI 回答基于博客内容生成，仅供参考
              </p>
            </div>

            {isDesktop && (
              <div
                role="separator"
                aria-label="调整窗口大小"
                title="拖动调整窗口大小"
                onMouseDown={startResize}
                className="absolute bottom-1 right-1 z-20 flex h-4 w-4 cursor-nwse-resize items-center justify-center text-gray-300 opacity-60 transition-opacity hover:opacity-100 dark:text-gray-600"
              >
                <IoResizeOutline className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}

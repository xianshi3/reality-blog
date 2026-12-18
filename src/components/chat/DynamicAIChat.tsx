"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { HiOutlineSparkles } from "react-icons/hi";

// 预加载聊天面板代码（首次 hover/touch 时调用），点击时即可更快打开
const loadAIChat = () => import("./AIChat");

function ChatLauncherButton({
  onClick,
  onPreload,
}: {
  onClick?: () => void;
  onPreload?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      onPointerEnter={onPreload}
      onPointerDown={onPreload}
      onFocus={onPreload}
      aria-label="打开 AI 助手"
      className="group fixed bottom-6 left-4 z-[999] transition-opacity duration-200"
      style={{ touchAction: "manipulation" }}
    >
      <div className="relative">
        <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-lg ring-1 ring-gray-200 transition-all duration-200 hover:scale-105 hover:shadow-xl active:scale-95 sm:h-14 sm:w-14 dark:bg-[#23272f] dark:ring-gray-700">
          <HiOutlineSparkles className="h-5 w-5 text-[#4f657e] sm:h-6 sm:w-6 dark:text-[#a9bccc]" />
        </div>
        <span className="pointer-events-none absolute left-full top-1/2 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-[#1f2937] px-3 py-1.5 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100 sm:block dark:bg-gray-200 dark:text-gray-800">
          AI 助手
        </span>
      </div>
    </button>
  );
}

const AIChat = dynamic(loadAIChat, {
  ssr: false,
  loading: () => <ChatLauncherButton />,
});

/**
 * AI 聊天入口（轻量占位按钮）。
 *
 * 之前 `dynamic(..., { ssr: false })` 会在页面挂载后立刻下载 AIChat 及
 * react-markdown / 语法高亮等一大块 JS，即使用户从不打开聊天框也会拖慢首屏。
 * 现在只有用户首次悬停/触摸/点击入口时才按需加载聊天面板代码。
 */
export default function DynamicAIChat() {
  const [activated, setActivated] = useState(false);
  const preload = () => {
    void loadAIChat();
  };

  if (!activated) {
    return <ChatLauncherButton onClick={() => setActivated(true)} onPreload={preload} />;
  }

  return <AIChat defaultOpen />;
}

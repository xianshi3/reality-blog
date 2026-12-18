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
      aria-label="打开AI Chat"
      className="fixed bottom-6 left-4 z-[999] group transition-opacity duration-200"
      style={{ touchAction: "manipulation" }}
    >
      <div className="relative">
        <div className="relative w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center rounded-xl bg-white dark:bg-[#23272f] shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-200 ring-1 ring-gray-200 dark:ring-gray-700">
          <HiOutlineSparkles className="w-5 h-5 sm:w-6 sm:h-6 text-[#4f657e] dark:text-[#a9bccc]" />
        </div>
        <span className="hidden sm:block absolute left-full ml-3 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-[#1f2937] dark:bg-gray-200 text-white dark:text-gray-800 text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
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

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FaCheck, FaEnvelope } from "react-icons/fa6";

interface EmailCopyButtonProps {
  email: string;
  className?: string;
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

/**
 * 邮箱按钮：点击直接复制邮箱地址，避免 mailto:
 * 在未配置默认邮件客户端的系统上打开空白窗口或无响应。
 */
export default function EmailCopyButton({
  email,
  className = "",
}: EmailCopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = useCallback(async () => {
    const ok = await copyText(email);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 1800);
  }, [email]);

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? "邮箱已复制" : `复制邮箱 ${email}`}
      title={copied ? "邮箱已复制" : `点击复制邮箱：${email}`}
      className={`${className} cursor-pointer`}
    >
      {copied ? (
        <FaCheck className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <FaEnvelope className="h-3.5 w-3.5 shrink-0" />
      )}
      <span aria-live="polite">{copied ? "已复制" : "邮箱"}</span>
    </button>
  );
}

"use client";

import { useEffect } from "react";
import { FaTriangleExclamation } from "react-icons/fa6";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="status-page">
      <div className="status-card status-card-error">
        <span className="status-eyebrow">ERROR</span>
        <div className="status-icon status-icon-error">
          <FaTriangleExclamation />
        </div>
        <h2 className="status-title">页面出错了</h2>
        <p className="status-desc break-words">
          {error.message || "发生未知错误，请稍后重试"}
        </p>
        {error.digest && (
          <p className="status-meta">错误标识：{error.digest}</p>
        )}
        <div className="status-actions">
          <button onClick={reset} className="status-btn">
            重新加载
          </button>
        </div>
      </div>
    </div>
  );
}

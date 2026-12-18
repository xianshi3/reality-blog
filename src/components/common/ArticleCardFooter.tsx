"use client";

import { useCallback, useState } from "react";
import { FiHeart } from "react-icons/fi";
import { TbSparkles } from "react-icons/tb";

interface ArticleCardFooterProps {
  articleId: string;
  /** 后台关闭 AI 摘要时隐藏摘要按钮，只保留作者与点赞信息 */
  showAISummary?: boolean;
  /** 卡片底部展示的作者名 / 头像 */
  authorName?: string;
  authorAvatar?: string;
  /** 文章点赞数（只读展示；点赞交互在文章页） */
  likes?: number;
}

type Status = "idle" | "loading" | "done" | "error";

/**
 * 瀑布流卡片底部：作者信息 + 点赞数 + AI 摘要触发按钮。
 * AI 摘要结果服务端缓存（articles.ai_summary），点击后按需请求；
 * 按钮位于卡片 <Link> 内，点击时会阻止跳转。
 */
export default function ArticleCardFooter({
  articleId,
  showAISummary = true,
  authorName = "Reality",
  authorAvatar = "",
  likes = 0,
}: ArticleCardFooterProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);

  const handleToggle = useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();

      if (status === "loading") return;

      if (status === "done") {
        setExpanded((v) => !v);
        return;
      }

      setStatus("loading");
      setError("");
      try {
        const res = await fetch(`/api/article/${articleId}/summary`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        let data: { summary?: string; error?: string } | null = null;
        try {
          data = await res.json();
        } catch {
          // 非 JSON 响应按通用错误处理
        }
        if (!res.ok) throw new Error(data?.error || "生成失败");
        if (!data?.summary) throw new Error("生成失败，请稍后再试");
        setSummary(data.summary);
        setStatus("done");
        setExpanded(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "生成失败，请稍后再试");
        setStatus("error");
      }
    },
    [articleId, status]
  );

  const active = status === "done" || status === "error";
  const initial = (authorName || "R").trim().charAt(0).toUpperCase();

  return (
    <div className="article-footer">
      <div className="article-footer-row">
        <span className="article-author">
          {authorAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={authorAvatar}
              alt=""
              aria-hidden
              className="article-author-avatar"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <span className="article-author-avatar article-author-avatar-fallback" aria-hidden>
              {initial}
            </span>
          )}
          <span className="article-author-name">{authorName || "Reality"}</span>
        </span>

        <div className="article-footer-actions">
          <span className="article-like" title={`${likes} 次点赞`}>
            <FiHeart aria-hidden />
            {likes}
          </span>

          {showAISummary && (
            <button
              type="button"
              onClick={handleToggle}
              disabled={status === "loading"}
              aria-busy={status === "loading"}
              aria-expanded={status === "done" ? expanded : undefined}
              aria-label="AI 摘要"
              title={status === "error" ? "重试 AI 摘要" : "AI 摘要"}
              className={`ai-trigger${status === "loading" ? " is-loading" : ""}${active ? " is-active" : ""}`}
            >
              {status === "loading" ? (
                <span className="ai-spinner" aria-hidden />
              ) : (
                <TbSparkles className="ai-trigger-icon" aria-hidden />
              )}
              <span className="article-ai-label">
                {status === "loading" ? "生成中" : "AI 摘要"}
              </span>
            </button>
          )}
        </div>
      </div>

      {status === "error" && (
        <p className="ai-panel ai-panel-error" role="status">
          {error}
        </p>
      )}
      {status === "done" && expanded && <p className="ai-panel">{summary}</p>}
    </div>
  );
}

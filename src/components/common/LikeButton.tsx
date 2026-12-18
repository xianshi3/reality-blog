"use client";
import React, { useState, useEffect } from "react";

interface LikeButtonProps {
  articleId: string;
  initialLikes?: number;
}

const LIKED_STORAGE_KEY = "liked-articles";

function getLikedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LIKED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLikedId(articleId: string) {
  try {
    const ids = getLikedIds();
    if (!ids.includes(articleId)) {
      localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify([...ids, articleId]));
    }
  } catch {
    // 忽略存储失败（隐私模式等）
  }
}

export default function LikeButton({ articleId, initialLikes = 0 }: LikeButtonProps) {
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(initialLikes);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    setCount(initialLikes);
  }, [initialLikes]);

  // 匿名点赞去重：从本地存储恢复“已赞”状态，避免刷新后重复点赞
  useEffect(() => {
    if (getLikedIds().includes(articleId)) {
      setLiked(true);
    }
  }, [articleId]);

  const handleLike = async () => {
    if (liked) return;

    setIsAnimating(true);
    setLiked(true);

    try {
      const res = await fetch(`/api/article/${articleId}/like`, {
        method: "POST",
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "点赞失败");
        setLiked(false);
        setIsAnimating(false);
        return;
      }

      const json = await res.json();
      setCount(json.likes);
      saveLikedId(articleId);
    } catch (error) {
      alert("网络错误，点赞失败");
      setLiked(false);
    }

    setTimeout(() => setIsAnimating(false), 1000);
  };

  const baseStyle = {
    backgroundColor: liked ? "var(--like-active-bg, #9a5f73)" : "var(--like-bg, #f3f4f6)",
    color: liked ? "var(--like-active-text, #fff)" : "var(--like-text, #374151)",
    borderColor: liked ? "var(--like-active-border, #9a5f73)" : "var(--like-border, #e5e7eb)",
    boxShadow: liked ? `0 2px 8px var(--like-shadow, rgba(37,99,235,0.3))` : "none",
    transform: isAnimating ? "scale(1.1)" : "scale(1)",
  };

  const iconStyle = {
    transform: isAnimating ? "scale(1.25)" : "scale(1)",
    transition: "transform 0.3s ease",
  };

  const countStyle = {
    animation: isAnimating ? "bounce 0.5s" : "none",
  };

  return (
    <button
      onClick={handleLike}
      disabled={liked}
      aria-label="点赞"
      style={baseStyle}
      className="flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-300 select-none cursor-pointer disabled:cursor-default"
      onMouseEnter={(e) => {
        if (!liked) {
          const el = e.currentTarget;
          el.style.backgroundColor = "var(--like-bg-hover, #dbeafe)";
          el.style.color = "var(--like-active-text, #fff)";
        }
      }}
      onMouseLeave={(e) => {
        if (!liked) {
          const el = e.currentTarget;
          el.style.backgroundColor = "var(--like-bg, #f3f4f6)";
          el.style.color = "var(--like-text, #374151)";
        }
      }}
    >
      <span style={iconStyle} className="text-xl transition-transform duration-300">
        {liked ? (
          <span className="relative">
            <span className="absolute inset-0 animate-ping opacity-75">❤️</span>
            ❤️
          </span>
        ) : (
          "🤍"
        )}
      </span>
      <span className="text-sm font-medium" style={countStyle}>
        {count}
      </span>
    </button>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FaBrain,
  FaDatabase,
  FaRotate,
  FaCircleInfo,
  FaTriangleExclamation,
  FaCheck,
  FaLayerGroup,
} from "react-icons/fa6";

interface IndexStats {
  ready: boolean;
  articles: number;
  chunks: number;
  embeddedChunks: number;
  embeddingConfigured: boolean;
  embeddingModel: string;
  mode: "hybrid" | "keyword";
  message?: string;
}

interface RebuildResult {
  articles: number;
  chunks: number;
  embeddedChunks: number;
  mode: "hybrid" | "keyword";
  warning?: string;
}

export default function AdminAIPage() {
  const [stats, setStats] = useState<IndexStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [rebuilding, setRebuilding] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RebuildResult | null>(null);

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch("/api/ai/reindex", { cache: "no-store" });
      const data = (await res.json()) as IndexStats & { error?: string };
      if (!res.ok || data.error) throw new Error(data.error || "加载失败");
      setStats(data);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleRebuild = async () => {
    if (rebuilding) return;
    setRebuilding(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/ai/reindex", { method: "POST" });
      const data = (await res.json()) as RebuildResult & { error?: string };
      if (!res.ok || data.error) throw new Error(data.error || "重建索引失败");
      setResult(data);
      await loadStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "重建索引失败");
    } finally {
      setRebuilding(false);
    }
  };

  return (
    <div>
      <h1 className="admin-page-title">
        <FaBrain /> AI 知识库
      </h1>

      <div className="admin-stats">
        <div className="admin-stat-card">
          <div className="admin-stat-icon blue">
            <FaDatabase />
          </div>
          <div className="admin-stat-info">
            <span className="admin-stat-value">{stats?.articles ?? "-"}</span>
            <span className="admin-stat-label">已收录文章</span>
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-icon purple">
            <FaLayerGroup />
          </div>
          <div className="admin-stat-info">
            <span className="admin-stat-value">{stats?.chunks ?? "-"}</span>
            <span className="admin-stat-label">知识分块</span>
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-icon green">
            <FaCheck />
          </div>
          <div className="admin-stat-info">
            <span className="admin-stat-value">{stats?.embeddedChunks ?? "-"}</span>
            <span className="admin-stat-label">已生成向量</span>
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-icon blue">
            <FaBrain />
          </div>
          <div className="admin-stat-info">
            <span className="admin-stat-value" style={{ fontSize: "1.05rem" }}>
              {stats ? (stats.mode === "hybrid" ? "混合检索（向量 + 关键词）" : "关键词 / 三元组") : "-"}
            </span>
            <span className="admin-stat-label">当前检索模式</span>
          </div>
        </div>
      </div>

      <div className="admin-card" style={{ maxWidth: 820 }}>
        <div className="admin-form-section">
          <h2 className="admin-form-section-title">
            <FaCircleInfo /> RAG 知识库问答
          </h2>
          <p style={{ fontSize: "0.9rem", lineHeight: 1.7, marginBottom: "1rem" }}>
            AI 聊天会自动从博客文章中检索相关片段，并基于这些内容回答、附上文章链接。
            新建 / 更新 / 删除文章时会自动同步索引；下方按钮用于重建全站索引（例如首次启用或调整 embedding 配置后）。
          </p>

          <div className="admin-inline-note">
            <FaCircleInfo aria-hidden />
            <span>
              当前 embedding 模型：<strong>{stats?.embeddingModel || "—"}</strong>
              {stats && !stats.embeddingConfigured
                ? "（未配置可用的 Embedding 密钥，使用关键词 / 三元组检索）"
                : stats && stats.embeddedChunks === 0
                  ? "（向量通道未启用，使用关键词 / 三元组检索）"
                  : ""}
            </span>
          </div>

          {loading && (
            <p style={{ marginTop: "1rem", fontSize: "0.9rem", opacity: 0.75 }}>正在读取索引状态…</p>
          )}

          {stats && !stats.ready && (
            <div
              className="admin-inline-note"
              style={{ marginTop: "1rem", color: "#b45309" }}
            >
              <FaTriangleExclamation aria-hidden />
              <span>{stats.message || "知识库尚未初始化"}</span>
            </div>
          )}

          {error && (
            <div
              className="admin-inline-note"
              style={{ marginTop: "1rem", color: "#dc2626" }}
            >
              <FaTriangleExclamation aria-hidden />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div
              className="admin-inline-note"
              style={{ marginTop: "1rem", color: "#059669" }}
            >
              <FaCheck aria-hidden />
              <span>
                已完成：{result.articles} 篇文章，{result.chunks} 个分块，{result.embeddedChunks} 个向量分块（
                {result.mode === "hybrid" ? "混合检索" : "关键词 / 三元组检索"}）。
                {result.warning ? ` ${result.warning}` : ""}
              </span>
            </div>
          )}

          <div style={{ marginTop: "1.5rem" }}>
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              onClick={handleRebuild}
              disabled={rebuilding || loading}
              style={{ opacity: rebuilding || loading ? 0.65 : 1, cursor: rebuilding ? "wait" : "pointer" }}
            >
              <FaRotate className={rebuilding ? "animate-spin" : ""} />{" "}
              {rebuilding ? "正在重建索引…" : "重建知识库索引"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

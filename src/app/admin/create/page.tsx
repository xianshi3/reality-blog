"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { uploadImage } from "@/lib/upload";
import MarkdownEditor from "@/components/admin/MarkdownEditor";
import {
  FaArrowLeft,
  FaCalendar,
  FaFileLines,
  FaFolder,
  FaImage,
  FaPaperPlane,
  FaPenToSquare,
  FaRotate,
  FaTags,
  FaTrashCan,
  FaUpload,
  FaWandMagicSparkles,
  FaXmark,
} from "react-icons/fa6";
import "../editor.css";

interface ArticleForm {
  title: string;
  summary: string;
  content: string;
  date: string;
  category: string;
  tags: string;
}

interface GeneratedMetaResponse {
  title?: string;
  summary?: string;
  category?: string;
  tags?: string[];
  error?: string;
}

const INITIAL_FORM: ArticleForm = {
  title: "",
  summary: "",
  content: "",
  date: "",
  category: "",
  tags: "",
};

function getTodayString(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

export default function CreateArticle() {
  const [form, setForm] = useState<ArticleForm>(INITIAL_FORM);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const [metaLoading, setMetaLoading] = useState(false);
  const [metaError, setMetaError] = useState("");
  const [metaSuccess, setMetaSuccess] = useState("");

  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 生成并释放封面预览地址，避免每次渲染重复创建 object URL
  useEffect(() => {
    if (!imageFile) {
      setCoverPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setCoverPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const handleImageSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSubmitError("");
      setImageFile(file);
    }
  }, []);

  const removeCover = useCallback(() => {
    setImageFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const updateField = useCallback((field: keyof ArticleForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleGenerateMeta = async () => {
    if (metaLoading || loading) return;
    const content = form.content.trim();
    if (content.length < 20) {
      setMetaError("请先输入一些正文内容，AI 再根据正文自动生成基本信息");
      setMetaSuccess("");
      return;
    }

    setMetaLoading(true);
    setMetaError("");
    setMetaSuccess("");
    try {
      const res = await fetch("/api/admin/article-meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: form.title, content }),
      });
      let data: GeneratedMetaResponse = {};
      try {
        data = (await res.json()) as GeneratedMetaResponse;
      } catch {
        throw new Error("响应解析失败");
      }
      if (!res.ok || data.error) {
        throw new Error(data.error || "AI 生成失败");
      }

      const generatedTags = Array.isArray(data.tags)
        ? data.tags
            .map((tag) => String(tag).trim())
            .filter(Boolean)
            .join(", ")
        : "";

      const generatedTitle = typeof data.title === "string" ? data.title.trim() : "";
      const generatedSummary = typeof data.summary === "string" ? data.summary.trim() : "";
      const generatedCategory = typeof data.category === "string" ? data.category.trim() : "";
      const hadTitle = form.title.trim().length > 0;

      setForm((prev) => ({
        ...prev,
        title: prev.title.trim() || generatedTitle,
        summary: generatedSummary || prev.summary,
        category: generatedCategory || prev.category,
        tags: generatedTags || prev.tags,
        date: prev.date || getTodayString(),
      }));
      setMetaSuccess(
        hadTitle || !generatedTitle
          ? "已根据正文自动填充摘要 / 分类 / 标签"
          : "已根据正文自动填充标题 / 摘要 / 分类 / 标签"
      );
    } catch (err) {
      setMetaError(err instanceof Error ? err.message : "AI 生成失败，请稍后再试");
    } finally {
      setMetaLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (loading) return;
    if (!form.title.trim()) {
      setSubmitError("标题不能为空");
      return;
    }

    setSubmitError("");
    setLoading(true);
    let imageUrl = "";

    if (imageFile) {
      setUploading(true);
      try {
        imageUrl = await uploadImage(imageFile);
      } catch (error: unknown) {
        setSubmitError(
          "封面图片上传失败：" +
            (error instanceof Error ? error.message : "未知错误")
        );
        setUploading(false);
        setLoading(false);
        return;
      }
      setUploading(false);
    }

    const insertData: Record<string, unknown> = { ...form };
    insertData.title = form.title.trim();
    if (imageUrl) insertData.image_url = imageUrl;
    for (const key of ["date", "summary", "content", "category", "tags"] as const) {
      if (!form[key]) delete insertData[key];
    }

    try {
      const res = await fetch("/api/article", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(insertData),
      });
      if (!res.ok) {
        let data: { error?: string } = {};
        try {
          data = await res.json();
        } catch {
          // 非 JSON 响应按通用错误处理
        }
        throw new Error(data.error || `请求失败（${res.status}）`);
      }
      router.push("/admin/articles");
    } catch (error: unknown) {
      setSubmitError(
        "发布失败：" + (error instanceof Error ? error.message : "请稍后重试")
      );
    } finally {
      setLoading(false);
      setUploading(false);
    }
  };

  return (
    <div className="editor-page">
      <div className="editor-header">
        <div className="editor-header-left">
          <Link
            href="/admin/articles"
            className="editor-back-btn"
            aria-label="返回文章管理"
            title="返回文章管理"
          >
            <FaArrowLeft />
          </Link>
          <div className="min-w-0">
            <h1 className="admin-page-title editor-page-title">
              <FaPenToSquare /> 撰写新文章
            </h1>
            <p className="editor-header-sub">
              支持 Markdown、实时预览、图片插入与 AI 智能填充
            </p>
          </div>
        </div>
        <button
          type="button"
          className="editor-submit-btn"
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <>
              <span className="btn-spinner" />
              {uploading ? "上传封面中..." : "发布中..."}
            </>
          ) : (
            <>
              <FaPaperPlane /> 发布文章
            </>
          )}
        </button>
      </div>

      {submitError && (
        <div
          className="editor-inline-error"
          style={{ marginBottom: "1rem" }}
          role="alert"
        >
          <span>{submitError}</span>
          <button
            type="button"
            aria-label="关闭提示"
            onClick={() => setSubmitError("")}
          >
            <FaXmark />
          </button>
        </div>
      )}

      <div className="editor-body">
        <div className="editor-main">
          <input
            type="text"
            placeholder="输入文章标题..."
            className="editor-title-input"
            value={form.title}
            onChange={(e) => updateField("title", e.target.value)}
            aria-label="文章标题"
          />

          <MarkdownEditor
            value={form.content}
            onChange={(content) => updateField("content", content)}
            placeholder="开始写作，支持 Markdown 语法；工具栏可切换预览、插入图片，也支持直接粘贴或拖拽图片..."
          />
        </div>

        <aside className="editor-sidebar">
          <div className="editor-card">
            <div className="editor-card-head">
              <h3 className="editor-card-title">
                <FaImage /> 文章封面
              </h3>
              {imageFile && (
                <button
                  type="button"
                  className="editor-text-btn is-danger"
                  onClick={removeCover}
                  disabled={uploading || loading}
                >
                  <FaTrashCan /> 移除
                </button>
              )}
            </div>
            <button
              type="button"
              className="editor-upload-btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || loading}
            >
              <FaUpload />{" "}
              {uploading
                ? "上传中..."
                : imageFile
                  ? "更换封面图片"
                  : "选择封面图片"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleImageSelect}
              disabled={uploading || loading}
              hidden
            />
            {coverPreviewUrl ? (
              <div className="editor-preview-wrap">
                <img
                  src={coverPreviewUrl}
                  alt="封面预览"
                  className="editor-preview-img"
                />
              </div>
            ) : (
              <div className="editor-cover-empty">
                <FaImage />
                <span>暂无封面，发布前可选择图片</span>
              </div>
            )}
            <p className="editor-upload-hint">支持 JPG / PNG / WebP，上传前自动压缩</p>
          </div>

          <div className="editor-card">
            <div className="editor-card-head">
              <h3 className="editor-card-title">
                <FaFileLines /> 基本信息
              </h3>
              <button
                type="button"
                className="editor-ai-btn"
                onClick={handleGenerateMeta}
                disabled={metaLoading || loading}
                title="AI 读取当前正文，自动生成标题、摘要、分类与标签"
              >
                {metaLoading ? (
                  <FaRotate className="editor-ai-spin" />
                ) : (
                  <FaWandMagicSparkles />
                )}
                <span>{metaLoading ? "生成中..." : "AI 智能填写"}</span>
              </button>
            </div>

            {metaError && (
              <div className="editor-ai-feedback is-error" role="alert">
                {metaError}
              </div>
            )}
            {metaSuccess && !metaError && (
              <div className="editor-ai-feedback is-success" role="status">
                {metaSuccess}
              </div>
            )}

            <div className="editor-field">
              <label className="editor-field-label" htmlFor="article-summary">
                摘要
              </label>
              <textarea
                id="article-summary"
                className="editor-field-input editor-field-textarea"
                placeholder="文章简要概述，可点击上方 AI 自动生成..."
                rows={3}
                value={form.summary}
                onChange={(e) => updateField("summary", e.target.value)}
              />
            </div>
            <div className="editor-field">
              <label className="editor-field-label" htmlFor="article-category">
                <FaFolder /> 分类
              </label>
              <input
                id="article-category"
                className="editor-field-input"
                placeholder="如：技术、生活、教程"
                value={form.category}
                onChange={(e) => updateField("category", e.target.value)}
              />
            </div>
          </div>

          <div className="editor-card">
            <h3 className="editor-card-title">
              <FaTags /> 元数据
            </h3>
            <div className="editor-field">
              <label className="editor-field-label" htmlFor="article-tags">
                标签
              </label>
              <input
                id="article-tags"
                className="editor-field-input"
                placeholder="逗号分隔，如：React, Next.js"
                value={form.tags}
                onChange={(e) => updateField("tags", e.target.value)}
              />
              <p className="editor-field-hint">多个标签用逗号分隔，可手动修改 AI 生成结果</p>
            </div>
            <div className="editor-field">
              <label className="editor-field-label" htmlFor="article-date">
                <FaCalendar /> 发布日期
              </label>
              <input
                id="article-date"
                className="editor-field-input"
                type="date"
                value={form.date}
                onChange={(e) => updateField("date", e.target.value)}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

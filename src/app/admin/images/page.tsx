"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { uploadImageWithProgress } from "@/lib/upload";
import {
  FaTrashCan,
  FaImages,
  FaUpload,
  FaImage,
  FaLink,
  FaCopy,
  FaCheck,
  FaMagnifyingGlass,
  FaXmark,
  FaRotateRight,
  FaEye,
  FaCloudArrowUp,
} from "react-icons/fa6";
import "./images.css";

type UsageKey = "avatar" | "parallax" | "cover" | "content";

interface UsedInArticle {
  id: string;
  title: string;
  kind: "cover" | "content";
}

interface ImageItem {
  name: string;
  url: string;
  size: number | null;
  createdAt: string | null;
  usages: UsageKey[];
  usedIn: UsedInArticle[];
}

interface ImagesResponse {
  images?: ImageItem[];
  error?: string;
}

type FilterKey = "all" | UsageKey | "unused";
type SortKey = "newest" | "largest" | "name";

const USAGE_LABELS: Record<UsageKey, string> = {
  avatar: "头像",
  parallax: "视差背景",
  cover: "文章封面",
  content: "文章插图",
};

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "全部" },
  { key: "cover", label: "封面" },
  { key: "content", label: "插图" },
  { key: "avatar", label: "头像" },
  { key: "parallax", label: "视差背景" },
  { key: "unused", label: "未使用" },
];

const IMAGE_FILE_PATTERN = /\.(jpe?g|png|webp|gif)$/i;

function formatSize(size?: number | null): string {
  if (!size || !Number.isFinite(size)) return "未知大小";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function sanitizeAlt(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  return base.replace(/[\[\]\r\n]/g, " ").trim() || "图片";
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

function getPrimaryTitle(image: ImageItem): string {
  if (image.usedIn[0]) return image.usedIn[0].title;
  if (image.usages.length > 0) {
    return image.usages.map((usage) => USAGE_LABELS[usage]).join(" · ");
  }
  return image.name;
}

function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") || IMAGE_FILE_PATTERN.test(file.name);
}

function ImageSkeleton() {
  return (
    <div className="image-grid">
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="admin-skeleton"
          style={{ height: 208, borderRadius: 12 }}
        />
      ))}
    </div>
  );
}

export default function ImageManagerPage() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadLabel, setUploadLabel] = useState("");
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadError, setUploadError] = useState("");

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [sort, setSort] = useState<SortKey>("newest");

  const [preview, setPreview] = useState<ImageItem | null>(null);
  const [previewDims, setPreviewDims] = useState<{ w: number; h: number } | null>(
    null
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [dragActive, setDragActive] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragDepthRef = useRef(0);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(""), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const loadImages = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/admin/images", { cache: "no-store" });
      let data: ImagesResponse = {};
      try {
        data = (await res.json()) as ImagesResponse;
      } catch {
        throw new Error("响应解析失败");
      }
      if (!res.ok || data.error) {
        throw new Error(data.error || "加载图片失败");
      }
      setImages(Array.isArray(data.images) ? data.images : []);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "加载图片失败");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadImages(false);
  }, [loadImages]);

  useEffect(() => {
    if (!preview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreview(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [preview]);

  const copyValue = useCallback(
    async (text: string, key: string, message: string) => {
      const ok = await copyToClipboard(text);
      if (!ok) {
        showNotice("复制失败，请手动复制");
        return;
      }
      setCopiedKey(key);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopiedKey(null), 1600);
      showNotice(message);
    },
    [showNotice]
  );

  const handleUploadFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter(isImageFile);
      if (files.length === 0) {
        showNotice("请选择图片文件（支持 JPG / PNG / WebP / GIF）");
        return;
      }

      setUploading(true);
      setUploadPercent(0);
      setUploadError("");

      let successCount = 0;
      let failedCount = 0;
      let firstError = "";

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadLabel(
          files.length > 1
            ? `正在上传 ${i + 1}/${files.length}：${file.name}`
            : `正在上传：${file.name}`
        );
        try {
          await uploadImageWithProgress(file, (loaded, total) => {
            const ratio = total > 0 ? loaded / total : 0;
            setUploadPercent(
              Math.round(((i + Math.min(1, ratio)) / files.length) * 100)
            );
          });
          successCount += 1;
        } catch (err) {
          failedCount += 1;
          if (!firstError) {
            firstError =
              err instanceof Error ? err.message : "图片上传失败";
          }
        }
      }

      setUploading(false);
      setUploadLabel("");
      setUploadPercent(0);

      if (failedCount > 0) {
        setUploadError(
          successCount > 0
            ? `${failedCount} 张图片上传失败：${firstError}`
            : `上传失败：${firstError}`
        );
      }
      if (successCount > 0) {
        await loadImages(true);
        showNotice(
          failedCount > 0
            ? `成功上传 ${successCount} 张，${failedCount} 张失败`
            : `已上传 ${successCount} 张图片`
        );
      }
    },
    [loadImages, showNotice]
  );

  const handleDelete = useCallback(
    async (image: ImageItem) => {
      const usageParts = [
        ...image.usages.map((usage) => USAGE_LABELS[usage]),
        ...image.usedIn.map(
          (item) => `${item.title}（${item.kind === "cover" ? "封面" : "插图"}）`
        ),
      ];
      const uniqueUsage = Array.from(new Set(usageParts));
      const confirmMessage =
        uniqueUsage.length > 0
          ? `该图片正在被使用：\n${uniqueUsage.join(
              "\n"
            )}\n\n删除后相关位置将无法显示，确定删除吗？`
          : "确定要删除这张图片吗？";
      if (!window.confirm(confirmMessage)) return;

      setDeleting(image.name);
      try {
        const res = await fetch("/api/storage", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: image.name }),
        });
        let data: { error?: string } = {};
        try {
          data = await res.json();
        } catch {
          // 非 JSON 响应按通用错误处理
        }
        if (!res.ok) {
          throw new Error(data.error || "删除失败");
        }
        setImages((prev) => prev.filter((item) => item.name !== image.name));
        if (preview?.name === image.name) setPreview(null);
        showNotice("已删除图片");
      } catch (err) {
        showNotice(err instanceof Error ? `删除失败：${err.message}` : "删除失败");
      } finally {
        setDeleting(null);
      }
    },
    [preview, showNotice]
  );

  const counts = useMemo(() => {
    const result: Record<FilterKey, number> = {
      all: images.length,
      cover: 0,
      content: 0,
      avatar: 0,
      parallax: 0,
      unused: 0,
    };
    for (const image of images) {
      if (image.usages.length === 0) {
        result.unused += 1;
        continue;
      }
      for (const usage of image.usages) {
        result[usage] += 1;
      }
    }
    return result;
  }, [images]);

  const filteredImages = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = images.filter((image) => {
      if (filter === "unused" && image.usages.length > 0) return false;
      if (
        filter !== "all" &&
        filter !== "unused" &&
        !image.usages.includes(filter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        image.name.toLowerCase().includes(q) ||
        image.usedIn.some((item) => item.title.toLowerCase().includes(q)) ||
        image.usages.some((usage) =>
          USAGE_LABELS[usage].toLowerCase().includes(q)
        )
      );
    });

    const sorted = [...list];
    if (sort === "largest") {
      sorted.sort((a, b) => (b.size ?? 0) - (a.size ?? 0));
    } else if (sort === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      sorted.sort(
        (a, b) =>
          (Date.parse(b.createdAt ?? "") || 0) -
            (Date.parse(a.createdAt ?? "") || 0) ||
          b.name.localeCompare(a.name)
      );
    }
    return sorted;
  }, [images, query, filter, sort]);

  const totalFilteredSize = useMemo(
    () => filteredImages.reduce((sum, image) => sum + (image.size ?? 0), 0),
    [filteredImages]
  );

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer?.types ?? []).includes("Files")) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setDragActive(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer?.types ?? []).includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setDragActive(false);
    if (uploading) {
      showNotice("图片正在上传，请稍候再拖入");
      return;
    }
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      void handleUploadFiles(files);
    }
  };

  const hasActiveFilters = query.trim().length > 0 || filter !== "all";

  return (
    <div
      className="image-manager"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="admin-page-title">
        <FaImages /> 图片管理
        {!loading && (
          <span className="image-title-count">{images.length}</span>
        )}
      </div>

      {/* 工具栏：上传 / 刷新 / 拖拽提示 */}
      <div className="image-manager-toolbar">
        <div className="image-manager-actions">
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            <FaUpload />
            {uploading ? `上传中 ${uploadPercent}%...` : "上传图片"}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = e.target.files;
              if (files && files.length > 0) void handleUploadFiles(files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => void loadImages(true)}
            disabled={loading || refreshing}
            aria-label="刷新图片列表"
          >
            <FaRotateRight className={refreshing ? "is-spinning" : ""} />
            {refreshing ? "刷新中..." : "刷新"}
          </button>
          <span className="image-drop-hint">
            <FaCloudArrowUp aria-hidden /> 支持拖拽多张图片到页面任意位置上传
          </span>
        </div>

        {uploading && (
          <div
            className="image-upload-progress"
            role="progressbar"
            aria-valuenow={uploadPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span className="image-upload-progress-label">{uploadLabel}</span>
            <div className="image-upload-progress-track">
              <span style={{ width: `${uploadPercent}%` }} />
            </div>
            <span className="image-upload-progress-percent">
              {uploadPercent}%
            </span>
          </div>
        )}
      </div>

      {uploadError && (
        <div className="image-banner image-banner-error" role="alert">
          <span>{uploadError}</span>
          <button
            type="button"
            aria-label="关闭上传错误提示"
            onClick={() => setUploadError("")}
          >
            <FaXmark />
          </button>
        </div>
      )}

      {loadError && images.length > 0 && (
        <div className="image-banner image-banner-error" role="alert">
          <span>刷新图片列表失败：{loadError}</span>
          <button
            type="button"
            aria-label="关闭错误提示"
            onClick={() => setLoadError("")}
          >
            <FaXmark />
          </button>
        </div>
      )}

      {/* 搜索 / 排序 / 筛选 */}
      {!loading && images.length > 0 && (
        <div className="image-controls">
          <div className="image-search">
            <FaMagnifyingGlass aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索文件名、文章标题或用途…"
              aria-label="搜索图片"
            />
            {query && (
              <button
                type="button"
                aria-label="清空搜索"
                onClick={() => setQuery("")}
              >
                <FaXmark />
              </button>
            )}
          </div>

          <select
            className="image-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="排序方式"
          >
            <option value="newest">最新上传</option>
            <option value="largest">文件最大</option>
            <option value="name">名称 A-Z</option>
          </select>
        </div>
      )}

      {!loading && images.length > 0 && (
        <div className="image-filter-row">
          <div
            className="image-filters"
            role="tablist"
            aria-label="按用途筛选图片"
          >
            {FILTERS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                className={`image-filter-btn ${
                  filter === key ? "is-active" : ""
                }`}
                onClick={() => setFilter(key)}
              >
                {label}
                <span>{counts[key]}</span>
              </button>
            ))}
          </div>
          <span className="image-summary">
            共 {filteredImages.length} 张
            {totalFilteredSize > 0
              ? ` · ${formatSize(totalFilteredSize)}`
              : ""}
          </span>
        </div>
      )}

      {/* 内容区 */}
      {loading ? (
        <ImageSkeleton />
      ) : loadError && images.length === 0 ? (
        <div className="image-state">
          <FaImages />
          <p>加载图片失败：{loadError}</p>
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => void loadImages(false)}
          >
            <FaRotateRight /> 重试
          </button>
        </div>
      ) : images.length === 0 ? (
        <div className="image-state">
          <FaImages />
          <p>暂无图片</p>
          <span>点击上方「上传图片」或直接把图片拖到页面中</span>
        </div>
      ) : filteredImages.length === 0 ? (
        <div className="image-state">
          <FaImage />
          <p>没有符合条件的图片</p>
          {hasActiveFilters && (
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              清空筛选条件
            </button>
          )}
        </div>
      ) : (
        <div className="image-grid">
          {filteredImages.map((image, idx) => (
            <div
              key={image.name}
              className="image-card"
              style={{ animationDelay: `${Math.min(idx, 12) * 30}ms` }}
              title={[
                image.name,
                ...image.usedIn.map(
                  (item) =>
                    `${item.title}（${item.kind === "cover" ? "封面" : "插图"}）`
                ),
              ].join("\n")}
            >
              <div className="image-badges">
                {image.usages.length === 0 ? (
                  <span className="image-usage-badge usage-unused">未使用</span>
                ) : (
                  image.usages.map((usage) => (
                    <span
                      key={usage}
                      className={`image-usage-badge usage-${usage}`}
                    >
                      {USAGE_LABELS[usage]}
                    </span>
                  ))
                )}
              </div>

              <div className="image-actions">
                <button
                  type="button"
                  className="image-action-btn"
                  aria-label={`预览 ${image.name}`}
                  title="预览"
                  onClick={() => {
                    setPreviewDims(null);
                    setPreview(image);
                  }}
                >
                  <FaEye />
                </button>
                <button
                  type="button"
                  className="image-action-btn"
                  aria-label={`复制 ${image.name} 的链接`}
                  title={
                    copiedKey === `url-${image.name}`
                      ? "已复制链接"
                      : "复制图片链接"
                  }
                  onClick={() =>
                    void copyValue(
                      image.url,
                      `url-${image.name}`,
                      "已复制图片链接"
                    )
                  }
                >
                  {copiedKey === `url-${image.name}` ? (
                    <FaCheck />
                  ) : (
                    <FaLink />
                  )}
                </button>
                <button
                  type="button"
                  className="image-action-btn is-danger"
                  aria-label={`删除图片 ${image.name}`}
                  title="删除图片"
                  disabled={deleting === image.name}
                  onClick={() => void handleDelete(image)}
                >
                  <FaTrashCan />
                </button>
              </div>

              <button
                type="button"
                className="image-thumb"
                onClick={() => {
                  setPreviewDims(null);
                  setPreview(image);
                }}
              >
                <img
                  src={image.url}
                  alt={getPrimaryTitle(image)}
                  loading="lazy"
                  decoding="async"
                />
              </button>

              <button
                type="button"
                className="image-info"
                onClick={() => {
                  setPreviewDims(null);
                  setPreview(image);
                }}
              >
                <span className="image-title">{getPrimaryTitle(image)}</span>
                <span className="image-meta">
                  {formatSize(image.size)}
                  {image.createdAt ? ` · ${formatDate(image.createdAt)}` : ""}
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 拖拽上传遮罩 */}
      {dragActive && (
        <div className="image-drop-overlay" aria-hidden>
          <div>
            <FaCloudArrowUp />
            <p>松开鼠标上传图片</p>
            <span>支持一次拖入多张图片</span>
          </div>
        </div>
      )}

      {/* 轻提示 */}
      {notice && (
        <div className="image-toast" role="status">
          {notice}
        </div>
      )}

      {/* 图片预览弹窗 */}
      {preview && (
        <div
          className="image-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="图片预览"
          onClick={() => setPreview(null)}
        >
          <div
            className="image-lightbox-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="image-lightbox-head">
              <div className="min-w-0">
                <p className="image-lightbox-title">{preview.name}</p>
                <p className="image-lightbox-sub">
                  {formatSize(preview.size)}
                  {previewDims
                    ? ` · ${previewDims.w} × ${previewDims.h}`
                    : ""}
                  {preview.createdAt
                    ? ` · ${formatDate(preview.createdAt)}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                className="image-lightbox-close"
                aria-label="关闭预览"
                onClick={() => setPreview(null)}
              >
                <FaXmark />
              </button>
            </div>

            <div className="image-lightbox-body">
              <img
                src={preview.url}
                alt={getPrimaryTitle(preview)}
                onLoad={(e) =>
                  setPreviewDims({
                    w: e.currentTarget.naturalWidth,
                    h: e.currentTarget.naturalHeight,
                  })
                }
              />
            </div>

            {(preview.usages.length > 0 || preview.usedIn.length > 0) && (
              <div className="image-lightbox-usage">
                <span className="image-lightbox-usage-label">使用情况</span>
                <div className="image-lightbox-tags">
                  {preview.usages.map((usage) => (
                    <span
                      key={usage}
                      className={`image-usage-badge usage-${usage} is-static`}
                    >
                      {USAGE_LABELS[usage]}
                    </span>
                  ))}
                  {preview.usedIn.map((item, i) => (
                    <span
                      key={`${item.id}-${item.kind}-${i}`}
                      className="image-lightbox-article"
                    >
                      {item.title} · {item.kind === "cover" ? "封面" : "插图"}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="image-lightbox-actions">
              <button
                type="button"
                onClick={() =>
                  void copyValue(
                    preview.url,
                    `url-${preview.name}`,
                    "已复制图片链接"
                  )
                }
              >
                {copiedKey === `url-${preview.name}` ? (
                  <FaCheck />
                ) : (
                  <FaLink />
                )}
                {copiedKey === `url-${preview.name}` ? "已复制" : "复制链接"}
              </button>
              <button
                type="button"
                onClick={() =>
                  void copyValue(
                    `![${sanitizeAlt(preview.name)}](${preview.url})`,
                    `md-${preview.name}`,
                    "已复制 Markdown"
                  )
                }
              >
                {copiedKey === `md-${preview.name}` ? (
                  <FaCheck />
                ) : (
                  <FaCopy />
                )}
                {copiedKey === `md-${preview.name}`
                  ? "已复制"
                  : "复制 Markdown"}
              </button>
              <button
                type="button"
                className="is-danger"
                disabled={deleting === preview.name}
                onClick={() => void handleDelete(preview)}
              >
                <FaTrashCan />
                {deleting === preview.name ? "删除中..." : "删除图片"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { uploadImageWithProgress } from "@/lib/upload";
import { formatBytes } from "@/lib/imageCompress";
import ArticleContent from "@/components/article/ArticleContent";
import {
  FaBold,
  FaItalic,
  FaHeading,
  FaCode,
  FaListOl,
  FaListUl,
  FaImage,
  FaUpload,
  FaXmark,
  FaMagnifyingGlass,
  FaRotateRight,
  FaCheck,
  FaPen,
  FaEye,
} from "react-icons/fa6";

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

interface LibraryImage {
  name: string;
  url: string;
  size?: number | null;
  createdAt?: string | null;
  usages?: string[];
  usedIn?: Array<{ id: string; title: string; kind: string }>;
}

interface LibraryResponse {
  images?: LibraryImage[];
  error?: string;
}

const IMAGE_EXT_PATTERN = /\.(jpe?g|png|webp|gif)$/i;

const TOOLBAR_ACTIONS = [
  { label: "标题 1", Icon: FaHeading, markdown: "# " },
  { label: "标题 2", Icon: FaHeading, markdown: "## ", style: { fontSize: "0.85rem" } },
  { label: "标题 3", Icon: FaHeading, markdown: "### ", style: { fontSize: "0.75rem" } },
  { label: "加粗", Icon: FaBold, markdown: "**加粗文字**" },
  { label: "斜体", Icon: FaItalic, markdown: "*斜体文字*" },
  { label: "代码块", Icon: FaCode, markdown: "\n```\n\n```\n" },
  { label: "有序列表", Icon: FaListOl, markdown: "\n1. " },
  { label: "无序列表", Icon: FaListUl, markdown: "\n- " },
] as const;

function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") || IMAGE_EXT_PATTERN.test(file.name);
}

function sanitizeAlt(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  const cleaned = base.replace(/[\[\]\r\n]/g, " ").trim();
  return cleaned || "图片";
}

/**
 * Markdown 文章编辑器：
 * - 保留原有工具栏与 Markdown 文本域
 * - 工具栏图片按钮支持「本地上传」和「从图库选择」
 * - 支持直接粘贴截图、拖拽图片到编辑区自动上传并插入 Markdown
 * - 在光标位置插入图片语法，并在上传期间显示进度
 */
export default function MarkdownEditor({
  value,
  onChange,
  placeholder = "开始写作，支持 Markdown 语法...",
}: MarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef(value);
  const selectionRef = useRef({ start: value.length, end: value.length });
  const uploadingRef = useRef(false);

  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadLabel, setUploadLabel] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState("");

  const [showLibrary, setShowLibrary] = useState(false);
  const [libraryImages, setLibraryImages] = useState<LibraryImage[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const [libraryError, setLibraryError] = useState("");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryReloadKey, setLibraryReloadKey] = useState(0);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  // 打开图库时按需加载图片列表
  useEffect(() => {
    if (!showLibrary || libraryLoaded) return;
    let cancelled = false;
    setLibraryLoading(true);
    setLibraryError("");

    fetch("/api/admin/images", { cache: "no-store" })
      .then(async (res) => {
        let data: LibraryResponse = {};
        try {
          data = (await res.json()) as LibraryResponse;
        } catch {
          throw new Error("响应解析失败");
        }
        if (!res.ok || data.error) {
          throw new Error(data.error || "加载图库失败");
        }
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setLibraryImages(Array.isArray(data.images) ? data.images : []);
        setLibraryLoaded(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setLibraryError(err instanceof Error ? err.message : "加载图库失败");
      })
      .finally(() => {
        if (!cancelled) setLibraryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [showLibrary, libraryLoaded, libraryReloadKey]);

  // 图库弹窗支持 Esc 关闭
  useEffect(() => {
    if (!showLibrary) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowLibrary(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showLibrary]);

  const syncSelection = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    // 编辑器未聚焦且光标停在开头时，默认把图片插到文末，避免误插到文章最前面
    if (document.activeElement !== el && start === 0 && end === 0 && el.value.length > 0) {
      selectionRef.current = { start: el.value.length, end: el.value.length };
      return;
    }
    selectionRef.current = { start, end };
  }, []);

  const restoreSelection = useCallback((position: number) => {
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const pos = Math.min(Math.max(position, 0), el.value.length);
      el.setSelectionRange(pos, pos);
      selectionRef.current = { start: pos, end: pos };
    });
  }, []);

  const insertRawMarkdown = useCallback(
    (markdown: string) => {
      const source = valueRef.current;
      const start = Math.min(Math.max(selectionRef.current.start, 0), source.length);
      const end = Math.min(Math.max(selectionRef.current.end, start), source.length);
      const nextValue = source.slice(0, start) + markdown + source.slice(end);
      valueRef.current = nextValue;
      onChange(nextValue);
      restoreSelection(start + markdown.length);
    },
    [onChange, restoreSelection]
  );

  const insertImages = useCallback(
    (images: Array<{ url: string; alt: string }>) => {
      if (images.length === 0) return;
      const source = valueRef.current;
      const start = Math.min(Math.max(selectionRef.current.start, 0), source.length);
      const end = Math.min(Math.max(selectionRef.current.end, start), source.length);
      const before = source.slice(0, start);
      const after = source.slice(end);
      const markdown = images
        .map((image) => `![${image.alt}](${image.url})`)
        .join("\n\n");
      const prefix = before.length > 0 && !before.endsWith("\n") ? "\n" : "";
      const suffix = after.length > 0 ? (after.startsWith("\n") ? "\n" : "\n\n") : "\n";
      const inserted = `${prefix}${markdown}${suffix}`;
      const nextValue = before + inserted + after;
      valueRef.current = nextValue;
      onChange(nextValue);
      const cursor = before.length + inserted.length;
      restoreSelection(cursor);
    },
    [onChange, restoreSelection]
  );

  const handleUploadFiles = useCallback(
    async (fileList: FileList | File[], closeModalAfter = false) => {
      const files = Array.from(fileList).filter(isImageFile);
      if (files.length === 0) {
        setError("请选择图片文件（支持 JPG / PNG / WebP / GIF）");
        return;
      }
      if (uploadingRef.current) {
        setError("图片正在上传，请稍候…");
        return;
      }

      uploadingRef.current = true;
      setUploading(true);
      setUploadPercent(0);
      setError("");

      const uploaded: Array<{ url: string; alt: string }> = [];
      let failedCount = 0;
      let firstError = "";

      try {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          setUploadLabel(
            files.length > 1
              ? `上传中 ${i + 1}/${files.length}：${file.name}`
              : `上传中：${file.name}`
          );
          try {
            const url = await uploadImageWithProgress(file, (loaded, total) => {
              const ratio = total > 0 ? loaded / total : 0;
              setUploadPercent(
                Math.round(((i + Math.min(1, ratio)) / files.length) * 100)
              );
            });
            uploaded.push({ url, alt: sanitizeAlt(file.name) });
            setLibraryImages((prev) => [
              {
                name: url.split("/").pop() || file.name,
                url,
                size: file.size,
                createdAt: new Date().toISOString(),
                usages: [],
                usedIn: [],
              },
              ...prev.filter((image) => image.url !== url),
            ]);
          } catch (err) {
            failedCount += 1;
            if (!firstError) {
              firstError =
                err instanceof Error
                  ? `上传失败（${file.name}）：${err.message}`
                  : `上传失败：${file.name}`;
            }
          }
        }

        if (uploaded.length > 0) {
          insertImages(uploaded);
          if (closeModalAfter) setShowLibrary(false);
        }
        if (failedCount > 0) {
          setError(
            uploaded.length > 0
              ? `${firstError}，其余 ${uploaded.length} 张已插入`
              : firstError
          );
        }
      } finally {
        uploadingRef.current = false;
        setUploading(false);
        setUploadPercent(0);
        setUploadLabel("");
      }
    },
    [insertImages]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind !== "file") continue;
        const file = item.getAsFile();
        if (file && file.type.startsWith("image/")) files.push(file);
      }
      if (files.length === 0) return;
      e.preventDefault();
      syncSelection();
      void handleUploadFiles(files);
    },
    [handleUploadFiles, syncSelection]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLTextAreaElement>) => {
      const files = Array.from(e.dataTransfer?.files ?? []).filter(isImageFile);
      if (files.length === 0) return;
      e.preventDefault();
      setDragOver(false);
      syncSelection();
      void handleUploadFiles(files);
    },
    [handleUploadFiles, syncSelection]
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLTextAreaElement>) => {
    if (!Array.from(e.dataTransfer?.types ?? []).includes("Files")) return;
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLTextAreaElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragOver(false);
  }, []);

  const openLibrary = useCallback(() => {
    syncSelection();
    setShowLibrary(true);
  }, [syncSelection]);

  const openLocalUpload = useCallback(() => {
    syncSelection();
    fileInputRef.current?.click();
  }, [syncSelection]);

  const charCount = useMemo(
    () => value.replace(/\s/g, "").length,
    [value]
  );
  const readMinutes = Math.max(1, Math.ceil(charCount / 400));

  const filteredLibraryImages = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    if (!q) return libraryImages;
    return libraryImages.filter((image) => {
      return (
        image.name.toLowerCase().includes(q) ||
        (image.usedIn ?? []).some((item) =>
          item.title.toLowerCase().includes(q)
        )
      );
    });
  }, [libraryImages, libraryQuery]);

  return (
    <div className="markdown-editor">
      <div className="editor-toolbar">
        {TOOLBAR_ACTIONS.map(({ label, Icon, markdown, ...rest }) => (
          <button
            key={label}
            type="button"
            className="toolbar-btn"
            title={label}
            disabled={mode === "preview"}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              syncSelection();
              insertRawMarkdown(markdown);
            }}
          >
            <Icon style={"style" in rest ? rest.style : undefined} />
          </button>
        ))}
        <button
          type="button"
          className="toolbar-btn"
          title="插入图片（支持粘贴 / 拖拽）"
          disabled={uploading || mode === "preview"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={openLibrary}
        >
          <FaImage />
        </button>
        <button
          type="button"
          className="toolbar-btn toolbar-btn-image-upload"
          title="上传本地图片并插入"
          disabled={uploading || mode === "preview"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={openLocalUpload}
        >
          <FaUpload />
        </button>

        <div
          className="editor-view-toggle"
          role="tablist"
          aria-label="编辑与预览切换"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "edit"}
            className={`editor-view-btn ${mode === "edit" ? "is-active" : ""}`}
            onClick={() => {
              setMode("edit");
              requestAnimationFrame(() => textareaRef.current?.focus());
            }}
          >
            <FaPen /> 编辑
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "preview"}
            className={`editor-view-btn ${mode === "preview" ? "is-active" : ""}`}
            onClick={() => setMode("preview")}
          >
            <FaEye /> 预览
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        hidden
        onChange={(e) => {
          const files = e.target.files;
          if (files && files.length > 0) {
            void handleUploadFiles(files, showLibrary);
          }
          e.target.value = "";
        }}
      />

      {uploading && (
        <div className="editor-upload-status" role="status" aria-live="polite">
          <span className="editor-upload-label">{uploadLabel}</span>
          <div className="editor-upload-bar">
            <span style={{ width: `${uploadPercent}%` }} />
          </div>
          <span className="editor-upload-percent">{uploadPercent}%</span>
        </div>
      )}

      {error && (
        <div className="editor-inline-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            aria-label="关闭提示"
            onClick={() => setError("")}
          >
            <FaXmark />
          </button>
        </div>
      )}

      {mode === "preview" ? (
        <div className="editor-markdown-preview" role="tabpanel" aria-label="Markdown 预览">
          {value.trim() ? (
            <ArticleContent content={value} />
          ) : (
            <div className="editor-preview-empty">
              <FaEye />
              <p>还没有内容，切回「编辑」开始写作吧</p>
            </div>
          )}
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          className={`editor-textarea ${dragOver ? "is-dragover" : ""}`}
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            syncSelection();
          }}
          onSelect={syncSelection}
          onKeyUp={syncSelection}
          onMouseUp={syncSelection}
          onPaste={handlePaste}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        />
      )}

      <div className="editor-status-bar">
        <span>
          {charCount.toLocaleString("zh-CN")} 字符 · 预计阅读 {readMinutes} 分钟
        </span>
        <span>支持 Markdown · 可粘贴 / 拖拽图片</span>
      </div>

      {showLibrary && (
        <div
          className="editor-image-modal"
          role="dialog"
          aria-modal="true"
          aria-label="插入图片"
          onClick={() => setShowLibrary(false)}
        >
          <div
            className="editor-image-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="editor-image-head">
              <div>
                <h3>插入图片</h3>
                <p>从图库选择，或上传本地图片插入到当前光标位置</p>
              </div>
              <button
                type="button"
                className="editor-image-close"
                aria-label="关闭"
                onClick={() => setShowLibrary(false)}
              >
                <FaXmark />
              </button>
            </div>

            <div className="editor-image-toolbar">
              <div className="editor-image-search">
                <FaMagnifyingGlass aria-hidden />
                <input
                  type="search"
                  placeholder="搜索图片名称或关联文章…"
                  value={libraryQuery}
                  onChange={(e) => setLibraryQuery(e.target.value)}
                  aria-label="搜索图库"
                />
              </div>
              <button
                type="button"
                className="editor-upload-btn editor-image-upload-btn"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploading ? (
                  <>
                    <span className="btn-spinner" /> 上传中 {uploadPercent}%
                  </>
                ) : (
                  <>
                    <FaUpload /> 上传本地图片
                  </>
                )}
              </button>
            </div>

            {uploading && (
              <div className="editor-upload-status" role="status">
                <span className="editor-upload-label">{uploadLabel}</span>
                <div className="editor-upload-bar">
                  <span style={{ width: `${uploadPercent}%` }} />
                </div>
                <span className="editor-upload-percent">{uploadPercent}%</span>
              </div>
            )}

            <div className="editor-image-grid-wrap">
              {libraryLoading && !libraryLoaded ? (
                <div className="editor-image-grid">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="admin-skeleton editor-image-skeleton"
                    />
                  ))}
                </div>
              ) : libraryError && !libraryLoaded ? (
                <div className="editor-image-empty">
                  <p>加载图库失败：{libraryError}</p>
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    onClick={() => {
                      setLibraryError("");
                      setLibraryReloadKey((k) => k + 1);
                    }}
                  >
                    <FaRotateRight /> 重试
                  </button>
                </div>
              ) : filteredLibraryImages.length === 0 ? (
                <div className="editor-image-empty">
                  <FaImage />
                  <p>
                    {libraryLoaded && libraryImages.length === 0
                      ? "图库中还没有图片，上传一张试试"
                      : "没有匹配的图片"}
                  </p>
                </div>
              ) : (
                <div className="editor-image-grid">
                  {filteredLibraryImages.map((image) => (
                    <button
                      key={image.url}
                      type="button"
                      className="editor-image-item"
                      title={`点击插入：${image.name}`}
                      onClick={() => {
                        insertImages([
                          { url: image.url, alt: sanitizeAlt(image.name) },
                        ]);
                        setShowLibrary(false);
                      }}
                    >
                      <img
                        src={image.url}
                        alt={image.name}
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="editor-image-item-info">
                        <span className="editor-image-item-name">
                          {image.name}
                        </span>
                        {typeof image.size === "number" && image.size > 0 && (
                          <span className="editor-image-item-meta">
                            {formatBytes(image.size)}
                          </span>
                        )}
                      </span>
                      <span className="editor-image-item-check" aria-hidden>
                        <FaCheck />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="editor-image-foot">
              也可以直接粘贴剪贴板图片，或把图片拖进编辑区自动上传并插入
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

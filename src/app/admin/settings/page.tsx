"use client";

import { useEffect, useRef, useState } from "react";
import { uploadImageWithProgress } from "@/lib/upload";
import ImageCropper from "@/components/common/ImageCropper";
import { mergeProfile, type Profile } from "@/types/profile";
import {
  FaCheck,
  FaUpload,
  FaUser,
  FaGear,
  FaImage,
  FaGlobe,
  FaPalette,
  FaLink,
  FaToggleOn,
  FaMagnifyingGlass,
  FaCircleInfo,
} from "react-icons/fa6";

type SettingsTab = "basic" | "site" | "appearance" | "social" | "features" | "seo";

type UploadField =
  | "avatar_url"
  | "parallax_image_url"
  | "site_logo"
  | "site_favicon"
  | "og_image";

type CropField = "avatar_url" | "parallax_image_url" | "og_image";

const TABS: { key: SettingsTab; label: string; icon: React.ComponentType }[] = [
  { key: "basic", label: "基本信息", icon: FaUser },
  { key: "site", label: "站点设置", icon: FaGlobe },
  { key: "appearance", label: "外观设置", icon: FaPalette },
  { key: "social", label: "社交链接", icon: FaLink },
  { key: "features", label: "功能开关", icon: FaToggleOn },
  { key: "seo", label: "SEO 与统计", icon: FaMagnifyingGlass },
];

const THEME_OPTIONS = [
  { value: "system", label: "跟随系统" },
  { value: "light", label: "浅色模式" },
  { value: "dark", label: "深色模式" },
];

function SettingsSkeleton() {
  return (
    <div>
      <div className="admin-page-title">
        <div className="admin-skeleton" style={{ width: 160, height: 28 }} />
      </div>
      <div className="admin-tabs">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="admin-skeleton" style={{ width: 92, height: 36, borderRadius: 8 }} />
        ))}
      </div>
      <div className="admin-card" style={{ maxWidth: 720 }}>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="mb-4">
            <div className="admin-skeleton" style={{ width: 60, height: 14, marginBottom: 6 }} />
            <div className="admin-skeleton" style={{ width: "100%", height: 38, borderRadius: 8 }} />
          </div>
        ))}
        <div className="admin-skeleton" style={{ width: 120, height: 38, borderRadius: 8, marginTop: 24 }} />
      </div>
    </div>
  );
}

const PARALLAX_DESKTOP_HEIGHT = 450;
const PARALLAX_MOBILE_HEIGHT = 280;
const PARALLAX_MOBILE_BREAKPOINT = 768;

/** 按当前窗口宽度计算首页视差区的实际宽高比（首页高度固定：桌面 450px / 窄屏 280px） */
function computeParallaxAspect(): number {
  if (typeof window === "undefined") return 16 / 5;
  const width = document.documentElement.clientWidth || window.innerWidth;
  const height =
    width < PARALLAX_MOBILE_BREAKPOINT
      ? PARALLAX_MOBILE_HEIGHT
      : PARALLAX_DESKTOP_HEIGHT;
  return Math.max(1.2, width / height);
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("basic");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [parallaxAspect, setParallaxAspect] = useState<number>(16 / 5);
  const profileRef = useRef<Profile | null>(null);

  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropField, setCropField] = useState<CropField | null>(null);
  const [cropDataUrl, setCropDataUrl] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<UploadField | null>(null);
  const [uploadPercent, setUploadPercent] = useState(0);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const parallaxInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  const ogImageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const updateAspect = () => setParallaxAspect(computeParallaxAspect());
    updateAspect();
    window.addEventListener("resize", updateAspect);
    return () => window.removeEventListener("resize", updateAspect);
  }, []);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        const merged = mergeProfile(data);
        profileRef.current = merged;
        setProfile(merged);
      })
      .catch((err) => {
        // 加载失败时保持空状态，避免用户误保存默认值覆盖线上设置
        setError(err instanceof Error ? err.message : "加载失败");
      })
      .finally(() => setLoading(false));
  }, []);

  const update = <K extends keyof Profile>(field: K, value: Profile[K]) =>
    setProfile((prev) => (prev ? { ...prev, [field]: value } : prev));

  const persistProfile = async (next: Profile): Promise<Profile> => {
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || "保存失败");
    return mergeProfile(data);
  };

  const handleTabChange = (tab: SettingsTab) => {
    setActiveTab(tab);
    setMessage("");
    setError("");
  };

  const uploadFile = async (file: File, field: UploadField, successMessage: string) => {
    setUploadingField(field);
    setUploadPercent(0);
    setMessage("");
    setError("");
    try {
      const url = await uploadImageWithProgress(file, (loaded, total) => {
        setUploadPercent(total > 0 ? Math.round((loaded / total) * 100) : 0);
      });
      const current = profileRef.current;
      if (!current) throw new Error("资料尚未加载完成，请刷新后重试");
      const next = { ...current, [field]: url };
      profileRef.current = next;
      setProfile(next);

      // 上传成功后立即持久化，避免用户忘记再点「保存设置」导致首页不更新
      try {
        const saved = await persistProfile(next);
        profileRef.current = saved;
        setProfile(saved);
        setMessage(`${successMessage}，已自动保存并生效`);
      } catch (saveErr) {
        setError(
          `图片已上传，但自动保存失败：${
            saveErr instanceof Error ? saveErr.message : "未知错误"
          }。请点击底部「保存设置」重试`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传失败，请重试");
    } finally {
      setUploadingField(null);
      setUploadPercent(0);
    }
  };

  const handleCropSelect = (file: File, field: CropField) => {
    const reader = new FileReader();
    reader.onload = () => {
      setCropFile(file);
      setCropField(field);
      setCropDataUrl(reader.result as string);
    };
    reader.onerror = () => setError("图片读取失败");
    reader.readAsDataURL(file);
  };

  const handleCropConfirm = async (blob: Blob) => {
    if (!cropField) return;
    const field = cropField;
    const name = cropFile?.name?.replace(/\.[^.]+$/, "") || "image";
    setCropFile(null);
    setCropField(null);
    setCropDataUrl(null);
    const file = new File([blob], `${name}.jpg`, { type: "image/jpeg" });
    await uploadFile(
      file,
      field,
      field === "avatar_url"
        ? "头像上传成功"
        : field === "parallax_image_url"
          ? "背景图上传成功"
          : "OG 图片上传成功"
    );
  };

  const handleCropCancel = () => {
    setCropFile(null);
    setCropField(null);
    setCropDataUrl(null);
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const saved = await persistProfile(profile);
      profileRef.current = saved;
      setProfile(saved);
      setMessage("设置已保存");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const renderProgress = (field: UploadField) => {
    if (uploadingField !== field) return null;
    return (
      <div
        className="upload-progress mt-3"
        role="progressbar"
        aria-valuenow={uploadPercent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="upload-progress-bar" style={{ width: `${uploadPercent}%` }} />
      </div>
    );
  };

  if (loading) return <SettingsSkeleton />;

  if (!profile) {
    return (
      <div>
        <h1 className="admin-page-title">
          <FaGear /> 设置
        </h1>
        <div className="admin-card text-center" style={{ maxWidth: 720 }}>
          <p className="text-gray-500 dark:text-gray-400 py-8">
            加载失败：{error || "未知错误"}
          </p>
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => window.location.reload()}
          >
            重新加载
          </button>
        </div>
      </div>
    );
  }

  const renderBasicTab = () => (
    <>
      <div className="admin-form-section">
        <h2 className="admin-form-section-title">
          <FaUser /> 头像
        </h2>
        <div className="flex flex-col items-center">
          <div className="p-1 mb-3 rounded-2xl bg-gradient-to-br from-white/40 to-white/10 dark:from-white/10 dark:to-white/5 backdrop-blur-md shadow-sm">
            <img
              src={profile.avatar_url || "/avatar.png"}
              alt="头像"
              className="admin-avatar-img rounded-xl object-cover ring-1 ring-white/50 dark:ring-white/20 shadow-lg"
              style={{ width: 96, height: 96 }}
            />
          </div>
          <input
            type="file"
            ref={avatarInputRef}
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleCropSelect(file, "avatar_url");
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => avatarInputRef.current?.click()}
            disabled={uploadingField !== null}
          >
            <FaUpload /> {uploadingField === "avatar_url" ? "上传中..." : "上传头像"}
          </button>
          {renderProgress("avatar_url")}
        </div>
      </div>

      <div className="admin-form-section">
        <h2 className="admin-form-section-title">
          <FaUser /> 个人信息
        </h2>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="profile-name">名称</label>
          <input
            id="profile-name"
            className="admin-form-input"
            value={profile.name}
            onChange={(e) => update("name", e.target.value)}
          />
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="profile-title">职业 / 标语</label>
          <input
            id="profile-title"
            className="admin-form-input"
            value={profile.title}
            onChange={(e) => update("title", e.target.value)}
          />
        </div>
      </div>

      <div className="admin-form-section">
        <h2 className="admin-form-section-title">
          <FaImage /> 首页视差背景
        </h2>
        <div className="admin-form-group">
          <label className="admin-form-label">背景图</label>
          <div className="admin-upload-area">
            <div
              className="admin-upload-preview"
              style={{
                width: "12rem",
                height: `${(12 / parallaxAspect).toFixed(2)}rem`,
              }}
            >
              {profile.parallax_image_url ? (
                <img src={profile.parallax_image_url} alt="背景图预览" />
              ) : (
                <span>暂无</span>
              )}
            </div>
            <input
              type="file"
              ref={parallaxInputRef}
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleCropSelect(file, "parallax_image_url");
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => parallaxInputRef.current?.click()}
              disabled={uploadingField !== null}
            >
              <FaUpload /> {uploadingField === "parallax_image_url" ? "上传中..." : "上传背景图"}
            </button>
            {renderProgress("parallax_image_url")}
          </div>
          <p className="admin-form-hint" style={{ marginTop: "0.5rem" }}>
            裁剪比例会按当前窗口宽度匹配首页视差区（桌面高度 450px，窄屏 280px），上传后自动保存并生效。
          </p>
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="parallax-title">标题（留空隐藏）</label>
          <input
            id="parallax-title"
            className="admin-form-input"
            value={profile.parallax_title}
            onChange={(e) => update("parallax_title", e.target.value)}
            placeholder="输入标题文字"
          />
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="parallax-subtitle">副标题（留空隐藏）</label>
          <input
            id="parallax-subtitle"
            className="admin-form-input"
            value={profile.parallax_subtitle}
            onChange={(e) => update("parallax_subtitle", e.target.value)}
            placeholder="输入副标题文字"
          />
        </div>
      </div>
    </>
  );

  const renderSiteTab = () => (
    <>
      <div className="admin-form-section">
        <h2 className="admin-form-section-title">
          <FaGlobe /> 站点信息
        </h2>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="site-title">站点标题</label>
          <input
            id="site-title"
            className="admin-form-input"
            value={profile.site_title}
            onChange={(e) => update("site_title", e.target.value)}
            placeholder="Reality Blog"
          />
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="site-description">站点描述</label>
          <textarea
            id="site-description"
            className="admin-form-input"
            rows={3}
            value={profile.site_description}
            onChange={(e) => update("site_description", e.target.value)}
            placeholder="显示在浏览器标签、搜索结果与分享卡片中"
          />
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="site-keywords">SEO 关键词（逗号分隔）</label>
          <input
            id="site-keywords"
            className="admin-form-input"
            value={profile.site_keywords}
            onChange={(e) => update("site_keywords", e.target.value)}
            placeholder="blog,技术,前端"
          />
        </div>
      </div>

      <div className="admin-form-section">
        <h2 className="admin-form-section-title">
          <FaImage /> 品牌图标
        </h2>
        <div className="admin-form-group">
          <label className="admin-form-label">站点 Logo（导航栏）</label>
          <div className="admin-upload-area">
            <div className="admin-upload-preview admin-upload-preview-sm">
              {profile.site_logo ? (
                <img src={profile.site_logo} alt="Logo 预览" />
              ) : (
                <span>暂无</span>
              )}
            </div>
            <input
              type="file"
              ref={logoInputRef}
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadFile(file, "site_logo", "Logo 上传成功");
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => logoInputRef.current?.click()}
              disabled={uploadingField !== null}
            >
              <FaUpload /> {uploadingField === "site_logo" ? "上传中..." : "上传 Logo"}
            </button>
            {renderProgress("site_logo")}
          </div>
          <p className="admin-form-hint">建议使用 1:1 正方形 PNG，留空回退为默认图标。</p>
        </div>

        <div className="admin-form-group">
          <label className="admin-form-label">Favicon（浏览器标签）</label>
          <div className="admin-upload-area">
            <div className="admin-upload-preview admin-upload-preview-xs">
              {profile.site_favicon ? (
                <img src={profile.site_favicon} alt="Favicon 预览" />
              ) : (
                <span>暂无</span>
              )}
            </div>
            <input
              type="file"
              ref={faviconInputRef}
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadFile(file, "site_favicon", "Favicon 上传成功");
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => faviconInputRef.current?.click()}
              disabled={uploadingField !== null}
            >
              <FaUpload /> {uploadingField === "site_favicon" ? "上传中..." : "上传 Favicon"}
            </button>
            {renderProgress("site_favicon")}
          </div>
          <p className="admin-form-hint">建议 32×32 或 48×48 的 PNG / WebP / GIF。</p>
        </div>
      </div>
    </>
  );

  const renderAppearanceTab = () => (
    <div className="admin-form-section">
      <h2 className="admin-form-section-title">
        <FaPalette /> 外观与布局
      </h2>

      <div className="admin-form-grid">
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="theme-mode">默认主题</label>
          <select
            id="theme-mode"
            className="admin-form-input"
            value={profile.theme_mode}
            onChange={(e) => update("theme_mode", e.target.value as Profile["theme_mode"])}
          >
            {THEME_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <p className="admin-form-hint">访客没有手动切换过主题时生效。</p>
        </div>

        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="articles-per-page">每页文章数</label>
          <input
            id="articles-per-page"
            type="number"
            className="admin-form-input"
            min={1}
            max={50}
            value={profile.articles_per_page}
            onChange={(e) => update("articles_per_page", Number(e.target.value) || 1)}
          />
          <p className="admin-form-hint">范围 1–50，首页与分页同步。</p>
        </div>
      </div>

      <label className="admin-toggle-row" htmlFor="show-author-card">
        <span>
          <strong>显示作者卡片</strong>
          <span className="admin-toggle-desc">首页右侧栏的头像、昵称与社交链接</span>
        </span>
        <input
          id="show-author-card"
          type="checkbox"
          className="admin-switch"
          checked={profile.show_author_card}
          onChange={(e) => update("show_author_card", e.target.checked)}
        />
      </label>

      <label className="admin-toggle-row" htmlFor="show-toc">
        <span>
          <strong>显示文章目录</strong>
          <span className="admin-toggle-desc">文章详情页的浮动目录（TOC）</span>
        </span>
        <input
          id="show-toc"
          type="checkbox"
          className="admin-switch"
          checked={profile.show_toc}
          onChange={(e) => update("show_toc", e.target.checked)}
        />
      </label>
    </div>
  );

  const renderSocialTab = () => (
    <div className="admin-form-section">
      <h2 className="admin-form-section-title">
        <FaLink /> 社交链接
      </h2>
      <p className="admin-form-hint" style={{ marginTop: 0, marginBottom: "1rem" }}>
        留空的链接不会显示在首页作者卡片上。
      </p>

      <div className="admin-form-grid">
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="github-url">GitHub</label>
          <input id="github-url" className="admin-form-input" value={profile.github_url}
            onChange={(e) => update("github_url", e.target.value)} placeholder="https://github.com/..." />
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="twitter-url">Twitter / X</label>
          <input id="twitter-url" className="admin-form-input" value={profile.twitter_url}
            onChange={(e) => update("twitter_url", e.target.value)} placeholder="https://x.com/..." />
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="zhihu-url">知乎</label>
          <input id="zhihu-url" className="admin-form-input" value={profile.zhihu_url}
            onChange={(e) => update("zhihu_url", e.target.value)} placeholder="https://www.zhihu.com/people/..." />
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="juejin-url">掘金</label>
          <input id="juejin-url" className="admin-form-input" value={profile.juejin_url}
            onChange={(e) => update("juejin_url", e.target.value)} placeholder="https://juejin.cn/user/..." />
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="bilibili-url">Bilibili</label>
          <input id="bilibili-url" className="admin-form-input" value={profile.bilibili_url}
            onChange={(e) => update("bilibili_url", e.target.value)} placeholder="https://space.bilibili.com/..." />
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="email">邮箱</label>
          <input id="email" type="email" className="admin-form-input" value={profile.email}
            onChange={(e) => update("email", e.target.value)} placeholder="your@email.com" />
        </div>
      </div>
    </div>
  );

  const renderFeaturesTab = () => (
    <div className="admin-form-section">
      <h2 className="admin-form-section-title">
        <FaToggleOn /> 功能开关
      </h2>

      <label className="admin-toggle-row" htmlFor="enable-ai-chat">
        <span>
          <strong>AI 聊天助手</strong>
          <span className="admin-toggle-desc">首页与文章页右下角的浮动 AI 对话</span>
        </span>
        <input id="enable-ai-chat" type="checkbox" className="admin-switch"
          checked={profile.enable_ai_chat}
          onChange={(e) => update("enable_ai_chat", e.target.checked)} />
      </label>

      <label className="admin-toggle-row" htmlFor="enable-github-projects">
        <span>
          <strong>GitHub 开源项目</strong>
          <span className="admin-toggle-desc">首页底部「开源项目」展示区域</span>
        </span>
        <input id="enable-github-projects" type="checkbox" className="admin-switch"
          checked={profile.enable_github_projects}
          onChange={(e) => update("enable_github_projects", e.target.checked)} />
      </label>

      <label className="admin-toggle-row" htmlFor="enable-article-likes">
        <span>
          <strong>文章点赞</strong>
          <span className="admin-toggle-desc">文章详情页底部的点赞按钮</span>
        </span>
        <input id="enable-article-likes" type="checkbox" className="admin-switch"
          checked={profile.enable_article_likes}
          onChange={(e) => update("enable_article_likes", e.target.checked)} />
      </label>

      <label className="admin-toggle-row" htmlFor="enable-ai-summary">
        <span>
          <strong>AI 文章摘要</strong>
          <span className="admin-toggle-desc">首页文章卡片上的「AI 摘要」按钮</span>
        </span>
        <input id="enable-ai-summary" type="checkbox" className="admin-switch"
          checked={profile.enable_ai_summary}
          onChange={(e) => update("enable_ai_summary", e.target.checked)} />
      </label>

      <div className="admin-inline-note">
        <FaCircleInfo aria-hidden />
        <span>关闭功能不会删除已有数据，重新打开即可恢复。</span>
      </div>
    </div>
  );

  const renderSeoTab = () => (
    <>
      <div className="admin-form-section">
        <h2 className="admin-form-section-title">
          <FaMagnifyingGlass /> 分享与搜索引擎
        </h2>

        <div className="admin-form-group">
          <label className="admin-form-label">Open Graph 分享图</label>
          <div className="admin-upload-area">
            <div className="admin-upload-preview admin-upload-preview-og">
              {profile.og_image ? (
                <img src={profile.og_image} alt="Open Graph 预览" />
              ) : (
                <span>暂无</span>
              )}
            </div>
            <input
              type="file"
              ref={ogImageInputRef}
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleCropSelect(file, "og_image");
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => ogImageInputRef.current?.click()}
              disabled={uploadingField !== null}
            >
              <FaUpload /> {uploadingField === "og_image" ? "上传中..." : "上传分享图"}
            </button>
            {renderProgress("og_image")}
          </div>
          <p className="admin-form-hint">建议尺寸 1200×630，用于微信、X、Telegram 等分享卡片。</p>
        </div>

        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor="twitter-handle">Twitter Handle</label>
          <input
            id="twitter-handle"
            className="admin-form-input"
            value={profile.twitter_handle}
            onChange={(e) => update("twitter_handle", e.target.value)}
            placeholder="@your_handle"
          />
        </div>
      </div>

      <div className="admin-form-section">
        <h2 className="admin-form-section-title">
          <FaGlobe /> 访问统计
        </h2>
        <div className="admin-form-grid">
          <div className="admin-form-group">
            <label className="admin-form-label" htmlFor="ga-id">Google Analytics ID</label>
            <input
              id="ga-id"
              className="admin-form-input"
              value={profile.google_analytics_id}
              onChange={(e) => update("google_analytics_id", e.target.value)}
              placeholder="G-XXXXXXXXXX"
            />
          </div>
          <div className="admin-form-group">
            <label className="admin-form-label" htmlFor="baidu-id">百度统计 ID</label>
            <input
              id="baidu-id"
              className="admin-form-input"
              value={profile.baidu_analytics_id}
              onChange={(e) => update("baidu_analytics_id", e.target.value)}
              placeholder="32 位统计代码"
            />
          </div>
        </div>
        <p className="admin-form-hint">留空则不加载任何统计脚本。</p>
      </div>
    </>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case "basic":
        return renderBasicTab();
      case "site":
        return renderSiteTab();
      case "appearance":
        return renderAppearanceTab();
      case "social":
        return renderSocialTab();
      case "features":
        return renderFeaturesTab();
      case "seo":
        return renderSeoTab();
    }
  };

  return (
    <div>
      <h1 className="admin-page-title">
        <FaGear /> 设置
      </h1>

      <div className="admin-tabs" role="tablist" aria-label="设置分类">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`settings-tab-${tab.key}`}
              aria-selected={selected}
              aria-controls={`settings-panel-${tab.key}`}
              className={`admin-tab ${selected ? "active" : ""}`}
              onClick={() => handleTabChange(tab.key)}
            >
              <Icon />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div
        className="admin-card admin-settings-card"
        role="tabpanel"
        id={`settings-panel-${activeTab}`}
        aria-labelledby={`settings-tab-${activeTab}`}
      >
        {renderTabContent()}

        {error && (
          <div className="admin-message admin-message-error mb-4" role="alert">
            {error}
          </div>
        )}
        {message && !error && (
          <div className="admin-message admin-message-success mb-4" role="status">
            {message}
          </div>
        )}

        <div className="admin-settings-actions">
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={handleSave}
            disabled={saving || uploadingField !== null}
          >
            <FaCheck /> {saving ? "保存中..." : "保存设置"}
          </button>
          <span className="admin-form-hint" style={{ margin: 0 }}>
            保存后立即生效，无需重启服务。
          </span>
        </div>
      </div>

      {cropDataUrl && cropField && (
        <ImageCropper
          image={cropDataUrl}
          aspect={
            cropField === "avatar_url"
              ? 1
              : cropField === "og_image"
                ? 1200 / 630
                : parallaxAspect
          }
          onCrop={handleCropConfirm}
          onCancel={handleCropCancel}
        />
      )}
    </div>
  );
}

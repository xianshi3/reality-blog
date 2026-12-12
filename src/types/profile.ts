/**
 * 站点资料 / 设置的统一类型与默认值。
 *
 * 数据库 profile 表只有一行（id = 1）。新增设置字段时，
 * 这里、schema.sql 与 /api/profile 的白名单需要同步更新。
 */

export interface Profile {
  id?: number;
  // 基本信息
  name: string;
  title: string;
  avatar_url: string;
  github_url: string;
  twitter_url: string;
  parallax_image_url: string;
  parallax_title: string;
  parallax_subtitle: string;
  // 站点设置
  site_title: string;
  site_description: string;
  site_keywords: string;
  site_logo: string;
  site_favicon: string;
  // 外观设置
  theme_mode: "light" | "dark" | "system";
  articles_per_page: number;
  show_author_card: boolean;
  show_toc: boolean;
  // 社交链接
  zhihu_url: string;
  juejin_url: string;
  bilibili_url: string;
  email: string;
  // 功能开关
  enable_ai_chat: boolean;
  enable_github_projects: boolean;
  enable_article_likes: boolean;
  enable_ai_summary: boolean;
  // SEO / 统计
  og_image: string;
  twitter_handle: string;
  google_analytics_id: string;
  baidu_analytics_id: string;
}

export const DEFAULT_PROFILE: Profile = {
  id: 1,
  name: "Reality",
  title: "Full Stack Developer",
  avatar_url: "/avatar.png",
  github_url: "https://github.com/xianshi3",
  twitter_url: "https://x.com/xianshi_3",
  parallax_image_url: "/parallax-bg.png",
  parallax_title: "Reality Blog",
  parallax_subtitle: "探索技术与世界的边界",
  site_title: "Reality Blog",
  site_description: "Reality 的个人技术博客：探索技术与世界的边界",
  site_keywords: "blog,技术博客,Reality,Next.js,前端,后端,全栈",
  site_logo: "/icon.svg",
  site_favicon: "/icon.svg",
  theme_mode: "system",
  articles_per_page: 6,
  show_author_card: true,
  show_toc: true,
  zhihu_url: "",
  juejin_url: "",
  bilibili_url: "",
  email: "",
  enable_ai_chat: true,
  enable_github_projects: true,
  enable_article_likes: true,
  enable_ai_summary: true,
  og_image: "/opengraph-image.png",
  twitter_handle: "@xianshi_3",
  google_analytics_id: "",
  baidu_analytics_id: "",
};

/** 可在后台修改的字段白名单（id / updated_at 不在此列） */
export const PROFILE_WRITABLE_FIELDS = [
  "name",
  "title",
  "avatar_url",
  "github_url",
  "twitter_url",
  "parallax_image_url",
  "parallax_title",
  "parallax_subtitle",
  "site_title",
  "site_description",
  "site_keywords",
  "site_logo",
  "site_favicon",
  "theme_mode",
  "articles_per_page",
  "show_author_card",
  "show_toc",
  "zhihu_url",
  "juejin_url",
  "bilibili_url",
  "email",
  "enable_ai_chat",
  "enable_github_projects",
  "enable_article_likes",
  "enable_ai_summary",
  "og_image",
  "twitter_handle",
  "google_analytics_id",
  "baidu_analytics_id",
] as const satisfies readonly (keyof Profile)[];

/** 数据库可能缺少新列或值为 null，这里逐字段回退到默认值 */
export function mergeProfile(data?: Partial<Profile> | null): Profile {
  const merged = { ...DEFAULT_PROFILE, ...(data ?? {}) } as Profile;
  for (const key of Object.keys(DEFAULT_PROFILE) as (keyof Profile)[]) {
    if (merged[key] === null || merged[key] === undefined) {
      // 默认值类型与字段类型一致，这里只是按字段回退
      (merged as unknown as Record<string, unknown>)[key] = DEFAULT_PROFILE[key];
    }
  }
  return merged;
}

/** 首页每页文章数：限制在合理区间，避免异常配置拖垮查询 */
export function normalizePageSize(value: unknown): number {
  const size = Number(value);
  if (!Number.isFinite(size)) return DEFAULT_PROFILE.articles_per_page;
  return Math.min(50, Math.max(1, Math.floor(size)));
}

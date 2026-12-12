-- ============================================================
-- 后台设置扩展字段
-- 可在 Supabase Dashboard → SQL Editor 直接执行；可重复执行。
-- 对应后台「设置」页面：
--   基本信息 / 站点设置 / 外观设置 / 社交链接 / 功能开关 / SEO 与统计
-- ============================================================

ALTER TABLE public.profile
  -- 站点设置
  ADD COLUMN IF NOT EXISTS site_title text NOT NULL DEFAULT 'Reality Blog',
  ADD COLUMN IF NOT EXISTS site_description text NOT NULL DEFAULT 'Reality 的个人技术博客：探索技术与世界的边界',
  ADD COLUMN IF NOT EXISTS site_keywords text NOT NULL DEFAULT 'blog,技术博客,Reality,Next.js,前端,后端,全栈',
  ADD COLUMN IF NOT EXISTS site_logo text NOT NULL DEFAULT '/icon.svg',
  ADD COLUMN IF NOT EXISTS site_favicon text NOT NULL DEFAULT '/icon.svg',
  -- 外观设置
  ADD COLUMN IF NOT EXISTS theme_mode text NOT NULL DEFAULT 'system',
  ADD COLUMN IF NOT EXISTS articles_per_page integer NOT NULL DEFAULT 6,
  ADD COLUMN IF NOT EXISTS show_author_card boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_toc boolean NOT NULL DEFAULT true,
  -- 社交链接
  ADD COLUMN IF NOT EXISTS zhihu_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS juejin_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS bilibili_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '',
  -- 功能开关
  ADD COLUMN IF NOT EXISTS enable_ai_chat boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS enable_github_projects boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS enable_article_likes boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS enable_ai_summary boolean NOT NULL DEFAULT true,
  -- SEO / 统计
  ADD COLUMN IF NOT EXISTS og_image text NOT NULL DEFAULT '/opengraph-image.png',
  ADD COLUMN IF NOT EXISTS twitter_handle text NOT NULL DEFAULT '@xianshi_3',
  ADD COLUMN IF NOT EXISTS google_analytics_id text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS baidu_analytics_id text NOT NULL DEFAULT '';

-- 修正历史空值（若旧列曾以 nullable 方式添加）
UPDATE public.profile SET
  site_title = COALESCE(NULLIF(site_title, ''), 'Reality Blog'),
  site_description = COALESCE(NULLIF(site_description, ''), 'Reality 的个人技术博客：探索技术与世界的边界'),
  articles_per_page = LEAST(50, GREATEST(1, COALESCE(articles_per_page, 6))),
  theme_mode = CASE WHEN theme_mode IN ('light', 'dark', 'system') THEN theme_mode ELSE 'system' END
WHERE id = 1;

-- 让 PostgREST 立即刷新 schema 缓存（否则新列可能短暂返回 404）
NOTIFY pgrst, 'reload schema';

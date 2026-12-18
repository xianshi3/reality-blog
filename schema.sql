-- ============================================================
-- Reality Blog - 数据库完整建表脚本
-- 在 Supabase SQL Editor 中执行即可
-- ============================================================

-- ==================== 文章表 ====================
CREATE TABLE IF NOT EXISTS public.articles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL,
  date timestamp without time zone DEFAULT now(),
  category text,
  summary text,
  content text,
  tags text DEFAULT '{}',
  image_url text,
  likes integer DEFAULT 0,
  ai_summary text,
  CONSTRAINT articles_pkey PRIMARY KEY (id)
);

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;

-- 前台匿名可读（先删除再创建，保证 schema.sql 可重复执行）
DROP POLICY IF EXISTS "articles_select_public" ON public.articles;
CREATE POLICY "articles_select_public" ON public.articles
  FOR SELECT USING (true);

-- 写操作（增删改）不开放给匿名/认证用户：
-- 所有写入统一经由服务端 API（/api/article），由 requireUser 校验会话后
-- 使用 service role key 落库（绕过 RLS）。因此这里不再创建任何写策略，
-- 任何注册用户都无法通过 anon key 直接修改文章。

-- ==================== 个人信息表 ====================
CREATE TABLE IF NOT EXISTS public.profile (
  id integer NOT NULL DEFAULT 1 CHECK (id = 1),
  name text NOT NULL DEFAULT 'Reality',
  title text NOT NULL DEFAULT 'Full Stack Developer',
  avatar_url text NOT NULL DEFAULT '/avatar.png',
  github_url text NOT NULL DEFAULT 'https://github.com/xianshi3',
  twitter_url text NOT NULL DEFAULT 'https://x.com/xianshi_3',
  parallax_image_url text NOT NULL DEFAULT '/parallax-bg.png',
  parallax_title text NOT NULL DEFAULT 'Reality Blog',
  parallax_subtitle text NOT NULL DEFAULT '探索技术与世界的边界',
  -- 站点设置
  site_title text NOT NULL DEFAULT 'Reality Blog',
  site_description text NOT NULL DEFAULT 'Reality 的个人技术博客：探索技术与世界的边界',
  site_keywords text NOT NULL DEFAULT 'blog,技术博客,Reality,Next.js,前端,后端,全栈',
  site_logo text NOT NULL DEFAULT '/icon.svg',
  site_favicon text NOT NULL DEFAULT '/icon.svg',
  -- 外观设置
  theme_mode text NOT NULL DEFAULT 'system',
  articles_per_page integer NOT NULL DEFAULT 6,
  show_author_card boolean NOT NULL DEFAULT true,
  show_toc boolean NOT NULL DEFAULT true,
  -- 社交链接
  zhihu_url text NOT NULL DEFAULT '',
  juejin_url text NOT NULL DEFAULT '',
  bilibili_url text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  -- 功能开关
  enable_ai_chat boolean NOT NULL DEFAULT true,
  enable_github_projects boolean NOT NULL DEFAULT true,
  enable_article_likes boolean NOT NULL DEFAULT true,
  enable_ai_summary boolean NOT NULL DEFAULT true,
  -- SEO / 统计
  og_image text NOT NULL DEFAULT '/opengraph-image.png',
  twitter_handle text NOT NULL DEFAULT '@xianshi_3',
  google_analytics_id text NOT NULL DEFAULT '',
  baidu_analytics_id text NOT NULL DEFAULT '',
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT profile_pkey PRIMARY KEY (id)
);

ALTER TABLE public.profile ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profile_select_public" ON public.profile;
CREATE POLICY "profile_select_public" ON public.profile
  FOR SELECT USING (true);

-- 写操作（upsert）同样经由服务端 API（/api/profile）使用 service role 落库，
-- 不开放任何写策略，防止任意注册用户越权修改个人信息。

-- 插入默认个人信息
INSERT INTO public.profile (id, name, title, avatar_url, github_url, twitter_url, parallax_image_url, parallax_title, parallax_subtitle)
VALUES (1, 'Reality', 'Full Stack Developer', '/avatar.png', 'https://github.com/xianshi3', 'https://x.com/xianshi_3', '/parallax-bg.png', 'Reality Blog', '探索技术与世界的边界')
ON CONFLICT (id) DO NOTHING;

-- ==================== 点赞原子自增函数 ====================
-- SECURITY DEFINER 绕过 RLS，允许匿名访客点赞，且 UPDATE 原子执行无竞态
-- 后台写接口已改为服务端鉴权，此函数仅允许自增 likes 字段，无越权风险
CREATE OR REPLACE FUNCTION public.increment_likes(article_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_likes integer;
BEGIN
  UPDATE public.articles
  SET likes = COALESCE(likes, 0) + 1
  WHERE id = article_id
  RETURNING likes INTO new_likes;

  IF new_likes IS NULL THEN
    RAISE EXCEPTION 'article not found';
  END IF;

  RETURN new_likes;
END;
$$;

-- ==================== 限流表（AI 聊天跨实例限流） ====================
-- 进程内限流在 Serverless 多实例下失效，这里用数据库做跨实例共享的计数
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text NOT NULL,
  hits integer NOT NULL DEFAULT 0,
  window_start bigint NOT NULL,
  CONSTRAINT rate_limits_pkey PRIMARY KEY (key)
);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
-- 不开放任何策略：仅服务端 service role 通过下方 RPC 访问

-- 按窗口清理过期计数，避免长期运行 / 伪造 IP 导致表无限增长
CREATE INDEX IF NOT EXISTS rate_limits_window_start_idx
  ON public.rate_limits (window_start);

-- 原子校验并计数：窗口过期则重置为 1，否则 +1；返回是否在限额内
CREATE OR REPLACE FUNCTION public.rate_limit_check(p_key text, p_window_ms bigint, p_max integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  v_hits integer;
BEGIN
  -- 顺手清理 24 小时前的过期记录（有索引，代价很低）
  DELETE FROM public.rate_limits WHERE window_start < v_now - 86400000;

  UPDATE public.rate_limits
  SET hits = CASE WHEN window_start + p_window_ms <= v_now THEN 1 ELSE hits + 1 END,
      window_start = CASE WHEN window_start + p_window_ms <= v_now THEN v_now ELSE window_start END
  WHERE key = p_key
  RETURNING hits INTO v_hits;

  IF NOT FOUND THEN
    INSERT INTO public.rate_limits (key, hits, window_start)
    VALUES (p_key, 1, v_now)
    ON CONFLICT (key) DO NOTHING;
    RETURN true;
  END IF;

  RETURN v_hits <= p_max;
END;
$$;

-- 仅允许 service role 调用，避免匿名用户直接操纵计数
REVOKE ALL ON FUNCTION public.rate_limit_check(text, bigint, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rate_limit_check(text, bigint, integer) TO service_role;

-- ==================== 存储桶 ====================
-- 在 Supabase Dashboard → Storage 手动创建 article-images 桶
-- 或者执行下方 SQL（需要 service_role key，建议在 Dashboard 操作）
-- INSERT INTO storage.buckets (id, name, public) VALUES ('article-images', 'article-images', true);

-- 上传已改为走服务端鉴权接口（service role），桶无需再对匿名用户开放上传。
-- 建议在 Dashboard → Storage → Policies 中撤销 article-images 的匿名 INSERT 策略，
-- 仅保留匿名 SELECT（公开读取）即可。

-- ==================== 已有数据库升级脚本 ====================
-- 如果 profile 表已存在但缺少视差字段，执行下方 SQL：
-- ALTER TABLE public.profile
--   ADD COLUMN IF NOT EXISTS parallax_image_url text NOT NULL DEFAULT '/parallax-bg.png',
--   ADD COLUMN IF NOT EXISTS parallax_title text NOT NULL DEFAULT 'Reality Blog',
--   ADD COLUMN IF NOT EXISTS parallax_subtitle text NOT NULL DEFAULT '探索技术与世界的边界';

-- 如果已按旧版 schema.sql 部署（存在认证用户写策略），执行下方 SQL 撤销，
-- 使 anon key 变为只读，写操作全部改走服务端 service role：
DROP POLICY IF EXISTS "articles_insert_auth" ON public.articles;
DROP POLICY IF EXISTS "articles_update_auth" ON public.articles;
DROP POLICY IF EXISTS "articles_delete_auth" ON public.articles;
DROP POLICY IF EXISTS "profile_insert_auth" ON public.profile;
DROP POLICY IF EXISTS "profile_update_auth" ON public.profile;

-- 如果 articles 表已存在但缺少 AI 摘要字段，执行下方 SQL：
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS ai_summary text;

-- ==================== 后台设置扩展字段（已有数据库升级） ====================
-- 与 supabase/migrations/20261212000000_profile_settings.sql 保持一致。
-- 全部使用 IF NOT EXISTS + DEFAULT，可重复执行，已有数据自动填充默认值。
ALTER TABLE public.profile
  ADD COLUMN IF NOT EXISTS site_title text NOT NULL DEFAULT 'Reality Blog',
  ADD COLUMN IF NOT EXISTS site_description text NOT NULL DEFAULT 'Reality 的个人技术博客：探索技术与世界的边界',
  ADD COLUMN IF NOT EXISTS site_keywords text NOT NULL DEFAULT 'blog,技术博客,Reality,Next.js,前端,后端,全栈',
  ADD COLUMN IF NOT EXISTS site_logo text NOT NULL DEFAULT '/icon.svg',
  ADD COLUMN IF NOT EXISTS site_favicon text NOT NULL DEFAULT '/icon.svg',
  ADD COLUMN IF NOT EXISTS theme_mode text NOT NULL DEFAULT 'system',
  ADD COLUMN IF NOT EXISTS articles_per_page integer NOT NULL DEFAULT 6,
  ADD COLUMN IF NOT EXISTS show_author_card boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_toc boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS zhihu_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS juejin_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS bilibili_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS enable_ai_chat boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS enable_github_projects boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS enable_article_likes boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS enable_ai_summary boolean NOT NULL DEFAULT true,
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

-- ==================== RAG 知识库（AI 聊天基于博客内容回答） ====================
-- 与 supabase/migrations/20261218000200_rag_index.sql 保持一致，可重复执行
SET search_path = public, extensions;

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.article_chunks (
  id bigserial PRIMARY KEY,
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  chunk_index integer NOT NULL,
  title text NOT NULL DEFAULT '',
  content text NOT NULL,
  embedding vector,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT article_chunks_article_chunk_key UNIQUE (article_id, chunk_index)
);

ALTER TABLE public.article_chunks ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS article_chunks_article_id_idx
  ON public.article_chunks (article_id);

CREATE OR REPLACE FUNCTION public.search_article_chunks(
  p_query text,
  p_keywords text[],
  p_match_count integer DEFAULT 4
)
RETURNS TABLE (
  article_id uuid,
  title text,
  chunk_index integer,
  content text,
  score real
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  WITH kw AS (
    SELECT DISTINCT lower(trim(k)) AS keyword
    FROM unnest(COALESCE(p_keywords, ARRAY[]::text[])) AS k
    WHERE length(trim(k)) >= 2
  )
  SELECT
    c.article_id,
    a.title,
    c.chunk_index,
    c.content,
    GREATEST(
      word_similarity(p_query, c.content),
      word_similarity(p_query, a.title),
      COALESCE((SELECT MAX(word_similarity(kw.keyword, c.content)) FROM kw), 0),
      COALESCE((SELECT MAX(word_similarity(kw.keyword, a.title)) FROM kw), 0),
      CASE
        WHEN a.title ILIKE '%' || p_query || '%' OR c.content ILIKE '%' || p_query || '%'
        THEN 1.0
        ELSE 0
      END,
      CASE
        WHEN EXISTS (
          SELECT 1 FROM kw
          WHERE c.content ILIKE '%' || kw.keyword || '%'
             OR a.title ILIKE '%' || kw.keyword || '%'
        )
        THEN 0.5
        ELSE 0
      END
    )::real AS score
  FROM public.article_chunks c
  JOIN public.articles a ON a.id = c.article_id
  WHERE p_query IS NOT NULL AND length(trim(p_query)) > 0
  ORDER BY score DESC, c.updated_at DESC
  LIMIT GREATEST(1, LEAST(COALESCE(p_match_count, 4), 20));
$$;

CREATE OR REPLACE FUNCTION public.match_article_chunks(
  p_query_embedding vector,
  p_match_count integer DEFAULT 4
)
RETURNS TABLE (
  article_id uuid,
  title text,
  chunk_index integer,
  content text,
  score real
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    c.article_id,
    a.title,
    c.chunk_index,
    c.content,
    (1 - (c.embedding <=> p_query_embedding))::real AS score
  FROM public.article_chunks c
  JOIN public.articles a ON a.id = c.article_id
  WHERE c.embedding IS NOT NULL
  ORDER BY c.embedding <=> p_query_embedding
  LIMIT GREATEST(1, LEAST(COALESCE(p_match_count, 4), 20));
$$;

REVOKE ALL ON TABLE public.article_chunks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.article_chunks TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.article_chunks_id_seq TO service_role;

REVOKE ALL ON FUNCTION public.search_article_chunks(text, text[], integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_article_chunks(text, text[], integer) TO service_role;

REVOKE ALL ON FUNCTION public.match_article_chunks(vector, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.match_article_chunks(vector, integer) TO service_role;

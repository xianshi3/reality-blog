-- RAG 知识库：文章分块、pg_trgm 关键词/三元组检索、pgvector 向量检索
-- 与 schema.sql 保持一致，可重复执行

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
-- 不开放任何策略：仅服务端 service role 访问（避免 article_chunks 被匿名遍历）

CREATE INDEX IF NOT EXISTS article_chunks_article_id_idx
  ON public.article_chunks (article_id);

-- 关键词 / 三元组混合检索（中文无需分词扩展即可工作）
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

-- 向量检索（需要 article_chunks.embedding 已写入；embedding 维度需保持一致）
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

-- 限流表、跨实例限流函数与过期记录清理
-- 与 schema.sql 保持一致，可重复执行；同时兼容尚未创建 rate_limits 表的旧部署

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

REVOKE ALL ON FUNCTION public.rate_limit_check(text, bigint, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rate_limit_check(text, bigint, integer) TO service_role;

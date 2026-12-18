-- AI 摘要缓存字段（与 schema.sql 保持一致，可重复执行）
-- 已有部署如果从未执行过该升级语句，摘要结果会无法写回缓存（每次点击都会重新调用模型）
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS ai_summary text;

-- 让 PostgREST 重新加载 schema 缓存，使新字段立即可用
NOTIFY pgrst, 'reload schema';

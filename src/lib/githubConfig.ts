import { createServerSupabaseAdmin } from "@/lib/supabaseServer";
import { normalizeGithubRepoList } from "@/lib/githubRepos";

/**
 * 首页开源项目展示配置：
 * 不新增数据库字段，直接存成 Supabase Storage 中的 JSON 文件（article-images 桶根目录）。
 * - 后台保存后立即刷新本进程缓存并失效首页路由缓存
 * - 未配置时返回 null，由调用方回退到 config/github.ts 的 FEATURED_REPOS
 */
export const FEATURED_REPOS_BUCKET = "article-images";
export const FEATURED_REPOS_PATH = "github-featured-repos.json";
export const FEATURED_REPOS_TAG = "github-featured-repos";

const CACHE_TTL_MS = 30_000;
const MISSING_CACHE_TTL_MS = 15_000;

let cache: { expiresAt: number; value: string[] | null } | null = null;

function parseConfigText(text: string): string[] | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return normalizeGithubRepoList(parsed);
    }
    if (parsed && typeof parsed === "object") {
      const { repos } = parsed as { repos?: unknown };
      if (Array.isArray(repos)) {
        return normalizeGithubRepoList(repos);
      }
    }
  } catch {
    // 配置损坏时按未配置处理，回退默认列表
  }
  return null;
}

/**
 * 读取后台配置的展示仓库列表。
 * 返回 null 表示从未配置 / 文件不存在 / 配置无效；返回 [] 表示明确配置为不展示任何项目。
 */
export async function getConfiguredFeaturedRepos(options?: {
  fresh?: boolean;
}): Promise<string[] | null> {
  const now = Date.now();
  if (!options?.fresh && cache && cache.expiresAt > now) {
    return cache.value;
  }

  try {
    const supabase = createServerSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(FEATURED_REPOS_BUCKET)
      .download(FEATURED_REPOS_PATH);

    if (error || !data) {
      cache = { expiresAt: now + MISSING_CACHE_TTL_MS, value: null };
      return null;
    }

    const text = await data.text();
    const parsed = parseConfigText(text);
    if (parsed === null) {
      cache = { expiresAt: now + MISSING_CACHE_TTL_MS, value: null };
      return null;
    }

    cache = { expiresAt: now + CACHE_TTL_MS, value: parsed };
    return parsed;
  } catch {
    cache = { expiresAt: now + MISSING_CACHE_TTL_MS, value: null };
    return null;
  }
}

/** 保存后台配置的展示仓库列表并刷新缓存 */
export async function saveConfiguredFeaturedRepos(
  repos: unknown
): Promise<string[]> {
  const normalized = normalizeGithubRepoList(repos);
  const supabase = createServerSupabaseAdmin();
  const payload = JSON.stringify(
    {
      repos: normalized,
      updatedAt: new Date().toISOString(),
    },
    null,
    2
  );

  const { error } = await supabase.storage
    .from(FEATURED_REPOS_BUCKET)
    .upload(
      FEATURED_REPOS_PATH,
      new Blob([payload], { type: "application/json" }),
      {
        upsert: true,
        contentType: "application/json",
        cacheControl: "0",
      }
    );

  if (error) throw error;

  cache = { expiresAt: Date.now() + CACHE_TTL_MS, value: normalized };
  return normalized;
}

/** 清除本进程缓存（测试或手动刷新时使用） */
export function clearFeaturedReposCache() {
  cache = null;
}

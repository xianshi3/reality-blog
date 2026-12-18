import { GITHUB_USERNAME } from "@/config/github";

/** 首页最多可选择展示的开源项目数量 */
export const MAX_FEATURED_REPOS = 12;

const REPO_NAME_PATTERN = /^(?:[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+$/;

/**
 * 归一化单个仓库输入：
 * - 支持 `repo`（自动补全为当前 GitHub 用户）或 `owner/repo`
 * - 支持粘贴完整 GitHub 链接、末尾带 `/` 或 `.git`
 * - 不合法返回 null
 */
export function normalizeGithubRepoName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let value = input.trim();
  if (!value) return null;

  value = value
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/^github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "");

  if (!REPO_NAME_PATTERN.test(value)) return null;

  return value.includes("/") ? value : `${GITHUB_USERNAME}/${value}`;
}

/**
 * 归一化仓库列表：过滤非法项、按小写去重、保持原有顺序并限制最大数量。
 * 兼容字符串（换行/逗号分隔）与数组两种输入。
 */
export function normalizeGithubRepoList(input: unknown): string[] {
  const rawList = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? input.split(/[\n,]+/)
      : [];

  const result: string[] = [];
  const seen = new Set<string>();

  for (const raw of rawList) {
    const normalized = normalizeGithubRepoName(raw);
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
    if (result.length >= MAX_FEATURED_REPOS) break;
  }

  return result;
}

import { GITHUB_USERNAME, BLOG_REPO, CHANGELOG_COMMIT_LIMIT, FEATURED_REPOS } from "@/config/github";

export interface GitHubRepo {
  name: string;
  full_name?: string;
  description: string | null;
  html_url: string;
  homepage?: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count?: number;
  topics?: string[];
  license?: {
    spdx_id?: string | null;
    name?: string | null;
  } | null;
  updated_at?: string;
  archived?: boolean;
}

/** 博客更新日志用的精简提交信息 */
export interface GitHubCommit {
  sha: string;
  shortSha: string;
  /** 提交信息首行 */
  message: string;
  htmlUrl: string;
  /** ISO 8601 时间字符串 */
  date: string;
}

/** GitHub commits 接口的原始响应结构（只声明用到的字段） */
interface CommitItem {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: { date: string } | null;
  };
}

const GITHUB_API = "https://api.github.com";
// 首页的更新日志/项目卡片属于锦上添花，GitHub 慢时应在 3 秒内放弃，
// 而不是让页面流式响应挂到 10 秒。
const FETCH_TIMEOUT_MS = 3_000;

/**
 * 统一的 GitHub API 请求：带认证、超时与 ISR 缓存。
 * 任何失败都降级为 null，不向页面抛出错误。
 */
async function githubFetch<T>(path: string, revalidate: number): Promise<T | null> {
  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "reality-blog",
    };

    const token = process.env.GITHUB_TOKEN;
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${GITHUB_API}${path}`, {
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate },
    });

    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchRepo(fullName: string): Promise<GitHubRepo | null> {
  return githubFetch<GitHubRepo>(`/repos/${fullName}`, 3600);
}

async function fetchOwnerRepos(owner: string): Promise<GitHubRepo[] | null> {
  return githubFetch<GitHubRepo[]>(
    `/users/${encodeURIComponent(owner)}/repos?per_page=100&sort=updated`,
    3600
  );
}

/**
 * 拉取首页展示的精选仓库：
 * - 先按 owner 聚合，每个 owner 只发一次列表请求（大幅减少 GitHub API 调用与总耗时）
 * - 列表接口不可用或目标仓库不在列表中时，再回退到单仓库请求
 * - 按 FEATURED_REPOS 的配置顺序返回，失败的仓库自动跳过
 */
export async function getFeaturedRepos(): Promise<GitHubRepo[]> {
  const wanted = FEATURED_REPOS.map((name) => ({
    name,
    fullName: name.includes("/") ? name : `${GITHUB_USERNAME}/${name}`,
  }));

  const owners = Array.from(
    new Set(wanted.map((item) => item.fullName.split("/")[0].toLowerCase()))
  );

  const repoMap = new Map<string, GitHubRepo>();
  const lists = await Promise.all(
    owners.map(async (owner) => ({ owner, list: await fetchOwnerRepos(owner) }))
  );

  for (const { list } of lists) {
    if (!Array.isArray(list)) continue;
    for (const repo of list) {
      const key = (repo.full_name || `${GITHUB_USERNAME}/${repo.name}`).toLowerCase();
      repoMap.set(key, repo);
    }
  }

  const missing = wanted.filter((item) => !repoMap.has(item.fullName.toLowerCase()));
  if (missing.length > 0) {
    const fallback = await Promise.all(missing.map((item) => fetchRepo(item.fullName)));
    for (const repo of fallback) {
      if (repo) {
        const key = (repo.full_name || repo.name).toLowerCase();
        repoMap.set(key, repo);
      }
    }
  }

  return wanted
    .map((item) => repoMap.get(item.fullName.toLowerCase()))
    .filter((repo): repo is GitHubRepo => Boolean(repo));
}

/**
 * 拉取博客仓库最近的提交记录，用于首页「更新日志」卡片。
 * 30 分钟缓存一次；接口不可用时返回空数组，卡片自动隐藏。
 */
export async function getBlogCommits(
  limit: number = CHANGELOG_COMMIT_LIMIT
): Promise<GitHubCommit[]> {
  const perPage = Math.min(Math.max(limit, 1), 100);

  const items = await githubFetch<CommitItem[]>(
    `/repos/${GITHUB_USERNAME}/${BLOG_REPO}/commits?per_page=${perPage}`,
    1800
  );

  if (!Array.isArray(items)) return [];

  return items.map((item) => ({
    sha: item.sha,
    shortSha: item.sha.slice(0, 7),
    message: item.commit.message.split("\n")[0].trim(),
    htmlUrl: item.html_url,
    date: item.commit.author?.date ?? "",
  }));
}

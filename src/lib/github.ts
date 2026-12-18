import { GITHUB_USERNAME, BLOG_REPO, CHANGELOG_COMMIT_LIMIT, FEATURED_REPOS } from "@/config/github";
import { CHANGELOG_COMMIT_FALLBACKS, GITHUB_REPO_FALLBACKS } from "@/config/githubFallback";
import { getConfiguredFeaturedRepos } from "@/lib/githubConfig";
import { normalizeGithubRepoList } from "@/lib/githubRepos";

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

/** 用户账号或个人组织：先尝试 /users，再回退 /orgs（Virtual-Path 等组织仓库） */
async function fetchOwnerOrOrgRepos(owner: string): Promise<GitHubRepo[] | null> {
  const userRepos = await fetchOwnerRepos(owner);
  if (Array.isArray(userRepos) && userRepos.length > 0) return userRepos;
  const orgRepos = await githubFetch<GitHubRepo[]>(
    `/orgs/${encodeURIComponent(owner)}/repos?per_page=100&sort=updated`,
    3600
  );
  if (Array.isArray(orgRepos) && orgRepos.length > 0) return orgRepos;
  return null;
}

/**
 * 列出后台可选的 GitHub 仓库（个人仓库 + 相关组织仓库 + 静态快照兜底）。
 * 供后台「开源项目」选择器使用；GitHub API 不可用时仍能展示内置仓库数据。
 */
export async function listAvailableRepos(extraRepos: string[] = []): Promise<{
  repos: GitHubRepo[];
  apiAvailable: boolean;
}> {
  const owners = new Set<string>([GITHUB_USERNAME.toLowerCase()]);
  for (const name of [...FEATURED_REPOS, ...extraRepos]) {
    if (name.includes("/")) {
      const owner = name.split("/")[0];
      if (owner) owners.add(owner.toLowerCase());
    }
  }
  for (const repo of GITHUB_REPO_FALLBACKS) {
    const fullName = repo.full_name || `${GITHUB_USERNAME}/${repo.name}`;
    const owner = fullName.split("/")[0];
    if (owner) owners.add(owner.toLowerCase());
  }

  const lists = await Promise.all(
    Array.from(owners).map(async (owner) => ({
      owner,
      list: await fetchOwnerOrOrgRepos(owner),
    }))
  );

  let apiAvailable = false;
  const repoMap = new Map<string, GitHubRepo>();

  for (const repo of GITHUB_REPO_FALLBACKS) {
    const key = (repo.full_name || `${GITHUB_USERNAME}/${repo.name}`).toLowerCase();
    repoMap.set(key, repo);
  }

  for (const { list } of lists) {
    if (!Array.isArray(list) || list.length === 0) continue;
    apiAvailable = true;
    for (const repo of list) {
      const key = (repo.full_name || `${GITHUB_USERNAME}/${repo.name}`).toLowerCase();
      repoMap.set(key, repo);
    }
  }

  const repos = Array.from(repoMap.values()).sort(
    (a, b) =>
      (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0) ||
      (b.updated_at ?? "").localeCompare(a.updated_at ?? "") ||
      a.name.localeCompare(b.name)
  );

  return { repos, apiAvailable };
}

/**
 * 拉取首页展示的精选仓库：
 * - 优先读取后台「开源项目」保存的选择与顺序；未配置时回退到 config/github.ts 的 FEATURED_REPOS
 * - 先按 owner 聚合，每个 owner 只发一次列表请求（大幅减少 GitHub API 调用与总耗时）
 * - 列表接口不可用或目标仓库不在列表中时，再回退到单仓库请求
 * - 按配置顺序返回，失败的仓库自动跳过
 */
export async function getFeaturedRepos(): Promise<GitHubRepo[]> {
  const configured = await getConfiguredFeaturedRepos();
  const featuredList =
    configured ?? normalizeGithubRepoList(FEATURED_REPOS);

  const wanted = featuredList.map((name) => ({
    name,
    fullName: name.includes("/") ? name : `${GITHUB_USERNAME}/${name}`,
  }));

  if (wanted.length === 0) return [];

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

  // GitHub API 限流 / 不可用时，用静态快照兜底，保证展示区域不整块消失
  const fallbackMap = new Map(
    GITHUB_REPO_FALLBACKS.map((repo) => [
      (repo.full_name || `${GITHUB_USERNAME}/${repo.name}`).toLowerCase(),
      repo,
    ])
  );
  for (const item of wanted) {
    const key = item.fullName.toLowerCase();
    if (!repoMap.has(key) && fallbackMap.has(key)) {
      repoMap.set(key, fallbackMap.get(key)!);
    }
  }

  return wanted
    .map((item) => repoMap.get(item.fullName.toLowerCase()))
    .filter((repo): repo is GitHubRepo => Boolean(repo));
}

/**
 * 解析 GitHub 提交 Atom 源（不占用 API 60 次/小时的匿名额度）。
 * GitHub 的 commits.atom 稳定提供最近提交的 sha / 标题 / 时间 / 链接。
 */
function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

async function fetchCommitsFromAtom(limit: number): Promise<GitHubCommit[]> {
  try {
    const res = await fetch(
      `https://github.com/${GITHUB_USERNAME}/${BLOG_REPO}/commits.atom`,
      {
        headers: { "User-Agent": "reality-blog", Accept: "application/atom+xml" },
        signal: AbortSignal.timeout(4_000),
        next: { revalidate: 1800 },
      }
    );
    if (!res.ok) return [];

    const xml = await res.text();
    const entries = Array.from(xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)).slice(0, limit);
    const commits: GitHubCommit[] = [];

    for (const match of entries) {
      const entry = match[1];
      const sha = (entry.match(/Grit::Commit\/([0-9a-f]{7,40})/i) ?? [])[1] ?? "";
      const link = (entry.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/) ?? [])[1] ?? "";
      const rawTitle = (entry.match(/<title[^>]*>([\s\S]*?)<\/title>/) ?? [])[1] ?? "";
      const date = (entry.match(/<updated>([^<]+)<\/updated>/) ?? [])[1]?.trim() ?? "";
      const message = decodeXmlEntities(rawTitle.replace(/<[^>]+>/g, ""))
        .split("\n")
        .map((line) => line.trim())
        .find(Boolean) ?? "";

      if (!sha || !message) continue;
      commits.push({
        sha,
        shortSha: sha.slice(0, 7),
        message,
        htmlUrl:
          link ||
          `https://github.com/${GITHUB_USERNAME}/${BLOG_REPO}/commit/${sha}`,
        date,
      });
    }

    return commits;
  } catch {
    return [];
  }
}

/**
 * 拉取博客仓库最近的提交记录，用于首页「更新日志」卡片。
 * 优先使用无需 API 额度的 Atom 提交源（避免匿名 API 60 次/小时限流导致卡片消失），
 * Atom 失败时回退到 GitHub REST API；全部失败时返回空数组，卡片自动隐藏。
 */
export async function getBlogCommits(
  limit: number = CHANGELOG_COMMIT_LIMIT
): Promise<GitHubCommit[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 100);

  if (safeLimit <= 20) {
    const atomCommits = await fetchCommitsFromAtom(safeLimit);
    if (atomCommits.length > 0) return atomCommits;
  }

  const perPage = safeLimit;
  const items = await githubFetch<CommitItem[]>(
    `/repos/${GITHUB_USERNAME}/${BLOG_REPO}/commits?per_page=${perPage}`,
    1800
  );

  if (Array.isArray(items) && items.length > 0) {
    return items.slice(0, safeLimit).map((item) => ({
      sha: item.sha,
      shortSha: item.sha.slice(0, 7),
      message: item.commit.message.split("\n")[0].trim(),
      htmlUrl: item.html_url,
      date: item.commit.author?.date ?? "",
    }));
  }

  // Atom 与 REST API 都不可用（断网 / 限流）时回退到静态快照，卡片不消失
  return CHANGELOG_COMMIT_FALLBACKS.slice(0, safeLimit);
}

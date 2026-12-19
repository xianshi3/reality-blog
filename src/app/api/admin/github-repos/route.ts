import { NextResponse } from "next/server";
import { requireUser } from "@/lib/supabaseServer";
import { revalidateHomePages } from "@/lib/revalidateContent";
import { FEATURED_REPOS, GITHUB_USERNAME } from "@/config/github";
import { listAvailableRepos, type GitHubRepo } from "@/lib/github";
import {
  getConfiguredFeaturedRepos,
  saveConfiguredFeaturedRepos,
} from "@/lib/githubConfig";
import {
  MAX_FEATURED_REPOS,
  normalizeGithubRepoList,
  normalizeGithubRepoName,
} from "@/lib/githubRepos";

export const dynamic = "force-dynamic";

const DEFAULT_SELECTED = normalizeGithubRepoList(FEATURED_REPOS);

function makeStubRepo(fullName: string): GitHubRepo {
  const parts = fullName.split("/");
  const name = parts[parts.length - 1] || fullName;
  return {
    name,
    full_name: fullName,
    description: null,
    html_url: `https://github.com/${fullName}`,
    homepage: null,
    language: null,
    stargazers_count: 0,
    forks_count: 0,
    topics: [],
    updated_at: undefined,
    archived: false,
  };
}

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  try {
    const configured = await getConfiguredFeaturedRepos({ fresh: true });
    const selected = configured ?? DEFAULT_SELECTED;
    const { repos, apiAvailable } = await listAvailableRepos(selected);

    const repoMap = new Map<string, GitHubRepo>();
    for (const repo of repos) {
      const fullName = repo.full_name || `${GITHUB_USERNAME}/${repo.name}`;
      repoMap.set(fullName.toLowerCase(), repo);
    }
    for (const name of selected) {
      const key = name.toLowerCase();
      if (!repoMap.has(key)) {
        repoMap.set(key, makeStubRepo(name));
      }
    }

    return NextResponse.json({
      username: GITHUB_USERNAME,
      repos: Array.from(repoMap.values()),
      selected,
      defaultRepos: DEFAULT_SELECTED,
      configured: configured !== null,
      apiAvailable,
      maxSelected: MAX_FEATURED_REPOS,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "加载 GitHub 仓库列表失败",
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求格式不正确" }, { status: 400 });
  }

  const rawRepos = (body as { repos?: unknown } | null)?.repos;
  if (!Array.isArray(rawRepos)) {
    return NextResponse.json(
      { error: "repos 必须是仓库数组" },
      { status: 400 }
    );
  }
  if (rawRepos.length > MAX_FEATURED_REPOS) {
    return NextResponse.json(
      { error: `最多选择 ${MAX_FEATURED_REPOS} 个展示项目` },
      { status: 400 }
    );
  }

  const normalized: string[] = [];
  const seen = new Set<string>();
  for (const item of rawRepos) {
    const repoName = normalizeGithubRepoName(item);
    if (!repoName) {
      return NextResponse.json(
        { error: `无效的仓库名：${String(item).slice(0, 80)}` },
        { status: 400 }
      );
    }
    const key = repoName.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(repoName);
  }

  try {
    const saved = await saveConfiguredFeaturedRepos(normalized);
    revalidateHomePages();
    return NextResponse.json({ selected: saved });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "保存开源项目设置失败",
      },
      { status: 500 }
    );
  }
}

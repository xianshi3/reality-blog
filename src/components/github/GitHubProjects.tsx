import {
  FaGithub,
  FaStar,
  FaCodeBranch,
  FaArrowUpRightFromSquare,
  FaGlobe,
  FaClock,
} from "react-icons/fa6";
import { getFeaturedRepos } from "@/lib/github";
import { GITHUB_USERNAME, BLOG_REPO } from "@/config/github";

/** 低调的语言色，避免高明度色块破坏整体克制的视觉 */
const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#7b93ab",
  JavaScript: "#b3a66a",
  Vue: "#7e9e8c",
  "C#": "#8c86a0",
  Python: "#7f93a8",
  Java: "#9a8368",
  C: "#8a8f96",
  "C++": "#a57e8b",
  Go: "#7f9ba6",
  Rust: "#a68d81",
  HTML: "#b08274",
  CSS: "#7e90a8",
  Shell: "#8f9c84",
  Other: "#9aa0a8",
};

function formatCount(value: number): string {
  if (value >= 1000) {
    const rounded = (value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(/\.0$/, "");
    return `${rounded}k`;
  }
  return String(value);
}

function getLicense(repo: { license?: { spdx_id?: string | null; name?: string | null } | null }): string {
  const spdx = repo.license?.spdx_id?.trim();
  if (spdx && spdx !== "NOASSERTION") return spdx;
  return "";
}

function getSafeUrl(url?: string | null): string {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function getHomepageUrl(url?: string | null): string {
  const safe = getSafeUrl(url);
  if (!safe) return "";
  try {
    const parsed = new URL(safe);
    // GitHub Releases / 仓库地址不算“在线演示”，避免与卡片主链接重复
    if (parsed.hostname === "github.com" || parsed.hostname === "www.github.com") return "";
    return safe;
  } catch {
    return "";
  }
}

function getHomepageLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname === "/" ? "" : parsed.pathname}`;
  } catch {
    return url;
  }
}

function formatUpdatedAt(iso?: string): string {
  if (!iso) return "";
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const days = Math.floor((Date.now() - time) / 86_400_000);
  if (days <= 0) return "今天更新";
  if (days < 30) return `${days} 天前更新`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} 个月前更新`;
  return `${Math.floor(months / 12)} 年前更新`;
}

/** GitHub 数据请求期间展示的骨架屏，避免模块突然弹出引起页面跳动 */
export function GitHubProjectsSkeleton() {
  return (
    <section className="github-projects" aria-hidden>
      <div className="github-projects-header">
        <div className="github-projects-heading">
          <div className="skeleton-block h-5 w-28 rounded-full" />
          <div className="skeleton-block h-8 w-44" />
          <div className="skeleton-block h-4 w-64 max-w-full" />
        </div>
        <div className="skeleton-block h-9 w-40 rounded-full" />
      </div>
      <div className="github-projects-grid">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="github-project-card-skeleton skeleton-block" />
        ))}
      </div>
    </section>
  );
}

export default async function GitHubProjects() {
  const repos = await getFeaturedRepos();

  if (repos.length === 0) return null;

  const totalStars = repos.reduce((sum, repo) => sum + (repo.stargazers_count || 0), 0);
  const totalForks = repos.reduce((sum, repo) => sum + (repo.forks_count || 0), 0);

  return (
    <section className="github-projects" aria-labelledby="github-projects-title">
      <div className="github-projects-header">
        <div className="github-projects-heading">
          <span className="github-projects-eyebrow">
            <FaGithub aria-hidden /> OPEN SOURCE
          </span>
          <div className="github-projects-title-row">
            <h2 id="github-projects-title" className="github-projects-title">
              开源项目
            </h2>
            <span className="github-projects-handle">@{GITHUB_USERNAME}</span>
          </div>
          <p className="github-projects-subtitle">持续打磨的开源作品，欢迎 Star、Issue 与 PR</p>
        </div>

        <div className="github-projects-side">
          <div className="github-projects-summary" aria-label="开源项目统计">
            <span>
              <strong>{repos.length}</strong> 仓库
            </span>
            <span className="sep" aria-hidden />
            <span title="Stars 总数">
              <FaStar aria-hidden /> <strong>{formatCount(totalStars)}</strong>
            </span>
            <span className="sep" aria-hidden />
            <span title="Forks 总数">
              <FaCodeBranch aria-hidden /> <strong>{formatCount(totalForks)}</strong>
            </span>
          </div>
          <a
            href={`https://github.com/${GITHUB_USERNAME}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`查看 GitHub 主页（${GITHUB_USERNAME}）`}
            className="github-projects-more"
          >
            <FaGithub aria-hidden /> 查看 GitHub 主页
            <FaArrowUpRightFromSquare aria-hidden className="github-projects-more-icon" />
          </a>
        </div>
      </div>

      <div className="github-projects-grid">
        {repos.map((repo, index) => {
          const topics = repo.topics ?? [];
          const license = getLicense(repo);
          const homepage = getHomepageUrl(repo.homepage);
          const updatedLabel = formatUpdatedAt(repo.updated_at);
          const isBlogRepo = repo.name === BLOG_REPO;
          const languageColor = LANGUAGE_COLORS[repo.language ?? ""] ?? LANGUAGE_COLORS.Other;

          return (
            <article
              key={repo.full_name ?? repo.name}
              className={`github-project-card group ${isBlogRepo ? "is-featured" : ""}`}
              style={{ animationDelay: `${Math.min(index, 6) * 70}ms` }}
            >
              <div className="github-project-card-top">
                <span className="github-project-icon" aria-hidden>
                  <FaGithub />
                </span>
                <div className="github-project-title-wrap">
                  <h3 className="github-project-name">
                    <a
                      href={repo.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="github-project-name-link"
                      aria-label={`${repo.name} GitHub 仓库`}
                    >
                      {repo.name}
                    </a>
                  </h3>
                  {(isBlogRepo || repo.archived || license) && (
                    <div className="github-project-subline">
                      {isBlogRepo && <span className="github-project-badge">本站开源</span>}
                      {repo.archived && <span className="github-project-badge is-muted">已归档</span>}
                      {license && <span className="github-project-license">{license}</span>}
                    </div>
                  )}
                </div>
                <FaArrowUpRightFromSquare className="github-project-arrow" aria-hidden />
              </div>

              <p className="github-project-desc">{repo.description || "暂无简介"}</p>

              {topics.length > 0 && (
                <div className="github-project-topics">
                  {topics.slice(0, 3).map((topic) => (
                    <span key={topic} className="github-project-topic">
                      {topic}
                    </span>
                  ))}
                  {topics.length > 3 && (
                    <span className="github-project-topic is-more" title={topics.slice(3).join(", ")}>
                      +{topics.length - 3}
                    </span>
                  )}
                </div>
              )}

              {homepage && (
                <div className="github-project-demo-row">
                  <a
                    href={homepage}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="github-project-demo"
                    aria-label={`${repo.name} 在线演示`}
                  >
                    <FaGlobe aria-hidden />
                    <span>{getHomepageLabel(homepage)}</span>
                  </a>
                </div>
              )}

              <div className="github-project-bottom">
                <span className="github-project-stat github-project-lang">
                  <span className="github-language-dot" style={{ backgroundColor: languageColor }} />
                  {repo.language || "Other"}
                </span>
                <span className="github-project-stat" title={`${repo.stargazers_count} Stars`}>
                  <FaStar aria-hidden /> {formatCount(repo.stargazers_count)}
                </span>
                <span className="github-project-stat" title={`${repo.forks_count} Forks`}>
                  <FaCodeBranch aria-hidden /> {formatCount(repo.forks_count)}
                </span>
                {updatedLabel && (
                  <span className="github-project-updated">
                    <FaClock aria-hidden /> {updatedLabel}
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

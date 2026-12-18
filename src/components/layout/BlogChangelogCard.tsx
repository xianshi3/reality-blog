"use client";

import { useState } from "react";
import {
  FaGitAlt,
  FaGithub,
  FaArrowUpRightFromSquare,
} from "react-icons/fa6";
import { HiOutlineChevronDown } from "react-icons/hi";
import { BLOG_REPO, GITHUB_USERNAME } from "@/config/github";
import type { ChangelogEntry } from "@/types/changelog";

/** 提交类型中文短标签 */
const TYPE_LABELS: Record<string, string> = {
  feat: "新功能",
  fix: "修复",
  docs: "文档",
  perf: "优化",
  refactor: "重构",
  style: "样式",
  test: "测试",
  build: "构建",
  ci: "CI",
  revert: "回滚",
  chore: "维护",
  merge: "合并",
};

/** 低饱和文字配色（不再使用色块徽标和时间轴圆点） */
const TYPE_COLORS: Record<string, string> = {
  feat: "text-[#5f7464] dark:text-[#a7b8aa]",
  fix: "text-[#8a6d46] dark:text-[#c9b28f]",
  docs: "text-[#566a80] dark:text-[#b4c2d1]",
  perf: "text-[#6a5f80] dark:text-[#bdb4cd]",
  refactor: "text-[#55706c] dark:text-[#aec3be]",
  style: "text-[#7d5e6b] dark:text-[#c7b3bc]",
  test: "text-[#53707a] dark:text-[#b2c7ce]",
  build: "text-[#7f6a45] dark:text-[#cbbb97]",
  ci: "text-[#66734f] dark:text-[#bcc5a7]",
  revert: "text-[#8a5f5f] dark:text-[#cbb0b0]",
  chore: "text-gray-500 dark:text-gray-400",
  merge: "text-gray-500 dark:text-gray-400",
};

const NEUTRAL_COLOR = "text-gray-400 dark:text-gray-500";

/** Conventional Commits：支持 `feat(scope)!: xxx` 形式 */
const TYPE_PATTERN =
  /^(feat|fix|docs|perf|refactor|style|test|build|ci|revert|chore)(?:\(([^)]+)\))?!?\s*[:：]\s*(.+)$/i;

const MERGE_PR_PATTERN = /^Merge\s+pull\s+request\s+#(\d+)/i;
const MERGE_BRANCH_PATTERN =
  /^Merge\s+(?:remote-tracking\s+)?branch\s+['"]?([^'"]+)['"]?/i;

/** 中文提交没有 type 前缀时，按开头动词推断类型 */
const CN_TYPE_RULES: Array<{ type: string; pattern: RegExp }> = [
  { type: "fix", pattern: /^(修复|修正|解决)/ },
  { type: "perf", pattern: /^(优化|性能|加速|改进)/ },
  { type: "docs", pattern: /^(文档|说明|注释|README)/i },
  { type: "refactor", pattern: /^(重构|重写|整理)/ },
  { type: "style", pattern: /^(样式|美化|界面)/ },
  { type: "test", pattern: /^(测试|test)/i },
  { type: "build", pattern: /^(构建|打包|部署|依赖)/ },
  { type: "feat", pattern: /^(新增|添加|增加|支持|实现|加入|完善|补充|feat)/i },
  { type: "chore", pattern: /^(维护|杂项|chore)/i },
];

interface ParsedMessage {
  type: string | null;
  scope: string | null;
  text: string;
}

function parseMessage(message: string): ParsedMessage {
  const raw = message.trim();

  if (/^Merge\b/i.test(raw)) {
    const pr = MERGE_PR_PATTERN.exec(raw);
    if (pr) {
      return { type: "merge", scope: null, text: `合并 PR #${pr[1]}` };
    }
    const branch = MERGE_BRANCH_PATTERN.exec(raw);
    if (branch) {
      const branchName = branch[1].trim();
      return {
        type: "merge",
        scope: null,
        text: `合并分支 ${branchName}`,
      };
    }
    return { type: "merge", scope: null, text: raw };
  }

  const matched = TYPE_PATTERN.exec(raw);
  if (matched) {
    return {
      type: matched[1].toLowerCase(),
      scope: matched[2]?.trim() || null,
      text: matched[3].trim() || raw,
    };
  }

  const cnType = CN_TYPE_RULES.find((rule) => rule.pattern.test(raw));
  return { type: cnType?.type ?? null, scope: null, text: raw };
}

function getTypeLabel(type: string | null): string {
  if (!type) return "更新";
  return TYPE_LABELS[type] ?? type;
}

function getTypeColor(type: string | null): string {
  if (!type) return NEUTRAL_COLOR;
  return TYPE_COLORS[type] ?? NEUTRAL_COLOR;
}

interface BlogChangelogCardProps {
  entries: ChangelogEntry[];
}

/**
 * 博客开发日志卡片
 * 展示本博客仓库最近的提交记录，点击跳转 GitHub 对应提交页。
 * 条目与日期文案均由服务端注入，客户端只负责折叠交互。
 */
export default function BlogChangelogCard({ entries }: BlogChangelogCardProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  if (entries.length === 0) return null;

  const commitsUrl = `https://github.com/${GITHUB_USERNAME}/${BLOG_REPO}/commits`;
  const latestLabel = entries[0].dateLabel;

  return (
    <div className="side-card">
      <button
        type="button"
        onClick={() => setIsCollapsed((prev) => !prev)}
        aria-expanded={!isCollapsed}
        aria-controls="blog-changelog-content"
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 pb-3.5 pt-4 text-left transition-colors hover:bg-gray-50/60 dark:hover:bg-white/[0.02]"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#566b82]/[0.08] text-[#566b82] ring-1 ring-[#566b82]/10 dark:bg-[#a9bccc]/10 dark:text-[#a9bccc] dark:ring-white/[0.06]">
            <FaGitAlt className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="text-[15px] font-semibold tracking-tight text-gray-800 [font-family:var(--font-title)] dark:text-gray-100">
                博客开发日志
              </span>
              <span className="rounded-full bg-gray-100/80 px-1.5 py-px text-[10px] font-medium text-gray-400 dark:bg-white/[0.05] dark:text-gray-500">
                {entries.length}
              </span>
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-gray-400 dark:text-gray-500">
              {latestLabel ? `最近更新 · ${latestLabel}` : "记录每一次迭代"}
            </span>
          </span>
        </span>

        <HiOutlineChevronDown
          className={`h-4 w-4 shrink-0 text-gray-400 transition-transform duration-300 ${
            !isCollapsed ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* grid-rows 0fr→1fr 由内容决定展开高度 */}
      <div
        id="blog-changelog-content"
        aria-hidden={isCollapsed}
        inert={isCollapsed}
        className={`grid transition-all duration-500 ease-in-out ${
          isCollapsed
            ? "grid-rows-[0fr] opacity-0"
            : "grid-rows-[1fr] opacity-100"
        }`}
      >
        <div className="overflow-hidden">
          <ol className="px-4 pb-1.5">
            {entries.map((entry, index) => {
              const { type, scope, text } = parseMessage(entry.message);
              const isLatest = index === 0;

              return (
                <li
                  key={entry.sha}
                  className="border-b border-gray-100/80 last:border-b-0 dark:border-white/[0.055]"
                >
                  <a
                    href={entry.htmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`${text} · ${entry.shortSha}`}
                    className={`group -mx-2 block rounded-xl px-2 py-2.5 transition-colors duration-200 ${
                      isLatest
                        ? "bg-[#566b82]/[0.05] dark:bg-white/[0.04]"
                        : "hover:bg-gray-50/80 dark:hover:bg-white/[0.03]"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[10.5px] leading-none">
                      <span
                        className={`shrink-0 font-medium ${getTypeColor(type)}`}
                      >
                        {getTypeLabel(type)}
                      </span>
                      {scope && (
                        <span
                          className="max-w-[54px] shrink-0 truncate font-mono text-[10px] text-gray-400/90 dark:text-gray-500"
                          title={scope}
                        >
                          @{scope}
                        </span>
                      )}
                      <span className="ml-auto flex shrink-0 items-center gap-1 text-gray-400/90 dark:text-gray-500">
                        {entry.dateLabel}
                        <FaArrowUpRightFromSquare
                          aria-hidden
                          className="h-2.5 w-2.5 -translate-x-0.5 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100"
                        />
                      </span>
                    </div>

                    <p
                      className={`mt-1.5 line-clamp-2 text-[12.5px] leading-[1.7] transition-colors duration-200 ${
                        isLatest
                          ? "font-medium text-gray-800 dark:text-gray-200"
                          : "text-gray-600 dark:text-gray-400"
                      } group-hover:text-gray-900 dark:group-hover:text-gray-100`}
                    >
                      {text}
                    </p>
                  </a>
                </li>
              );
            })}
          </ol>

          <div className="px-4 pb-4 pt-1.5">
            <a
              href={commitsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group/footer flex items-center justify-between gap-2 rounded-xl border-t border-gray-100 px-1 pt-3 text-[11px] font-medium text-gray-400 transition-colors duration-200 hover:text-[#42576d] dark:border-gray-800 dark:text-gray-500 dark:hover:text-[#cbd5e1]"
            >
              <span className="flex items-center gap-1.5">
                <FaGithub className="h-3.5 w-3.5" />
                查看 GitHub 提交记录
              </span>
              <FaArrowUpRightFromSquare
                aria-hidden
                className="h-3 w-3 shrink-0 transition-transform duration-200 group-hover/footer:-translate-y-0.5 group-hover/footer:translate-x-0.5"
              />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

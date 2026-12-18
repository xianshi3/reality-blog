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

/**
 * 提交信息前缀 → 徽标配色
 * 浅色下用 -700 一档保证 10px 小字对比度达标，暗色沿用 -400
 */
const TYPE_STYLES: Record<string, string> = {
  feat: "bg-[#eef2ee] text-[#5f7464] dark:bg-[#7f9484]/15 dark:text-[#a7b8aa]",
  fix: "bg-[#f4efe6] text-[#8a6d46] dark:bg-[#a8895c]/15 dark:text-[#c9b28f]",
  docs: "bg-[#edf1f5] text-[#566a80] dark:bg-[#9fb0c3]/15 dark:text-[#b4c2d1]",
  perf: "bg-[#efedf3] text-[#6a5f80] dark:bg-[#9a8fac]/15 dark:text-[#bdb4cd]",
  refactor: "bg-[#edf2f1] text-[#55706c] dark:bg-[#8aa6a0]/15 dark:text-[#aec3be]",
  style: "bg-[#f3edf0] text-[#7d5e6b] dark:bg-[#a58a95]/15 dark:text-[#c7b3bc]",
  test: "bg-[#eef3f4] text-[#53707a] dark:bg-[#8aa7b0]/15 dark:text-[#b2c7ce]",
  build: "bg-[#f4f0e8] text-[#7f6a45] dark:bg-[#b09a70]/15 dark:text-[#cbbb97]",
  ci: "bg-[#f0f3ed] text-[#66734f] dark:bg-[#98a37f]/15 dark:text-[#bcc5a7]",
  revert: "bg-[#f4ecec] text-[#8a5f5f] dark:bg-[#b08a8a]/15 dark:text-[#cbb0b0]",
  chore: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  merge: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
};

/** 无前缀提交使用的中性配色 */
const NEUTRAL_STYLE = "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400";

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

/**
 * 拆出提交类型、scope 与正文：
 * - `feat(admin): xxx` → type=feat, scope=admin, text=xxx
 * - Merge 提交 → type=merge，中文可读文案
 * - 没有前缀的中文提交 → 按开头动词推断类型，原文展示
 */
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

function getTypeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type;
}

interface BlogChangelogCardProps {
  entries: ChangelogEntry[];
}

/**
 * 博客更新日志卡片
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
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-5 py-4 text-left transition-colors hover:bg-gray-50/60 dark:hover:bg-white/[0.02]"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#566b82]/15 to-[#566b82]/5 text-[#566b82] ring-1 ring-[#566b82]/10 dark:from-[#a9bccc]/15 dark:to-[#a9bccc]/5 dark:text-[#a9bccc] dark:ring-white/[0.06]">
            <FaGitAlt className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="text-base font-semibold text-gray-800 dark:text-gray-100">
                更新日志
              </span>
              <span className="rounded-full bg-gray-100 px-1.5 py-px text-[10px] font-medium text-gray-500 dark:bg-white/[0.06] dark:text-gray-400">
                {entries.length}
              </span>
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-gray-400 dark:text-gray-500">
              {latestLabel ? `最近更新 · ${latestLabel}` : "博客仓库最近提交"}
            </span>
          </span>
        </span>

        <HiOutlineChevronDown
          className={`h-4 w-4 shrink-0 text-gray-400 transition-transform duration-300 ${
            !isCollapsed ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* grid-rows 0fr→1fr 由内容决定展开高度，无需写死 max-height */}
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
          <ol className="relative px-5 pb-1 pl-9">
            {/* 时间轴竖线：起点对齐首个圆点中心，终点收在末项 */}
            <span
              aria-hidden
              className="absolute bottom-3 left-[27px] top-2.5 w-px bg-gradient-to-b from-[#7f9484]/50 via-gray-200 to-transparent dark:from-[#7f9484]/40 dark:via-gray-700 dark:to-transparent"
            />

            {entries.map((entry, index) => {
              const { type, scope, text } = parseMessage(entry.message);
              const isLatest = index === 0;

              return (
                <li key={entry.sha} className="relative pb-3.5 last:pb-1">
                  {/* 圆点：最新一条高亮，其余随底色弱化 */}
                  <span
                    aria-hidden
                    className={`absolute left-[-13px] top-[9px] z-10 h-2 w-2 rounded-full ring-4 ${
                      isLatest
                        ? "bg-[#7f9484] ring-[#7f9484]/20"
                        : "bg-gray-300 ring-white dark:bg-gray-600 dark:ring-[#23272f]"
                    }`}
                  />

                  <a
                    href={entry.htmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={text}
                    className={`group -mx-2 block rounded-xl px-2 py-1.5 transition-colors duration-200 hover:bg-gray-100/70 dark:hover:bg-white/[0.06] ${
                      isLatest
                        ? "bg-[#566b82]/[0.045] dark:bg-white/[0.035]"
                        : ""
                    }`}
                  >
                    {/* 元信息行：类型徽标 / scope / 日期 / 短 SHA */}
                    <div className="flex items-center gap-1.5 text-[11px] text-gray-400 dark:text-gray-500">
                      {type && (
                        <span
                          className={`shrink-0 rounded px-1 py-px text-[10px] font-medium leading-relaxed ${
                            TYPE_STYLES[type] ?? NEUTRAL_STYLE
                          }`}
                        >
                          {getTypeLabel(type)}
                        </span>
                      )}
                      {scope && (
                        <span
                          className="max-w-[64px] shrink-0 truncate rounded bg-gray-100 px-1 py-px font-mono text-[10px] leading-relaxed text-gray-500 dark:bg-white/[0.06] dark:text-gray-400"
                          title={scope}
                        >
                          {scope}
                        </span>
                      )}
                      <span className="shrink-0">{entry.dateLabel}</span>
                      <span className="ml-auto flex shrink-0 items-center gap-1">
                        <code className="rounded bg-gray-100/80 px-1 py-px font-mono text-[10px] text-gray-400 dark:bg-white/[0.05] dark:text-gray-500">
                          {entry.shortSha}
                        </code>
                        <FaArrowUpRightFromSquare
                          aria-hidden
                          className="h-2.5 w-2.5 -translate-x-0.5 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100"
                        />
                      </span>
                    </div>

                    {/* 正文 */}
                    <p
                      className={`mt-1 line-clamp-2 text-[13px] leading-relaxed transition-colors duration-200 ${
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

          <div className="px-5 pb-5 pt-1">
            <a
              href={commitsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group/footer flex items-center justify-between gap-2 rounded-xl border-t border-gray-100 pt-3 text-xs font-medium text-gray-500 transition-colors duration-200 hover:text-[#42576d] dark:border-gray-800 dark:text-gray-400 dark:hover:text-[#cbd5e1]"
            >
              <span className="flex items-center gap-1.5">
                <FaGithub className="h-3.5 w-3.5" />
                在 GitHub 查看全部提交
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

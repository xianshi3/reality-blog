"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  HiOutlineArrowRight,
  HiOutlineChevronDown,
  HiOutlineChevronUp,
  HiOutlineCode,
  HiOutlineHashtag,
  HiOutlineSearch,
  HiOutlineX,
} from "react-icons/hi";
import {
  SiNextdotjs,
  SiReact,
  SiTypescript,
  SiJavascript,
  SiTailwindcss,
  SiVuedotjs,
  SiNodedotjs,
  SiGo,
  SiPython,
  SiDocker,
  SiAmazon,
  SiGit,
  SiPostgresql,
  SiSupabase,
  SiFramer,
  SiMysql,
  SiRedis,
  SiMongodb,
  SiNginx,
  SiVite,
  SiUnity,
  SiGodotengine,
  SiSpringboot,
} from "react-icons/si";
import { FaJava, FaLinux } from "react-icons/fa";
import { TbBrandCSharp, TbBrandSwift, TbBrandWindows } from "react-icons/tb";
import { parseTags } from "@/lib/parseTags";
import type { Article } from "@/types/article";
import styles from "./SidebarTools.module.css";

const TABS = [
  { id: "search", label: "搜索", Icon: HiOutlineSearch },
  { id: "tech", label: "技术栈", Icon: HiOutlineCode },
  { id: "tags", label: "标签", Icon: HiOutlineHashtag },
] as const;

type TabId = (typeof TABS)[number]["id"];

interface TechRawDefinition {
  key: string;
  name: string;
  Icon: React.ComponentType<{ className?: string }>;
  aliases: string[];
}

interface TechDefinition extends TechRawDefinition {
  patterns: RegExp[];
}

function aliasToPattern(alias: string): RegExp {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const prefix = /^[a-z0-9]/i.test(alias) ? "(?:^|[^a-z0-9])" : "";
  const suffix = /[a-z0-9]$/i.test(alias) ? "(?:$|[^a-z0-9])" : "";
  return new RegExp(`${prefix}${escaped}${suffix}`, "i");
}

const RAW_TECHS: TechRawDefinition[] = [
  { key: "nextjs", name: "Next.js", Icon: SiNextdotjs, aliases: ["next.js", "nextjs"] },
  { key: "react", name: "React", Icon: SiReact, aliases: ["react"] },
  { key: "typescript", name: "TypeScript", Icon: SiTypescript, aliases: ["typescript"] },
  { key: "javascript", name: "JavaScript", Icon: SiJavascript, aliases: ["javascript"] },
  { key: "tailwind", name: "Tailwind", Icon: SiTailwindcss, aliases: ["tailwind", "tailwindcss"] },
  { key: "vue", name: "Vue.js", Icon: SiVuedotjs, aliases: ["vue", "vue.js", "vuejs"] },
  { key: "nodejs", name: "Node.js", Icon: SiNodedotjs, aliases: ["node.js", "nodejs"] },
  { key: "java", name: "Java", Icon: FaJava, aliases: ["java"] },
  { key: "dotnet", name: ".NET / C#", Icon: TbBrandCSharp, aliases: [".net", "c#", "dotnet", "asp.net"] },
  { key: "wpf", name: "WPF", Icon: TbBrandWindows, aliases: ["wpf"] },
  { key: "godot", name: "Godot", Icon: SiGodotengine, aliases: ["godot"] },
  { key: "unity", name: "Unity", Icon: SiUnity, aliases: ["unity"] },
  { key: "go", name: "Go", Icon: SiGo, aliases: ["golang", "go"] },
  { key: "python", name: "Python", Icon: SiPython, aliases: ["python"] },
  { key: "mysql", name: "MySQL", Icon: SiMysql, aliases: ["mysql"] },
  { key: "postgresql", name: "PostgreSQL", Icon: SiPostgresql, aliases: ["postgresql", "postgres"] },
  { key: "redis", name: "Redis", Icon: SiRedis, aliases: ["redis"] },
  { key: "mongodb", name: "MongoDB", Icon: SiMongodb, aliases: ["mongodb", "mongo"] },
  { key: "supabase", name: "Supabase", Icon: SiSupabase, aliases: ["supabase"] },
  { key: "docker", name: "Docker", Icon: SiDocker, aliases: ["docker"] },
  { key: "aws", name: "AWS", Icon: SiAmazon, aliases: ["aws"] },
  { key: "nginx", name: "Nginx", Icon: SiNginx, aliases: ["nginx"] },
  { key: "springboot", name: "Spring Boot", Icon: SiSpringboot, aliases: ["spring boot", "springboot"] },
  { key: "vite", name: "Vite", Icon: SiVite, aliases: ["vite"] },
  { key: "git", name: "Git", Icon: SiGit, aliases: ["git"] },
  { key: "linux", name: "Linux", Icon: FaLinux, aliases: ["linux"] },
  { key: "swift", name: "Swift", Icon: TbBrandSwift, aliases: ["swift"] },
  { key: "framer", name: "Framer Motion", Icon: SiFramer, aliases: ["framer motion", "framer-motion", "framer"] },
];

const TECH_DEFINITIONS: TechDefinition[] = RAW_TECHS.map((tech) => ({
  ...tech,
  patterns: tech.aliases.map(aliasToPattern),
}));

const DEFAULT_VISIBLE_TAGS = 12;

interface SidebarToolsProps {
  articles: Article[];
  className?: string;
}

function highlightText(text: string, keyword: string): React.ReactNode {
  const trimmed = keyword.trim();
  if (!trimmed || !text) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  const lowerKeyword = trimmed.toLowerCase();
  return parts.map((part, index) =>
    part.toLowerCase() === lowerKeyword ? (
      <mark
        key={index}
        className="rounded-[3px] bg-[#566b82]/15 px-0.5 text-[#3f556d] dark:bg-[#a9bccc]/20 dark:text-[#e2e8f0]"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export default function SidebarTools({ articles, className }: SidebarToolsProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>("search");
  const [query, setQuery] = useState("");
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [isTagsExpanded, setIsTagsExpanded] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isFirstTabRenderRef = useRef(true);

  // 切换 tab 时若进入搜索页则聚焦输入框（首次挂载不抢焦点）
  useEffect(() => {
    if (isFirstTabRenderRef.current) {
      isFirstTabRenderRef.current = false;
      return;
    }
    if (activeTab !== "search") return;
    const raf = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [activeTab]);

  useEffect(() => {
    setHighlightIdx(-1);
  }, [query]);

  useEffect(() => {
    if (highlightIdx < 0 || !resultsRef.current) return;
    const item = resultsRef.current.children[highlightIdx] as HTMLElement | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [highlightIdx]);

  const techCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const article of articles ?? []) {
      const text = [
        article.title,
        article.summary,
        article.category,
        ...parseTags(article.tags),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (!text) continue;
      for (const tech of TECH_DEFINITIONS) {
        if (tech.patterns.some((pattern) => pattern.test(text))) {
          counts.set(tech.key, (counts.get(tech.key) ?? 0) + 1);
        }
      }
    }
    return TECH_DEFINITIONS.filter((tech) => counts.has(tech.key))
      .map((tech) => ({ ...tech, count: counts.get(tech.key) ?? 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [articles]);

  const tagMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const article of articles ?? []) {
      for (const tag of parseTags(article.tags)) {
        map.set(tag, (map.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(map.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
    );
  }, [articles]);

  const visibleTags = isTagsExpanded
    ? tagMap
    : tagMap.slice(0, DEFAULT_VISIBLE_TAGS);
  const hasMoreTags = tagMap.length > DEFAULT_VISIBLE_TAGS;

  const normalizedQuery = query.trim();
  const showResults = normalizedQuery.length > 0;

  const filteredArticles = useMemo(() => {
    if (!normalizedQuery) return [];
    const q = normalizedQuery.toLowerCase();
    return (articles ?? []).filter((article) => {
      if (article.title?.toLowerCase().includes(q)) return true;
      if (article.summary?.toLowerCase().includes(q)) return true;
      if (article.category?.toLowerCase().includes(q)) return true;
      return parseTags(article.tags).some((tag) =>
        tag.toLowerCase().includes(q)
      );
    });
  }, [articles, normalizedQuery]);

  const selectArticle = useCallback(
    (article: Article) => {
      router.push(article.link);
      setQuery("");
    },
    [router]
  );

  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Escape") {
        if (query) {
          e.preventDefault();
          setQuery("");
        }
        return;
      }
      if (!showResults || filteredArticles.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightIdx((prev) =>
          prev < filteredArticles.length - 1 ? prev + 1 : 0
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightIdx((prev) =>
          prev > 0 ? prev - 1 : filteredArticles.length - 1
        );
      } else if (e.key === "Enter") {
        const targetIdx =
          highlightIdx >= 0
            ? highlightIdx
            : filteredArticles.length === 1
              ? 0
              : -1;
        if (targetIdx >= 0) {
          e.preventDefault();
          selectArticle(filteredArticles[targetIdx]);
        }
      }
    },
    [
      query,
      showResults,
      filteredArticles,
      highlightIdx,
      selectArticle,
    ]
  );

  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIndex = -1;
      if (e.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
      else if (e.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length;
      else if (e.key === "Home") nextIndex = 0;
      else if (e.key === "End") nextIndex = TABS.length - 1;

      if (nextIndex >= 0) {
        e.preventDefault();
        setActiveTab(TABS[nextIndex].id);
        tabRefs.current[nextIndex]?.focus();
      }
    },
    []
  );

  return (
    <div className={`side-card ${className ?? ""}`}>
      {/* 选项切换 */}
      <div className="p-3 pb-2">
        <div
          role="tablist"
          aria-label="侧栏工具"
          className="flex items-center gap-0.5 rounded-xl bg-gray-100/80 p-1 dark:bg-white/[0.045]"
        >
          {TABS.map(({ id, label, Icon }, index) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`sidebar-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`sidebar-panel-${id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setActiveTab(id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-xs font-medium transition-all duration-200 ${
                  active
                    ? "bg-white text-gray-900 shadow-sm dark:bg-[#2c323c] dark:text-white"
                    : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 面板内容 */}
      <div
        key={activeTab}
        id={`sidebar-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`sidebar-tab-${activeTab}`}
        className={`${styles.panel} min-h-[188px] px-4 pb-4 pt-1.5`}
      >
        {activeTab === "search" && (
          <div>
            <div className="relative">
              <HiOutlineSearch className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
              <input
                ref={searchInputRef}
                type="text"
                aria-label="搜索文章"
                placeholder="搜索标题、摘要、标签…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="w-full rounded-xl border border-transparent bg-gray-100/80 py-2 pl-8 pr-8 text-xs text-gray-800 outline-none transition-colors placeholder:text-gray-400 focus:border-[#566b82]/30 focus:bg-white focus:ring-2 focus:ring-[#566b82]/10 dark:bg-[#2a2f3a] dark:text-gray-200 dark:placeholder:text-gray-500 dark:focus:bg-[#2f3545]"
              />
              {query && (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => {
                    setQuery("");
                    searchInputRef.current?.focus();
                  }}
                  className="search-pop-in absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 transition-colors hover:bg-gray-200 hover:text-gray-600 dark:hover:bg-gray-600 dark:hover:text-gray-300"
                >
                  <HiOutlineX className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {!showResults && (
              <div className="flex flex-col items-center justify-center py-7 text-center">
                <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 dark:bg-white/[0.05]">
                  <HiOutlineSearch className="h-4 w-4 text-gray-400 dark:text-gray-500" />
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  输入关键词搜索当前页文章
                </p>
                <p className="mt-1 text-[10px] text-gray-400 dark:text-gray-500">
                  支持标题、摘要、标签与分类
                </p>
              </div>
            )}

            {showResults && filteredArticles.length > 0 && (
              <div className="search-results-anim mt-3">
                <div className="mb-2 flex items-center justify-between px-0.5 text-[10px] text-gray-400 dark:text-gray-500">
                  <span>{filteredArticles.length} 篇结果</span>
                  <span className="hidden sm:inline">↑↓ 选择 · Enter 打开</span>
                </div>
                <div
                  ref={resultsRef}
                  className={`${styles.scrollArea} max-h-[248px] space-y-1 overflow-y-auto pr-0.5`}
                >
                  {filteredArticles.map((article, idx) => (
                    <button
                      key={article.id}
                      type="button"
                      onClick={() => selectArticle(article)}
                      onMouseEnter={() => setHighlightIdx(idx)}
                      className={`group block w-full rounded-xl px-2.5 py-2 text-left transition-colors ${
                        idx === highlightIdx
                          ? "bg-gray-100 dark:bg-white/[0.07]"
                          : "hover:bg-gray-50 dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-medium text-gray-800 dark:text-gray-100">
                              {highlightText(article.title, query)}
                            </span>
                            {article.category && (
                              <span className="shrink-0 rounded-md bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-500 dark:bg-white/[0.06] dark:text-gray-400">
                                {article.category}
                              </span>
                            )}
                          </div>
                          {article.summary && (
                            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-gray-400 dark:text-gray-500">
                              {highlightText(article.summary, query)}
                            </p>
                          )}
                        </div>
                        <HiOutlineArrowRight
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 transition-all ${
                            idx === highlightIdx
                              ? "translate-x-0 text-gray-600 opacity-100 dark:text-gray-300"
                              : "-translate-x-1 text-gray-400 opacity-0 group-hover:translate-x-0 group-hover:opacity-100"
                          }`}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showResults && filteredArticles.length === 0 && (
              <div className="search-results-anim flex flex-col items-center justify-center py-8 text-center">
                <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 dark:bg-white/[0.05]">
                  <HiOutlineSearch className="h-4 w-4 text-gray-300 dark:text-gray-600" />
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  当前页没有匹配的文章
                </p>
                <p className="mt-1 text-[10px] text-gray-400 dark:text-gray-500">
                  换个关键词试试
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === "tech" && (
          <div>
            {techCounts.length > 0 ? (
              <>
                <div className="mb-2 flex items-center justify-between px-0.5 text-[10px] text-gray-400 dark:text-gray-500">
                  <span>本页文章涉及的技术</span>
                  <span>{techCounts.length} 项</span>
                </div>
                <div
                  className={`${styles.scrollArea} max-h-[248px] overflow-y-auto pr-0.5`}
                >
                  <div className="grid grid-cols-3 gap-2">
                    {techCounts.map(({ key, name, Icon, count }) => (
                      <div
                        key={key}
                        title={`${name} · ${count} 篇文章`}
                        className="flex flex-col items-center gap-1 rounded-xl bg-gray-50/90 px-1.5 py-2 text-center transition-colors hover:bg-white hover:shadow-sm dark:bg-white/[0.035] dark:hover:bg-white/[0.07]"
                      >
                        <Icon className="h-[18px] w-[18px] text-[#5b7087] dark:text-[#a9bccc]" />
                        <span className="w-full truncate text-[10px] font-medium leading-tight text-gray-600 dark:text-gray-300">
                          {name}
                        </span>
                        <span className="text-[9px] leading-none text-gray-400 dark:text-gray-500">
                          {count} 篇
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <HiOutlineCode className="mb-2 h-5 w-5 text-gray-300 dark:text-gray-600" />
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  暂无技术数据
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === "tags" && (
          <div>
            {tagMap.length > 0 ? (
              <>
                <div className="mb-2 flex items-center justify-between px-0.5 text-[10px] text-gray-400 dark:text-gray-500">
                  <span>按标签浏览文章</span>
                  <span>{tagMap.length} 个标签</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Link
                    href="/category"
                    className="inline-flex items-center gap-1 rounded-full border border-gray-200/70 bg-gray-50 px-2.5 py-1 text-xs text-gray-600 transition-all hover:-translate-y-0.5 hover:border-[#566b82]/30 hover:bg-white hover:text-[#42576d] dark:border-gray-700/70 dark:bg-white/[0.04] dark:text-gray-300 dark:hover:bg-white/[0.07] dark:hover:text-[#dce4ec]"
                  >
                    全部
                    <span className="text-[10px] opacity-50">
                      {articles?.length ?? 0}
                    </span>
                  </Link>
                  {visibleTags.map(([tag, count]) => (
                    <Link
                      key={tag}
                      href={`/category?tag=${encodeURIComponent(tag)}`}
                      className="inline-flex items-center gap-1 rounded-full border border-gray-200/70 bg-gray-50 px-2.5 py-1 text-xs text-gray-600 transition-all hover:-translate-y-0.5 hover:border-[#566b82]/30 hover:bg-white hover:text-[#42576d] dark:border-gray-700/70 dark:bg-white/[0.04] dark:text-gray-300 dark:hover:bg-white/[0.07] dark:hover:text-[#dce4ec]"
                    >
                      #{tag}
                      <span className="text-[10px] opacity-50">{count}</span>
                    </Link>
                  ))}
                  {hasMoreTags && (
                    <button
                      type="button"
                      onClick={() => setIsTagsExpanded((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-full border border-gray-200/70 bg-gray-100/70 px-2.5 py-1 text-xs text-gray-500 transition-colors hover:bg-gray-200/80 dark:border-gray-700/70 dark:bg-white/[0.04] dark:text-gray-400 dark:hover:bg-white/[0.08]"
                    >
                      {isTagsExpanded ? (
                        <>
                          <HiOutlineChevronUp className="h-3 w-3" />
                          收起
                        </>
                      ) : (
                        <>
                          <HiOutlineChevronDown className="h-3 w-3" />
                          更多 ({tagMap.length - DEFAULT_VISIBLE_TAGS})
                        </>
                      )}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <HiOutlineHashtag className="mb-2 h-5 w-5 text-gray-300 dark:text-gray-600" />
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  暂无标签
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

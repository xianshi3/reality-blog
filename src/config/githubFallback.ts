import type { GitHubRepo, GitHubCommit } from "@/lib/github";

/**
 * 精选仓库的静态快照。
 *
 * 仅在 GitHub API 不可用（例如未配置 GITHUB_TOKEN 且共享 IP 触发 60 次/小时匿名限流）时兜底，
 * 避免「开源项目」模块整块消失。API 恢复后会自动使用实时数据。
 * Star / Fork 数可能略微过期，可按需手动更新此快照。
 */
export const GITHUB_REPO_FALLBACKS: GitHubRepo[] = [
  {
    name: "reality-blog",
    full_name: "xianshi3/reality-blog",
    description:
      "A modern, open-source personal blog & portfolio built with Next.js 16, React 19, TypeScript and Supabase — Markdown writing, AI chat, dark mode, parallax design, full admin panel, SEO and PWA. One-click deploy to Vercel.",
    html_url: "https://github.com/xianshi3/reality-blog",
    homepage: "https://reality-blog.vercel.app",
    language: "TypeScript",
    stargazers_count: 1,
    forks_count: 0,
    topics: ["ai", "blog", "dark-mode", "framer-motion", "markdown", "nextjs", "open-source", "portfolio", "react", "ssr", "supabase", "tailwindcss", "typescript", "vercel"],
    license: { spdx_id: "MIT", name: "MIT License" },
    updated_at: "2026-10-10T15:30:38Z",
    archived: false,
  },
  {
    name: "virtual-path-mes",
    full_name: "Virtual-Path/virtual-path-mes",
    description:
      "基于微服务架构的虚拟路径MES系统（Virtual Path MES），支持2000+设备并发连接，实现生产过程的实时监控、质量追溯和智能预测。",
    html_url: "https://github.com/Virtual-Path/virtual-path-mes",
    homepage: "",
    language: "Vue",
    stargazers_count: 5,
    forks_count: 3,
    topics: ["ai-agent", "digital-twin", "industrial-iot", "manufacturing-execution-system", "mes", "microservices", "mqtt", "smart-factory", "spring-cloud", "vue3"],
    license: { spdx_id: "MIT", name: "MIT License" },
    updated_at: "2026-11-22T16:33:36Z",
    archived: false,
  },
  {
    name: "virtual-path-vision",
    full_name: "Virtual-Path/virtual-path-vision",
    description:
      "Agentic surface inspection and 3D machine-vision workbench for Windows: OpenCV 5 / OpenCvSharp, WPF (.NET 8), interactive point-cloud tools, PLC recipe/alarm handshakes (S7 / Modbus RTU), and AWS-ready evidence flow.",
    html_url: "https://github.com/Virtual-Path/virtual-path-vision",
    homepage: "https://github.com/Virtual-Path/virtual-path-vision/releases/latest",
    language: "C#",
    stargazers_count: 8,
    forks_count: 2,
    topics: ["3d-vision", "agentic-ai", "aws", "computer-vision", "industrial-iot", "machine-vision"],
    license: { spdx_id: "GPL-3.0", name: "GNU General Public License v3.0" },
    updated_at: "2026-12-18T00:00:00Z",
    archived: false,
  },
  {
    name: "omni-quill",
    full_name: "xianshi3/omni-quill",
    description:
      "OmniQuill — a cross-platform Markdown → PDF desktop editor built with Avalonia UI & .NET 8. Live preview, PDF/HTML export, 3 themes, EN/中文 UI, bundled CJK font. MIT licensed.",
    html_url: "https://github.com/xianshi3/omni-quill",
    homepage: "",
    language: "C#",
    stargazers_count: 3,
    forks_count: 0,
    topics: ["avalonia", "avaloniaui", "cross-platform", "csharp", "desktop-app", "dotnet", "markdown", "pdf"],
    license: { spdx_id: "MIT", name: "MIT License" },
    updated_at: "2026-10-25T00:00:00Z",
    archived: false,
  },
  {
    name: "virtual-path-core",
    full_name: "Virtual-Path/virtual-path-core",
    description:
      "VirtualPath Core is a cross-platform 3D scene engine and real-time editor built on Avalonia UI and OpenGL ES 3.0",
    html_url: "https://github.com/Virtual-Path/virtual-path-core",
    homepage: "",
    language: "C#",
    stargazers_count: 2,
    forks_count: 0,
    topics: ["avalonia", "opengl", "3d-engine", "scene-editor"],
    license: { spdx_id: "MIT", name: "MIT License" },
    updated_at: "2026-11-05T00:00:00Z",
    archived: false,
  },
  {
    name: "yuetu-books-miniapp",
    full_name: "xianshi3/yuetu-books-miniapp",
    description:
      "基于 uni-app + uniCloud 开发的二手书交易微信小程序，面向高校学生及社区用户，提供二手书交易、书籍捐赠、求购发布等功能。",
    html_url: "https://github.com/xianshi3/yuetu-books-miniapp",
    homepage: "",
    language: "Vue",
    stargazers_count: 3,
    forks_count: 1,
    topics: ["uni-app", "vue", "wechat", "miniapp", "unicloud"],
    license: null,
    updated_at: "2026-07-26T00:00:00Z",
    archived: false,
  },
];

/**
 * 更新日志的静态兜底快照。
 * 仅在 GitHub Atom 源与 REST API 都不可达（网络故障 / 限流）时展示，
 * 保证首页左侧「更新日志」卡片不会突然消失。
 */
export const CHANGELOG_COMMIT_FALLBACKS: GitHubCommit[] = [
  {
    sha: "6c27c096a0e12e618510359a19b670fce5048b7c",
    shortSha: "6c27c09",
    message: "首页文章卡片升级为小红书式瀑布流",
    htmlUrl: "https://github.com/xianshi3/reality-blog/commit/6c27c096a0e12e618510359a19b670fce5048b7c",
    date: "2026-12-18T15:38:23+08:00",
  },
  {
    sha: "42871f4bd71cbbf2258a418bb6fceda95e324333",
    shortSha: "42871f4",
    message: "升级开源项目模块：统计头、丰富卡片信息与更高效的 GitHub 数据拉取",
    htmlUrl: "https://github.com/xianshi3/reality-blog/commit/42871f4bd71cbbf2258a418bb6fceda95e324333",
    date: "2026-12-18T15:29:23+08:00",
  },
  {
    sha: "14a7a3ee0322f05fdf7eb82b845650b39f1ec99f",
    shortSha: "14a7a3e",
    message: "重构全站配色为墨灰与雾蓝，移除高饱和紫青色并优化动画流畅度",
    htmlUrl: "https://github.com/xianshi3/reality-blog/commit/14a7a3ee0322f05fdf7eb82b845650b39f1ec99f",
    date: "2026-12-18T15:07:26+08:00",
  },
  {
    sha: "58408d73c900bd7a40f4722420e81fd0db8a71e5",
    shortSha: "58408d7",
    message: "优化全站 UI：统一玻璃质感与极光背景，升级导航、卡片、阅读页与状态页",
    htmlUrl: "https://github.com/xianshi3/reality-blog/commit/58408d73c900bd7a40f4722420e81fd0db8a71e5",
    date: "2026-12-18T14:48:02+08:00",
  },
  {
    sha: "660dac6b71a01ae85df945868978be291ee3bad7",
    shortSha: "660dac6",
    message: "新增 RAG 知识库问答：AI 基于博客文章回答并附带来源链接",
    htmlUrl: "https://github.com/xianshi3/reality-blog/commit/660dac6b71a01ae85df945868978be291ee3bad7",
    date: "2026-12-18T14:14:33+08:00",
  },
  {
    sha: "784d8ee698df67ac13fd24b6863f5b9bef99ef9c",
    shortSha: "784d8ee",
    message: "修复 AI 聊天与摘要问题并优化功能开关与安全策略",
    htmlUrl: "https://github.com/xianshi3/reality-blog/commit/784d8ee698df67ac13fd24b6863f5b9bef99ef9c",
    date: "2026-12-18T13:39:42+08:00",
  },
];

<div align="center">

<a href="https://reality-blog.vercel.app">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/logo-dark.svg">
    <img src="public/brand/logo-light.svg" alt="Reality Blog" width="360">
  </picture>
</a>

<p><strong>一个安静、克制的个人博客，与你的 AI 阅读伙伴。</strong><br>
用 Markdown 写作，在完整的后台工作台中发布，让读者通过 <em>Reality AI</em> 基于你的文章内容提问。</p>

<p>
  <a href="README.md">English</a> · <strong>简体中文</strong>
</p>

<p>
  <a href="https://reality-blog.vercel.app"><img alt="在线演示" src="https://img.shields.io/badge/Live%20Demo-reality--blog.vercel.app-4D637B?style=flat-square&logo=vercel&logoColor=white"></a>
  <a href="https://github.com/xianshi3/Reality-Blog/releases"><img alt="最新版本" src="https://img.shields.io/github/v/release/xianshi3/Reality-Blog?style=flat-square&color=4D637B"></a>
  <a href="https://github.com/xianshi3/Reality-Blog/actions"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/xianshi3/Reality-Blog/ci.yml?style=flat-square"></a>
  <a href="./LICENSE"><img alt="开源协议" src="https://img.shields.io/github/license/xianshi3/Reality-Blog?style=flat-square&color=4D637B"></a>
</p>

<p>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-181A20?style=flat-square&logo=nextdotjs&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-181A20?style=flat-square&logo=react&logoColor=white">
  <img alt="TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-181A20?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres%20%7C%20Auth%20%7C%20Storage-4D637B?style=flat-square&logo=supabase&logoColor=white">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind%20CSS-4-181A20?style=flat-square&logo=tailwindcss&logoColor=white">
  <img alt="智谱 AI" src="https://img.shields.io/badge/Zhipu%20AI-GLM--4--Flash-4D637B?style=flat-square">
</p>

</div>

---

## 界面展示

<table>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/home-light.jpg" alt="Reality Blog 首页浅色主题" width="100%">
  <br><sub><b>首页 · 浅色</b> · 视差 Hero、保持原图比例的瀑布流卡片、个人资料与侧栏工具</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/home-dark.jpg" alt="Reality Blog 首页暗色主题" width="100%">
  <br><sub><b>首页 · 暗色</b> · 同一套编辑式布局，切换为克制的墨黑配色</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/article.jpg" alt="文章阅读页" width="100%">
  <br><sub><b>文章阅读</b> · Markdown 正文、目录、阅读进度、代码高亮与图表</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/ai-chat.jpg" alt="Reality AI 全屏聊天与文章引用" width="100%">
  <br><sub><b>Reality AI</b> · 基于所选博客文章回答问题的全屏阅读室</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/admin-editor.jpg" alt="撰写文章与 Markdown 实时预览" width="100%">
  <br><sub><b>后台 · 写作与预览</b> · Markdown 实时预览、封面上传与 AI 智能填写</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/admin-images.jpg" alt="后台图片管理" width="100%">
  <br><sub><b>后台 · 图片管理</b> · 用途识别、搜索、筛选、批量上传与预览</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/admin-dashboard.jpg" alt="后台控制台" width="100%">
  <br><sub><b>后台 · 控制台</b> · 文章与分类概览、快捷操作与最近文章</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/category.jpg" alt="分类归档页" width="100%">
  <br><sub><b>分类归档</b> · 搜索、标签筛选与编辑式文章卡片</sub>
</td>
</tr>
</table>

---

## 目录

[界面展示](#界面展示) · [功能特性](#功能特性) · [Reality AI](#reality-ai) · [后台工作台](#后台工作台) · [技术栈](#技术栈) · [架构设计](#架构设计) · [快速开始](#快速开始) · [数据库](#数据库) · [项目结构](#项目结构) · [品牌与设计](#品牌与设计) · [部署](#部署) · [开源协议](#开源协议)

---

## 功能特性

### 写作与发布

- **Markdown 写作台**：工具栏、实时预览、字数统计与预计阅读时间
- **正文插图**：本地上传、从图库选择，或直接粘贴 / 拖拽图片到编辑器
- **AI 智能填写**：读取当前草稿，自动生成标题（为空时）、摘要、分类与标签
- **封面上传**：上传前在浏览器端自动压缩
- 可自由设置发布日期、分类、标签与摘要

### 阅读体验

- **视差 Hero**：自定义裁剪比例与展示比例一致，蒙版更淡，鼠标进入 / 离开带平滑缓动
- **小红书式瀑布流**：最多两列，封面保持原图比例、不裁切
- **侧栏工具卡片**：个人资料 + 合并在一个卡片中的「技术栈 / 搜索 / 标签」选项卡
- **博客开发日志**：以简洁的编辑式列表展示近期提交，自动推断提交类型并友好呈现合并记录
- **开源项目展示**：可在后台自由选择并排序首页展示的 GitHub 仓库
- 文章页支持**目录**、阅读进度、点赞、AI 一句话摘要、代码高亮、KaTeX、Mermaid 与图片懒加载
- 分类归档页支持即时搜索与标签筛选
- **浅色 / 暗色主题**，跟随系统并避免主题闪烁

### 设计系统

- 克制的「**墨灰 + 雾蓝**」低饱和配色，基于共享 CSS 变量
- 品牌识别：圆角方块中的几何 **R 与镜片圆环**，保持扁平、锐利与编辑感
- 字体：展示标题使用 Space Grotesk，界面与正文使用 Geist，代码使用 Geist Mono
- 克制的 rAF 动画，不依赖额外动画库
- 桌面、平板与手机完整响应式适配

### 工程亮点

- **Next.js 16 App Router**、React Server Components、流式 SSR 与 Turbopack
- **响应式图片**：`srcset` + `sizes`，通过 Next Image 输出 WebP
- **RAG 问答**：支持 pgvector 混合检索，未配置向量时自动回退 PostgreSQL 关键词检索
- **服务端 AI 安全**：流式聊天接口、限流、超时、聊天不渲染原始 HTML、Mermaid strict 模式
- **Supabase**：PostgreSQL、Auth、Storage、RLS；管理端写入通过已鉴权的服务端接口使用 service role
- **GitHub 断网兜底**：API 限流或离线时，更新日志与项目卡片也不会消失

---

## Reality AI

Reality AI 不是外挂的通用聊天机器人，而是博客阅读体验的一部分。

### 两种形态，同一个助手

- **全站悬浮窗**：首次悬停 / 点击时才加载聊天面板代码，降低首屏 JS
- **全屏阅读室**：`/ai-chat/fullscreen`，延续博客的编辑式排版与墨灰雾蓝配色

### 与博客内容互动

- 右侧**文章库**可搜索全部文章，最多同时**引用 3 篇**作为提问上下文
- 引用文章后，欢迎页自动切换为针对性快捷提问：*总结核心内容*、*提炼关键要点*、*适合哪些读者* 等
- 后端会把所选文章的标题、摘要和正文节选注入模型上下文，并与 RAG 检索片段合并
- 回答实时流式输出，带 Markdown 来源链接，消息下方展示编号**参考文章卡片**
- 支持对话历史、搜索、导出 Markdown、编辑上一条提问重发、重新生成、复制、停止生成
- 浮窗对话可无缝交接给全屏页面

### 工作流程

```text
用户提问（+ 可选引用文章 ID）
        │
        ▼
/api/chat ──► RAG 检索（pgvector / BM25 回退）
        │
        ├──► 引用文章上下文（最多 3 篇）
        ▼
智谱 GLM-4-Flash（流式输出、超时与限流）
        │
        ▼
流式回答 + X-Blog-Sources 响应头 → 参考文章卡片
```

---

## 后台工作台

`/admin` 下提供完整、统一的后台工作台，与前台共享品牌视觉。

| 路由 | 功能 |
| --- | --- |
| `/admin` | 控制台：文章 / 分类统计、快捷操作、最近文章 |
| `/admin/create` | 撰写新文章：Markdown 预览、插图、封面上传、AI 生成基本信息 |
| `/admin/articles` | 文章搜索、分类筛选、分页、编辑与删除 |
| `/admin/images` | 批量 / 拖拽上传、搜索、按用途筛选（封面、插图、头像、视差背景、未使用）、排序、预览、复制链接 / Markdown、带占用提示的安全删除 |
| `/admin/ai` | 查看 RAG 索引状态，一键重建全站知识库 |
| `/admin/settings` | 个人信息、品牌资源、主题、社交链接、功能开关、**开源项目**、SEO 与统计 |

### 后台细节

- **设置 → 开源项目**：搜索仓库、选择最多 12 个项目、调整顺序，也可以手动添加 `owner/repo`。配置保存在 Supabase Storage 的 JSON 文件中，无需数据库迁移
- **图片裁剪**：头像 `1:1`、OG 图 `1200:630`、视差背景按当前窗口比例匹配首页展示（桌面 450px / 窄屏 280px）
- **上传后自动保存**：裁剪完成即写入数据库，不必再手动点保存
- 设置页支持上传自定义站点 Logo / Favicon，留空时使用内置品牌标识

---

## 技术栈

| 层级 | 选型 |
| --- | --- |
| 框架 | Next.js 16（App Router、Turbopack）+ React 19 + TypeScript 5 |
| 样式 | Tailwind CSS 4 + 自定义 CSS 设计变量 |
| 数据与鉴权 | Supabase（PostgreSQL、Auth、Storage、RLS） |
| AI | ZhipuAI SDK — GLM-4-Flash 流式输出 + 可选 embeddings |
| 检索 | 混合 RAG：pgvector `match_article_chunks`，回退 PostgreSQL 关键词检索（BM25 风格） |
| Markdown | `react-markdown`、`remark-gfm`、`remark-breaks`、`remark-math`、`rehype-highlight`、`rehype-katex`、`rehype-slug`、`rehype-autolink-headings`、`rehype-raw`（仅文章） |
| 图表与公式 | Mermaid 12 + KaTeX |
| 图片 | `react-easy-crop`、浏览器端 Canvas 压缩、Supabase Storage、Next Image 优化 |
| 图标 | `react-icons` |
| 质量保障 | ESLint 10、TypeScript 类型检查、GitHub Actions CI |

---

## 架构设计

```mermaid
flowchart TB
  Reader[读者浏览器] --> Next[Next.js 16 App Router]
  Next --> RSC[Server Components 与流式 SSR]
  RSC --> Supabase[(Supabase Postgres / Auth / Storage)]
  RSC --> GitHub[GitHub API + Atom feed]

  Reader --> AI[Reality AI：浮窗 + 全屏]
  AI --> ChatAPI[/api/chat 流式接口/]
  ChatAPI --> RAG[RAG 检索：pgvector / BM25]
  ChatAPI --> Focus[引用文章上下文]
  RAG --> Supabase
  Focus --> Supabase
  ChatAPI --> Zhipu[智谱 GLM-4-Flash]

  Admin[后台 /admin] --> AdminAPI[已鉴权服务端接口]
  AdminAPI --> Supabase
  AdminAPI --> Zhipu
```

### 性能与质量说明

- 文章正文与首页区块使用 Server Components，仅在需要交互的地方保留客户端组件
- 封面与 Hero 使用响应式 `srcset`，只有首屏媒体才 eager 加载
- 滚动、视差、阅读进度与导航栏动画通过 `requestAnimationFrame` 直接更新 DOM，不触发 React 重渲染
- 已移除 `framer-motion`，保持客户端包精简
- AI 流式输出按约 55ms 合并更新，减少 Markdown 重复解析
- 图片上传前在浏览器端压缩，避免超过 Serverless 请求体限制

---

## 快速开始

### 环境要求

- Node.js **20.9+**
- 一个 Supabase 项目
- 智谱 AI API Key（用于 AI 聊天、AI 摘要、AI 元数据生成）

### 1. 克隆并安装

```bash
git clone https://github.com/xianshi3/Reality-Blog.git
cd Reality-Blog
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env.local
```

| 变量 | 是否必需 | 用途 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 必需 | Supabase 项目地址 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 必需 | 公开 anon key（受 RLS 约束） |
| `SUPABASE_SERVICE_ROLE_KEY` | 必需 | 仅服务端使用的写入、存储上传与 AI 能力 |
| `ADMIN_EMAIL` | 推荐 | 仅该邮箱可访问 `/admin` |
| `ZHIPU_API_KEY` | AI 功能需要 | Reality AI 聊天、AI 摘要、AI 元数据生成 |
| `EMBEDDING_API_KEY` / `EMBEDDING_MODEL` / `EMBEDDING_API_URL` | 可选 | 启用向量检索；不配置时使用关键词检索回退 |
| `EMBEDDING_DISABLED` | 可选 | 设为 `1` 显式禁用向量 |
| `GITHUB_TOKEN` | 可选 | 提高 GitHub API 限额，用于开源项目展示 |
| `NEXT_PUBLIC_SITE_URL` | 推荐 | 站点规范地址，用于 metadata、sitemap 与 robots |

### 3. 初始化数据库

1. 在 Supabase Storage 创建公开 bucket：**`article-images`**（文章图片、封面以及开源项目配置都会用到）
2. 在 Supabase SQL Editor 执行 [`schema.sql`](./schema.sql)
3. 按时间顺序执行 [`supabase/migrations`](./supabase/migrations) 中的迁移文件
4. 在 **Authentication → Users** 创建管理员用户，邮箱与 `ADMIN_EMAIL` 保持一致

### 4. 启动

```bash
npm run dev     # 开发环境（Turbopack）
npm run lint    # ESLint
npx tsc --noEmit
npm run build   # 生产构建
npm start       # 启动生产服务
```

### 一键部署

<a href="https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fxianshi3%2FReality-Blog&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY,ADMIN_EMAIL,ZHIPU_API_KEY,NEXT_PUBLIC_SITE_URL&project-name=reality-blog&demo-url=https%3A%2F%2Freality-blog.vercel.app&demo-title=Reality%20Blog&demo-description=A%20calm%2C%20editorial%20personal%20blog%20and%20AI%20reading%20companion"><img src="https://vercel.com/button" alt="Deploy with Vercel"></a>

---

## 数据库

[`schema.sql`](./schema.sql) 与迁移文件创建的核心数据表：

| 表 | 用途 |
| --- | --- |
| `articles` | 文章标题、日期、摘要、Markdown 正文、分类、标签、封面、点赞数、缓存的 `ai_summary` |
| `profile` | 单行站点配置：作者信息、社交链接、首页内容、主题、功能开关、SEO |
| `article_chunks` | RAG 文章分块，包含可选的 `embedding` 向量 |
| `rate_limits` | AI 接口的跨实例限流计数 |

### 迁移文件

| 文件 | 变更 |
| --- | --- |
| `20261212000000_profile_settings.sql` | 后台设置字段与默认值 |
| `20261218000000_rate_limit_cleanup.sql` | 限流表、检查函数与过期清理 |
| `20261218000100_ai_summary_column.sql` | AI 摘要缓存字段 |
| `20261218000200_rag_index.sql` | RAG 分块表、索引与 `match_article_chunks` 函数 |

> **提示：** 配置 `SUPABASE_ACCESS_TOKEN` 后，可运行 `scripts/apply-profile-settings.mjs` 通过 Supabase Management API 应用设置迁移。

---

## 项目结构

```text
reality-blog/
├─ src/
│  ├─ app/
│  │  ├─ page.tsx                  # 首页（瀑布流、视差、侧栏、开源项目）
│  │  ├─ article/[id]/             # 文章阅读页
│  │  ├─ category/                 # 分类归档与搜索
│  │  ├─ ai-chat/fullscreen/       # Reality AI 全屏阅读室
│  │  ├─ login/                    # 管理员登录
│  │  ├─ admin/                    # 控制台、写作、文章、图片、AI、设置
│  │  ├─ api/                      # chat、article、storage、profile 与后台接口
│  │  ├─ globals.css               # 全站设计变量与基础样式
│  │  ├─ layout.tsx / manifest.ts / sitemap.ts / robots.ts
│  │  └─ icon.svg / apple-icon.png / opengraph-image.png
│  ├─ components/
│  │  ├─ admin/MarkdownEditor.tsx  # Markdown 编辑、预览与插图
│  │  ├─ article/                  # 正文渲染、目录、标签、阅读进度
│  │  ├─ chat/                     # 悬浮窗与按需加载入口
│  │  ├─ common/                   # 侧栏工具、资料卡、图片加载等
│  │  ├─ github/                   # 开源项目展示
│  │  └─ layout/                   # 导航、页脚、视差、侧栏、开发日志
│  ├─ config/                      # 站点 URL、GitHub 配置与兜底
│  ├─ lib/                         # Supabase、RAG、AI、图片工具
│  └─ types/                       # 共享 TypeScript 类型
├─ docs/
│  ├─ brand/                       # 品牌套件：Logo、图标、海报、OG 源文件与说明
│  └─ screenshots/                 # README 展示截图
├─ public/
│  └─ brand/                       # 应用图标、maskable 图标与横向 Logo
├─ supabase/migrations/            # SQL 迁移
├─ scripts/                        # 维护脚本
├─ .github/                        # CI 与 Issue 模板
├─ schema.sql                      # 基础数据库结构
└─ README.md · README_ZH.md
```

---

## 品牌与设计

Reality Blog 的品牌标识是圆角方块中的几何 **R**。它的圆形字碗是一枚**镜片圆环**：既是对「观察现实」的隐喻，也呼应博客细看技术与世界的习惯。整体配色由 **Deep Ink** `#181A20`、**Warm Paper** `#F4F1EA`、**Mist Blue** `#4D637B` 与 **Glacier** `#9DB3C8` 构成。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/poster-dark.png">
    <img src="docs/brand/poster-light.png" alt="Reality Blog 品牌海报" width="200">
  </picture>
</p>

| 角色 | 色值 | 用途 |
| --- | --- | --- |
| Deep Ink | `#181A20` | 图标底色、字标、暗色表面 |
| Warm Paper | `#F4F1EA` | 图标中的字形、暖纸背景 |
| Mist Blue | `#4D637B` | 镜片圆环、`BLOG`、浅色界面强调色 |
| Glacier | `#9DB3C8` | 暗色表面上的镜片圆环与字标点缀 |

完整品牌套件（横向 Logo、独立标识、海报、OG 图、应用图标及可编辑的 Sigilgen 源文件）见 [`docs/brand`](./docs/brand/README.md)。

---

## 部署

推荐部署到 **Vercel**。项目默认区域为 `sin1`（新加坡），与 Supabase 数据库区域更近。

### 环境检查清单

- 在 **Project Settings → Environment Variables** 配置 `.env.example` 中的变量
- `NEXT_PUBLIC_SITE_URL` 使用规范地址 `https://www.your-domain.com`
- 首次部署前先执行数据库迁移
- 确认 `article-images` 公开 bucket 已创建

### 自定义域名

规范域名只在 [`src/config/site.ts`](./src/config/site.ts) 一处配置：

```ts
export const PRIMARY_HOST = "www.your-domain.com";
```

- 裸域会自动规范化为 `www`
- 访问裸域会 308 永久重定向到规范 `www` 域名
- `metadataBase`、Open Graph、`sitemap.xml` 与 `robots.txt` 使用同一来源

---

## 安全与可靠性

- 所有写接口在服务端校验 Supabase 会话；`ADMIN_EMAIL` 作为后台白名单
- service role key 只在服务端使用，绝不暴露给浏览器
- 上传按扩展名校验，并通过已鉴权的服务端接口完成
- AI 接口校验角色、长度与 `Content-Type`，并支持跨实例限流
- AI 聊天不渲染原始 HTML，Mermaid 使用 strict 模式，文章更新后自动失效旧摘要缓存
- GitHub 请求带超时与静态快照兜底，限流或离线时开发日志与项目展示仍可正常显示

---

## 参与贡献

欢迎提交 Issue、功能建议或 Pull Request。

- [贡献指南](./CONTRIBUTING.md)
- [行为准则](./CODE_OF_CONDUCT.md)
- [安全策略](./SECURITY.md)
- [Issue 模板](./.github/ISSUE_TEMPLATE)

如果这个项目对你有帮助，欢迎点一个 ⭐。

---

## 开源协议

基于 [MIT License](./LICENSE) 开源。

<p align="center">
  <sub>Built with Next.js, Supabase and Zhipu AI · Designed with care for reading.</sub>
</p>

<div align="center">

<a href="https://reality-blog.vercel.app">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/logo-dark.svg">
    <img src="public/brand/logo-light.svg" alt="Reality Blog" width="360">
  </picture>
</a>

<p><strong>A calm, editorial personal blog and AI reading companion.</strong><br>
Write in Markdown, publish from a full admin studio, and let readers ask <em>Reality AI</em> questions grounded in your own articles.</p>

<p>
  <strong>English</strong> · <a href="README_ZH.md">简体中文</a>
</p>

<p>
  <a href="https://reality-blog.vercel.app"><img alt="Live Demo" src="https://img.shields.io/badge/Live%20Demo-reality--blog.vercel.app-4D637B?style=flat-square&logo=vercel&logoColor=white"></a>
  <a href="https://github.com/xianshi3/Reality-Blog/releases"><img alt="Release" src="https://img.shields.io/github/v/release/xianshi3/Reality-Blog?style=flat-square&color=4D637B"></a>
  <a href="https://github.com/xianshi3/Reality-Blog/actions"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/xianshi3/Reality-Blog/ci.yml?style=flat-square"></a>
  <a href="./LICENSE"><img alt="License" src="https://img.shields.io/github/license/xianshi3/Reality-Blog?style=flat-square&color=4D637B"></a>
</p>

<p>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-181A20?style=flat-square&logo=nextdotjs&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-181A20?style=flat-square&logo=react&logoColor=white">
  <img alt="TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-181A20?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres%20%7C%20Auth%20%7C%20Storage-4D637B?style=flat-square&logo=supabase&logoColor=white">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind%20CSS-4-181A20?style=flat-square&logo=tailwindcss&logoColor=white">
  <img alt="Zhipu AI" src="https://img.shields.io/badge/Zhipu%20AI-GLM--4--Flash-4D637B?style=flat-square">
</p>

</div>

---

## Screenshots

<table>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/home-light.jpg" alt="Reality Blog homepage in light theme" width="100%">
  <br><sub><b>Home — light</b> · parallax hero, natural-ratio masonry cards, profile &amp; blog tools</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/home-dark.jpg" alt="Reality Blog homepage in dark theme" width="100%">
  <br><sub><b>Home — dark</b> · the same editorial layout in a calm ink-black palette</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/article.jpg" alt="Article reading page" width="100%">
  <br><sub><b>Article</b> · Markdown reading, table of contents, reading progress, code &amp; diagrams</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/ai-chat.jpg" alt="Reality AI full-screen chat with article context" width="100%">
  <br><sub><b>Reality AI</b> · full-screen chat grounded in selected blog articles</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/admin-editor.jpg" alt="Article editor with Markdown preview" width="100%">
  <br><sub><b>Admin — write &amp; preview</b> · live Markdown preview, cover upload &amp; AI metadata</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/admin-images.jpg" alt="Admin image library" width="100%">
  <br><sub><b>Admin — image library</b> · usage detection, search, filters, multi-upload &amp; preview</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/admin-dashboard.jpg" alt="Admin dashboard" width="100%">
  <br><sub><b>Admin — dashboard</b> · calm overview of articles, categories &amp; quick actions</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/category.jpg" alt="Category archive page" width="100%">
  <br><sub><b>Category archive</b> · search, tag filtering &amp; editorial article cards</sub>
</td>
</tr>
</table>

---

## Contents

[Screenshots](#screenshots) · [Features](#features) · [Reality AI](#reality-ai) · [Admin Studio](#admin-studio) · [Tech Stack](#tech-stack) · [Architecture](#architecture) · [Quick Start](#quick-start) · [Database](#database) · [Project Structure](#project-structure) · [Brand & Design](#brand--design) · [Deployment](#deployment) · [License](#license)

---

## Features

### Writing & Publishing

- **Markdown studio** with toolbar, live preview, character count and reading-time estimate
- **Insert images anywhere**: upload from your computer, choose from the media library, or paste / drag images directly into the editor
- **AI metadata generation**: reads the current draft and fills title (when empty), summary, category and tags
- **Cover image upload** with automatic client-side compression before upload
- Full draft control over publish date, category, tags and summary

### Reading Experience

- **Parallax hero** with a custom cropped image that matches the displayed desktop ratio; lighter gradient overlay and smooth mouse enter/leave easing
- **Xiaohongshu-style masonry** homepage with up to two columns, natural image ratios and zero cropping of covers
- **Sidebar hub**: profile card, plus a single tabbed card for **Tech Stack / Search / Tags**
- **Blog Development Log**: recent commits from this repository presented as a clean editorial list with inferred commit types and readable merge messages
- **Open-source showcase**: pick and order which GitHub repositories appear on the homepage from the admin panel
- Article page with **table of contents**, reading progress, like button, AI one-line summary, code highlighting, KaTeX, Mermaid diagrams and lazy-loaded images
- Category archive with live search and tag filters
- **Light / dark theme** with system preference detection and no flash of incorrect theme

### Design System

- A restrained **Ink Gray + Mist Blue** palette built on shared CSS tokens
- Brand identity: a geometric **R in a lens ring** — an app tile that stays sharp, flat and editorial
- Typography: Space Grotesk for display titles, Geist for UI and body, Geist Mono for code
- Subtle rAF-driven motion; no animation library required
- Fully responsive layouts for desktop, tablet and mobile

### Engineering Highlights

- **Next.js 16 App Router** with React Server Components, streaming SSR and Turbopack
- **Responsive images** via `srcset` + `sizes`, served through Next Image optimization (WebP)
- **RAG-powered answers** with hybrid retrieval (pgvector when configured, PostgreSQL keyword retrieval fallback)
- **Server-side AI safety**: streaming chat API, rate limiting, timeouts, no raw HTML rendering in chat, Mermaid strict mode
- **Supabase** for PostgreSQL, Auth, Storage and RLS; admin writes go through authenticated server routes with the service role key
- **Zero-config GitHub fallbacks**: API rate limits or offline networks never blank the changelog or project cards

---

## Reality AI

Reality AI is built to feel like part of the blog — not a generic chatbot bolted on top.

### Two modes, one assistant

- **Floating widget** on every page. The chat bundle is loaded lazily only when opened, keeping initial page JS small
- **Full-screen reading room** at `/ai-chat/fullscreen`, styled as a calm editorial workspace matching the blog theme

### Blog-aware interaction

- Browse your **article library** in the right panel; select up to **3 articles** as focused context for your question
- When articles are referenced, the welcome screen adapts with targeted prompts such as *“Summarize this article”*, *“Extract the key points”* or *“Who is this article for?”*
- The backend injects selected articles (title, summary and excerpt) into the model context together with retrieved RAG chunks
- Answers stream in real time, cite sources with Markdown links, and display numbered **reference cards** below the message
- Conversation history, search, export to Markdown, editing a previous question, retry, copy and stop generation are all supported
- Floating-chat conversations hand off seamlessly to the full-screen view

### Under the hood

```text
User question (+ optional focused article IDs)
        │
        ▼
/api/chat ──► RAG retrieval (pgvector / BM25 fallback)
        │
        ├──► Focused article context (up to 3 posts)
        ▼
Zhipu GLM-4-Flash (streaming, timeout & rate limits)
        │
        ▼
Streamed answer + X-Blog-Sources header → citation cards
```

---

## Admin Studio

A complete, cohesive admin panel under `/admin`, using the same brand tokens as the public site.

| Route | What you can do |
| --- | --- |
| `/admin` | Dashboard: article/category stats, quick actions, recent articles |
| `/admin/create` | Write with Markdown preview, insert images, upload cover, generate metadata with AI |
| `/admin/articles` | Search, filter by category, paginate, edit or delete articles |
| `/admin/images` | Multi-upload / drag-drop upload, search, filter by usage (cover, inline, avatar, parallax, unused), sort, preview, copy URL or Markdown, safe delete with usage warnings |
| `/admin/ai` | Inspect RAG index status and rebuild the whole knowledge base with one click |
| `/admin/settings` | Profile, brand assets, theme, social links, feature toggles, **Open-source projects**, SEO & analytics |

### Admin details

- **Settings → Open-source projects**: search repositories, select up to 12 projects, reorder them, or add `owner/repo` manually. Selection is stored in Supabase Storage as a lightweight JSON config — no migration required
- **Image cropping** matches the page context: avatar `1:1`, OG image `1200:630`, and parallax background uses the current viewport ratio (450px desktop / 280px mobile)
- **Uploads auto-save** immediately after cropping so the site reflects changes right away
- **Custom logo / favicon** can be uploaded in Settings; empty values fall back to the built-in brand mark

---

## Tech Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack) + React 19 + TypeScript 5 |
| Styling | Tailwind CSS 4 + custom CSS design tokens |
| Database & Auth | Supabase (PostgreSQL, Auth, Storage, RLS) |
| AI | ZhipuAI SDK — GLM-4-Flash streaming + optional embeddings |
| Retrieval | Hybrid RAG: pgvector `match_article_chunks` when available, PostgreSQL keyword retrieval (BM25-style) fallback |
| Markdown | `react-markdown`, `remark-gfm`, `remark-breaks`, `remark-math`, `rehype-highlight`, `rehype-katex`, `rehype-slug`, `rehype-autolink-headings`, `rehype-raw` (articles only) |
| Diagrams & math | Mermaid 12 + KaTeX |
| Images | `react-easy-crop`, client-side canvas compression, Supabase Storage, Next Image optimization |
| Icons | `react-icons` (Feather / Font Awesome 6 / Material / etc.) |
| Quality | ESLint 10, TypeScript strict checks, GitHub Actions CI |

---

## Architecture

```mermaid
flowchart TB
  Reader[Reader browser] --> Next[Next.js 16 App Router]
  Next --> RSC[Server Components & streaming SSR]
  RSC --> Supabase[(Supabase Postgres / Auth / Storage)]
  RSC --> GitHub[GitHub API + Atom feed]

  Reader --> AI[Reality AI: floating + full-screen]
  AI --> ChatAPI[/api/chat streaming/]
  ChatAPI --> RAG[RAG retrieval: pgvector / BM25]
  ChatAPI --> Focus[Referenced article context]
  RAG --> Supabase
  Focus --> Supabase
  ChatAPI --> Zhipu[Zhipu GLM-4-Flash]

  Admin[Admin studio /admin] --> AdminAPI[Authenticated server routes]
  AdminAPI --> Supabase
  AdminAPI --> Zhipu
```

### Performance & quality notes

- Server Components for article content and homepage sections; lazy client islands only where interaction is needed
- Responsive `srcset` for covers and hero image; eager loading only for above-the-fold media
- Scroll, parallax, reading progress and navbar animations update DOM directly via `requestAnimationFrame` instead of re-rendering React trees
- `framer-motion` was removed to keep the client bundle lean
- Streaming chat updates are throttled and rendered with a lightweight Markdown pipeline
- Image uploads are compressed in the browser before reaching the serverless upload limit

---

## Quick Start

### Requirements

- Node.js **20.9+**
- A Supabase project
- A ZhipuAI API key (for AI chat / summary / metadata features)

### 1. Clone & install

```bash
git clone https://github.com/xianshi3/Reality-Blog.git
cd Reality-Blog
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public anon key (read-only in practice via RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only writes, storage uploads, AI features |
| `ADMIN_EMAIL` | Recommended | Only this email can access `/admin` |
| `ZHIPU_API_KEY` | For AI | Reality AI chat, AI summaries, AI article metadata |
| `EMBEDDING_API_KEY` / `EMBEDDING_MODEL` / `EMBEDDING_API_URL` | Optional | Enable vector retrieval; otherwise keyword retrieval is used |
| `EMBEDDING_DISABLED` | Optional | Set to `1` to disable embeddings explicitly |
| `GITHUB_TOKEN` | Optional | Higher GitHub API rate limit for showcase projects |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical URL for metadata, sitemap and robots |

### 3. Set up the database

1. Create a public Supabase Storage bucket named **`article-images`** (used for article images, covers and the open-source project config).
2. Run [`schema.sql`](./schema.sql) in the Supabase SQL Editor.
3. Run the files in [`supabase/migrations`](./supabase/migrations) in chronological order.
4. Create your admin user in **Authentication → Users** with the same email as `ADMIN_EMAIL`.

### 4. Run

```bash
npm run dev     # development (Turbopack)
npm run lint    # ESLint
npx tsc --noEmit
npm run build   # production build
npm start       # serve production build
```

### One-click deploy

<a href="https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fxianshi3%2FReality-Blog&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY,ADMIN_EMAIL,ZHIPU_API_KEY,NEXT_PUBLIC_SITE_URL&project-name=reality-blog&demo-url=https%3A%2F%2Freality-blog.vercel.app&demo-title=Reality%20Blog&demo-description=A%20calm%2C%20editorial%20personal%20blog%20and%20AI%20reading%20companion"><img src="https://vercel.com/button" alt="Deploy with Vercel"></a>

---

## Database

Core tables created by [`schema.sql`](./schema.sql) and migrations:

| Table | Purpose |
| --- | --- |
| `articles` | Article title, date, summary, Markdown content, category, tags, cover URL, likes, cached `ai_summary` |
| `profile` | Single-row site configuration: author info, social links, homepage content, theme, feature switches, SEO |
| `article_chunks` | RAG chunks per article, with optional `embedding` vectors |
| `rate_limits` | Cross-instance rate-limit counters for AI endpoints |

### Migrations

| File | Change |
| --- | --- |
| `20261212000000_profile_settings.sql` | Profile settings columns and defaults |
| `20261218000000_rate_limit_cleanup.sql` | Rate-limit table, check function and cleanup |
| `20261218000100_ai_summary_column.sql` | Cached AI summary column |
| `20261218000200_rag_index.sql` | RAG chunks table, indexes and `match_article_chunks` function |

> **Tip:** `scripts/apply-profile-settings.mjs` can apply the profile migration through the Supabase Management API when `SUPABASE_ACCESS_TOKEN` is available.

---

## Project Structure

```text
reality-blog/
├─ src/
│  ├─ app/
│  │  ├─ page.tsx                  # Homepage (masonry, hero, sidebars, GitHub showcase)
│  │  ├─ article/[id]/             # Article reading page
│  │  ├─ category/                 # Category archive & search
│  │  ├─ ai-chat/fullscreen/       # Reality AI reading room
│  │  ├─ login/                    # Admin sign-in
│  │  ├─ admin/                    # Dashboard, editor, articles, images, AI, settings
│  │  ├─ api/                      # chat, article, storage, profile, admin routes
│  │  ├─ globals.css               # Site-wide design tokens & base styles
│  │  ├─ layout.tsx / manifest.ts / sitemap.ts / robots.ts
│  │  └─ icon.svg / apple-icon.png / opengraph-image.png
│  ├─ components/
│  │  ├─ admin/MarkdownEditor.tsx  # Markdown editor with preview & image insertion
│  │  ├─ article/                  # Article content, TOC, tags, reading progress
│  │  ├─ chat/                     # Floating widget + lazy loader
│  │  ├─ common/                   # Sidebar tools, profile card, image loader, etc.
│  │  ├─ github/                   # Open-source project showcase
│  │  └─ layout/                   # Navbar, footer, hero, sidebars, changelog
│  ├─ config/                      # Site URL, GitHub settings & fallbacks
│  ├─ lib/                         # Supabase, RAG, AI helpers, image utils
│  └─ types/                       # Shared TypeScript types
├─ docs/
│  ├─ brand/                       # Brand kit: logo, mark, poster, OG sources & guide
│  └─ screenshots/                 # Product screenshots used in READMEs
├─ public/
│  └─ brand/                       # App icons, maskable icons & horizontal logos
├─ supabase/migrations/            # SQL migrations
├─ scripts/                        # Maintenance helpers
├─ .github/                        # CI workflow & issue templates
├─ schema.sql                      # Base database schema
└─ README.md · README_ZH.md
```

---

## Brand & Design

The Reality Blog identity is a constructed geometric **R** inside a rounded app tile. Its circular bowl is a **lens ring**: a quiet nod to *reality* as what we observe, and to looking closely at technology. The system pairs **Deep Ink** `#181A20` and **Warm Paper** `#F4F1EA` with **Mist Blue** `#4D637B` and **Glacier** `#9DB3C8`.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/poster-dark.png">
    <img src="docs/brand/poster-light.png" alt="Reality Blog brand poster" width="200">
  </picture>
</p>

| Role | Hex | Usage |
| --- | --- | --- |
| Deep Ink | `#181A20` | Tile fill, wordmark, dark surfaces |
| Warm Paper | `#F4F1EA` | Glyph on tile, paper background fields |
| Mist Blue | `#4D637B` | Lens ring, `BLOG`, accents on light surfaces |
| Glacier | `#9DB3C8` | Lens ring & wordmark accent on dark surfaces |

The full brand kit — logo lockups, marks, posters, OG card, app icons and editable Sigilgen scene files — lives in [`docs/brand`](./docs/brand/README.md).

---

## Deployment

**Vercel** is recommended. The project is tuned for the `sin1` (Singapore) region, close to the Supabase database.

### Environment checklist

- Add all variables from `.env.example` in **Project Settings → Environment Variables**
- `NEXT_PUBLIC_SITE_URL` should be your canonical `https://www.your-domain.com`
- Run migrations in Supabase before your first deploy
- Ensure the `article-images` storage bucket exists and is public

### Custom domain

The canonical host is configured in one place: [`src/config/site.ts`](./src/config/site.ts).

```ts
export const PRIMARY_HOST = "www.your-domain.com";
```

- Bare domains are automatically normalized to `www`
- Requests to the bare domain are 308-redirected to the canonical `www` host
- `metadataBase`, Open Graph URLs, `sitemap.xml` and `robots.txt` all use the same source

---

## Security & Reliability

- All write APIs verify the Supabase session server-side; `ADMIN_EMAIL` acts as an allowlist
- The service role key is only used server-side — never exposed to the browser
- Uploads are validated by extension and routed through an authenticated server endpoint
- AI endpoints validate roles, lengths and `Content-Type`; requests are rate-limited across instances
- AI chat disables raw HTML rendering, Mermaid runs in strict mode, and article summaries are invalidated when the article changes
- External GitHub calls time out quickly and fall back to static snapshots so changelog / showcase cards stay online

---

## Contributing

Contributions, issues and feature ideas are welcome.

- [Contributing guide](./CONTRIBUTING.md)
- [Code of conduct](./CODE_OF_CONDUCT.md)
- [Security policy](./SECURITY.md)
- [Issue templates](./.github/ISSUE_TEMPLATE)

If this project helped you, consider giving it a ⭐.

---

## License

Released under the [MIT License](./LICENSE).

<p align="center">
  <sub>Built with Next.js, Supabase and Zhipu AI · Designed with care for reading.</sub>
</p>

import Link from 'next/link';
import { Suspense } from 'react';
import Header from '@/components/layout/Header';
import MainContent from '@/components/common/MainContent';
import LeftSidebar from '@/components/layout/LeftSidebar';
import RightSidebar from '@/components/layout/RightSidebar';
import Footer from '@/components/layout/Footer';
import ErrorDisplay from '@/components/common/ErrorDisplay';
import AIChat from '@/components/chat/DynamicAIChat';
import GitHubProjects, { GitHubProjectsSkeleton } from '@/components/github/GitHubProjects';
import { createPublicServerSupabase } from '@/lib/supabaseServer';
import { getProfile } from '@/lib/getProfile';
import { parseTags } from '@/lib/parseTags';
import { normalizePageSize } from '@/types/profile';
import type { Article } from '@/types/article';

async function loadHomeData(page: number, pageSize: number) {
  try {
    const supabase = createPublicServerSupabase();
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, error, status, count } = await supabase
      .from('articles')
      .select('id,title,date,category,summary,tags,image_url,likes', { count: 'exact' })
      .order('date', { ascending: false })
      .range(from, to);

    if (error) {
      return { ok: false as const, status, message: error.message };
    }

    return { ok: true as const, articlesRaw: data ?? [], count };
  } catch (error) {
    return {
      ok: false as const,
      status: 500,
      message: error instanceof Error ? error.message : '无法加载文章数据，请稍后重试。',
    };
  }
}

function getPageHref(page: number): string {
  return page <= 1 ? '/' : `/page/${page}`;
}

interface HomePageContentProps {
  page?: number;
}

/**
 * 博客首页内容（公开、可静态生成 / ISR）
 *
 * 首页第一页由 app/page.tsx 预渲染，后续分页由 app/page/[page]/page.tsx 按需生成。
 * 读取数据使用不带 cookies 的公共 Supabase 客户端，避免整页退化为动态 SSR。
 */
export default async function HomePageContent({ page = 1 }: HomePageContentProps) {
  // 站点设置（React cache 去重，layout 中已读过时不会重复查询）
  const profile = await getProfile();
  const pageSize = normalizePageSize(profile.articles_per_page);

  const result = await loadHomeData(page, pageSize);
  if (!result.ok) {
    return <ErrorDisplay status={result.status} message={result.message} />;
  }

  const { articlesRaw, count } = result;

  // 格式化文章数据，附加链接，转换 tags
  const articles: Article[] = articlesRaw.map((item) => ({
    ...item,
    link: `/article/${item.id}`,
    tags: parseTags(item.tags),
  }));

  // 计算总页数
  let totalPages = Math.ceil((count ?? 0) / pageSize);
  if (count === null && articles.length > 0) {
    totalPages = Math.ceil(articles.length / pageSize);
  }

  return (
    <div className="home-container">
      {/* 顶部导航栏 */}
      <Header
        siteTitle={profile.site_title}
        siteLogo={profile.site_logo}
        parallaxImage={profile.parallax_image_url || "/parallax-bg.png"}
        parallaxTitle={profile.parallax_title ?? ""}
        parallaxSubtitle={profile.parallax_subtitle ?? ""}
        showAIChat={profile.enable_ai_chat}
      />

      {/* 主体区域：桌面端为「左侧栏 + 文章 + 右侧栏」三栏并排；
          xl 以下通过 order 调整为「文章 → 左侧栏 → 右侧栏」纵向堆叠 */}
      <main className="container-home">
        {/* 更新日志依赖 GitHub API，放进 Suspense，避免拖住文章列表首屏 */}
        <Suspense
          fallback={
            <div className="order-2 xl:order-none w-full xl:w-60 2xl:w-64 flex-shrink-0">
              <div className="h-44 w-full animate-pulse rounded-2xl bg-white/70 dark:bg-[#23272f]" />
            </div>
          }
        >
          <LeftSidebar className="order-2 xl:order-none" />
        </Suspense>
        <MainContent
          className="order-1 xl:order-none flex-1 min-w-0"
          articles={articles}
          currentPage={page}
          showAISummary={profile.enable_ai_summary}
          authorName={profile.name}
          authorAvatar={profile.avatar_url}
        />
        <RightSidebar
          className="order-3 xl:order-none"
          articles={articles}
          showAuthorCard={profile.show_author_card}
          profile={profile}
          articleCount={count ?? articles.length}
        />
      </main>

      {/* 分页 - 居中显示 */}
      {totalPages > 1 && (
        <nav aria-label="分页导航" className="pagination" style={{ marginTop: 0, marginBottom: '3rem' }}>
          {page > 1 && (
            <Link href={getPageHref(page - 1)} prefetch={false}>上一页</Link>
          )}
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              href={getPageHref(p)}
              prefetch={false}
              className={p === page ? "active" : ""}
              aria-current={p === page ? "page" : undefined}
            >
              {p}
            </Link>
          ))}
          {page < totalPages && (
            <Link href={getPageHref(page + 1)} prefetch={false}>下一页</Link>
          )}
        </nav>
      )}

      {/* 底部固定 AI 聊天组件 */}
      {profile.enable_ai_chat && <AIChat />}

      {/* GitHub 开源项目展示（独立流式渲染，不阻塞主体内容） */}
      {profile.enable_github_projects && (
        <Suspense fallback={<GitHubProjectsSkeleton />}>
          <GitHubProjects />
        </Suspense>
      )}

      {/* 页面底部 Footer */}
      <Footer currentYear={new Date().getFullYear()} siteTitle={profile.site_title} />
    </div>
  );
}

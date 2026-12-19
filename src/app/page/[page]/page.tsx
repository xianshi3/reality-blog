import { notFound, permanentRedirect } from 'next/navigation';
import HomePageContent from '@/components/home/HomePageContent';
import { getProfile } from '@/lib/getProfile';
import { createPublicServerSupabase } from '@/lib/supabaseServer';
import { normalizePageSize } from '@/types/profile';

// 首页分页独立成路由，避免第一页因为读取 searchParams 而退化为动态 SSR。
export const revalidate = 300;

// 构建时预渲染现有分页；新增分页首次访问时按需生成并缓存
export async function generateStaticParams() {
  try {
    const supabase = createPublicServerSupabase();
    const [{ count }, profile] = await Promise.all([
      supabase.from('articles').select('id', { count: 'exact', head: true }),
      getProfile(),
    ]);
    const pageSize = normalizePageSize(profile.articles_per_page);
    const totalPages = Math.ceil((count ?? 0) / pageSize);
    return Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => ({
      page: String(index + 2),
    }));
  } catch {
    return [];
  }
}

export default async function HomePaginatedPage({
  params,
}: {
  params: Promise<{ page: string }>;
}) {
  const { page: rawPage } = await params;

  if (!/^\d+$/.test(rawPage)) {
    notFound();
  }

  const page = Number(rawPage);
  if (!Number.isSafeInteger(page) || page < 1) {
    notFound();
  }

  if (page === 1) {
    permanentRedirect('/');
  }

  return <HomePageContent page={page} />;
}

import { Suspense } from "react";
import type { Article } from "@/types/article";
import CategoryPageClient from "./CategoryPageClient";
import CategoryLoading from "./loading";
import { createPublicServerSupabase } from "@/lib/supabaseServer";
import { getProfile } from "@/lib/getProfile";
import { parseTags } from "@/lib/parseTags";

// 分类页为公开只读页面，使用 ISR 边缘缓存；后台保存内容时按需刷新
export const revalidate = 300;

async function loadArticles() {
  const supabase = createPublicServerSupabase();
  return supabase
    .from("articles")
    .select("id,title,date,category,summary,tags,image_url");
}

export default async function CategoryPage() {
  const profile = await getProfile();
  const result = await loadArticles().catch((error: unknown) => ({
    error: {
      message: error instanceof Error ? error.message : "无法加载文章数据",
    },
    data: null,
  }));

  if (result.error || !result.data) {
    return (
      <div className="text-center mt-10 text-red-500">
        无法加载文章数据，请稍后重试。
      </div>
    );
  }

  const articles: Article[] = result.data.map((item) => ({
    ...item,
    link: `/article/${item.id}`,
    tags: parseTags(item.tags),
  }));

  return (
    <Suspense fallback={<CategoryLoading />}>
      <CategoryPageClient
        articles={articles}
        brandTitle={profile.site_title}
        brandLogo={profile.site_logo}
        showAIChat={profile.enable_ai_chat}
      />
    </Suspense>
  );
}

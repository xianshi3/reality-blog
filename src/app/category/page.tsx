import type { Article } from "@/types/article";
import CategoryPageClient from "./CategoryPageClient";
import { createServerSupabase } from "@/lib/supabaseServer";
import { getProfile } from "@/lib/getProfile";
import { parseTags } from "@/lib/parseTags";

export default async function CategoryPage() {
  const supabase = await createServerSupabase();
  const profile = await getProfile();

  // 分类页只需要卡片字段，不查询/传输完整正文
  const { data, error } = await supabase
    .from("articles")
    .select("id,title,date,category,summary,tags,image_url");

  if (error || !data) {
    return (
      <div className="text-center mt-10 text-red-500">
        无法加载文章数据，请稍后重试。
      </div>
    );
  }

  const articles: Article[] = data.map((item) => ({
    ...item,
    link: `/article/${item.id}`,
    tags: parseTags(item.tags),
  }));

  return (
    <CategoryPageClient
      articles={articles}
      brandTitle={profile.site_title}
      brandLogo={profile.site_logo}
      showAIChat={profile.enable_ai_chat}
    />
  );
}

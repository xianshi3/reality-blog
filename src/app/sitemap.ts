import type { MetadataRoute } from "next";
import { createPublicServerSupabase } from "@/lib/supabaseServer";
import { siteUrl } from "@/config/site";

// sitemap 使用静态缓存，每小时续期；后台更新内容时会一并刷新
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: siteUrl, lastModified: new Date() },
    { url: `${siteUrl}/category`, lastModified: new Date() },
  ];

  try {
    const supabase = createPublicServerSupabase();
    const { data } = await supabase
      .from("articles")
      .select("id, date, category")
      .order("date", { ascending: false });

    const articleRoutes: MetadataRoute.Sitemap = (data ?? []).map((a) => ({
      url: `${siteUrl}/article/${a.id}`,
      lastModified: a.date ?? new Date(),
    }));

    const categories = Array.from(
      new Set((data ?? []).map((a) => a.category).filter(Boolean))
    ) as string[];
    const categoryRoutes: MetadataRoute.Sitemap = categories.map((c) => ({
      url: `${siteUrl}/category?category=${encodeURIComponent(c)}`,
      lastModified: new Date(),
    }));

    return [...staticRoutes, ...articleRoutes, ...categoryRoutes];
  } catch {
    return staticRoutes;
  }
}

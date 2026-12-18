import { NextResponse } from "next/server";
import { createServerSupabaseAdmin, requireUser } from "@/lib/supabaseServer";

export const dynamic = "force-dynamic";

const BUCKET = "article-images";
const IMAGE_FILE_PATTERN = /\.(jpg|jpeg|png|webp|gif)$/i;

type ImageUsage = "avatar" | "parallax" | "cover" | "content";
type ArticleUsageKind = "cover" | "content";

interface ArticleRef {
  id: string;
  title: string;
}

interface UsedInArticle extends ArticleRef {
  kind: ArticleUsageKind;
}

function extractFilename(url?: string | null): string | null {
  if (!url) return null;
  const clean = url.split("?")[0].split("#")[0];
  const last = clean.split("/").pop();
  return last || null;
}

/**
 * 后台图片管理 / 编辑器图库数据：
 * - 列出 article-images 桶中的图片（利用存储元数据，不再对每张图发 HEAD 请求）
 * - 同时返回每张图的使用情况：头像、视差背景、文章封面、文章正文插图
 */
export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  try {
    const supabase = createServerSupabaseAdmin();

    const [filesResult, articlesResult, profileResult] = await Promise.all([
      supabase.storage
        .from(BUCKET)
        .list("", {
          limit: 1000,
          offset: 0,
          sortBy: { column: "created_at", order: "desc" },
        }),
      supabase.from("articles").select("id,title,image_url,content"),
      supabase
        .from("profile")
        .select("avatar_url,parallax_image_url")
        .eq("id", 1)
        .maybeSingle(),
    ]);

    if (filesResult.error) throw filesResult.error;

    const files = (filesResult.data ?? []).filter((item) =>
      IMAGE_FILE_PATTERN.test(item.name)
    );
    const articles = (articlesResult.data ?? []) as Array<{
      id: string;
      title: string;
      image_url: string | null;
      content: string | null;
    }>;
    const profile = profileResult.data as {
      avatar_url?: string | null;
      parallax_image_url?: string | null;
    } | null;

    const avatarName = extractFilename(profile?.avatar_url);
    const parallaxName = extractFilename(profile?.parallax_image_url);

    const articleContents = articles
      .filter((article) => typeof article.content === "string" && article.content.length > 0)
      .map((article) => ({
        id: article.id,
        title: article.title,
        content: article.content as string,
      }));

    const images = files.map((file) => {
      const meta = file.metadata as
        | { size?: number; contentLength?: number; mimetype?: string }
        | null
        | undefined;
      const size =
        typeof meta?.size === "number"
          ? meta.size
          : typeof meta?.contentLength === "number"
            ? meta.contentLength
            : null;

      const usages: ImageUsage[] = [];
      const usedIn: UsedInArticle[] = [];

      if (avatarName && file.name === avatarName) usages.push("avatar");
      if (parallaxName && file.name === parallaxName) usages.push("parallax");

      const coverArticles = articles.filter(
        (article) => extractFilename(article.image_url) === file.name
      );
      if (coverArticles.length > 0) {
        usages.push("cover");
        for (const article of coverArticles) {
          usedIn.push({ id: article.id, title: article.title, kind: "cover" });
        }
      }

      for (const article of articleContents) {
        if (article.content.includes(file.name)) {
          if (!usages.includes("content")) usages.push("content");
          usedIn.push({ id: article.id, title: article.title, kind: "content" });
        }
      }

      const { data: urlData } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(file.name);

      return {
        name: file.name,
        url: urlData.publicUrl,
        size,
        createdAt: file.created_at ?? file.updated_at ?? null,
        usages,
        usedIn,
      };
    });

    return NextResponse.json({ images });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "加载图片列表失败",
      },
      { status: 500 }
    );
  }
}

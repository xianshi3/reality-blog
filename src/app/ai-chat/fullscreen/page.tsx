import { redirect } from "next/navigation";
import { getProfile } from "@/lib/getProfile";
import { createPublicServerSupabase } from "@/lib/supabaseServer";
import { parseTags } from "@/lib/parseTags";
import type { ChatArticle } from "@/types/message";
import FullscreenChat from "./ChatClient";

export const metadata = {
  title: "Reality AI",
};

// 预取的文章列表使用 ISR，避免每次进入 AI 聊天页都查询数据库
export const revalidate = 300;

/**
 * 全屏 AI 聊天页（独立于前台导航栏）
 * 后台关闭「AI 聊天」功能时直接重定向回首页；
 * 服务端预取轻量文章列表，供「文章库 / 引用文章」交互使用。
 */
export default async function FullscreenChatPage() {
  const profile = await getProfile();
  if (!profile.enable_ai_chat) {
    redirect("/");
  }

  let initialArticles: ChatArticle[] = [];
  try {
    const supabase = createPublicServerSupabase();
    const { data } = await supabase
      .from("articles")
      .select("id,title,summary,category,date,tags")
      .order("date", { ascending: false })
      .limit(80);

    if (Array.isArray(data)) {
      initialArticles = data
        .map((row) => {
          const item = row as {
            id?: unknown;
            title?: unknown;
            summary?: unknown;
            category?: unknown;
            date?: unknown;
            tags?: unknown;
          };
          return {
            id: typeof item.id === "string" ? item.id : "",
            title: typeof item.title === "string" ? item.title : "",
            summary: typeof item.summary === "string" ? item.summary : "",
            category: typeof item.category === "string" ? item.category : "",
            date: typeof item.date === "string" ? item.date : "",
            tags: parseTags(item.tags as string[] | string | undefined),
          };
        })
        .filter((article) => article.id && article.title);
    }
  } catch {
    initialArticles = [];
  }

  return <FullscreenChat initialArticles={initialArticles} />;
}

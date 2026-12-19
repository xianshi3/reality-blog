import { revalidatePath } from "next/cache";

function safeRevalidate(path: string, type?: "page" | "layout") {
  try {
    if (type) {
      revalidatePath(path, type);
    } else {
      revalidatePath(path);
    }
  } catch (error) {
    console.warn(`[revalidate] ${path} failed:`, error);
  }
}

/** 刷新首页与所有分页页面 */
export function revalidateHomePages() {
  safeRevalidate("/");
  safeRevalidate("/page/[page]", "page");
}

/** 文章新增/修改/删除后，刷新所有可能受影响的公开页面 */
export function revalidateArticlePages(articleId?: string) {
  revalidateHomePages();
  safeRevalidate("/category");
  safeRevalidate("/ai-chat/fullscreen");
  safeRevalidate("/sitemap.xml");
  safeRevalidate("/article/[id]", "page");
  if (articleId) {
    safeRevalidate(`/article/${articleId}`);
  }
}

/** 站点资料 / 布局设置变化时，刷新整站公开页面 */
export function revalidateSitePages() {
  safeRevalidate("/", "layout");
  safeRevalidate("/sitemap.xml");
}

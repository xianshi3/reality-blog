/**
 * 把 Supabase Storage 的公开图片地址转换为 Next.js 图片优化地址。
 *
 * 首页封面原图常有 1MB 以上，而卡片实际显示宽度只有几百像素。
 * 经 /_next/image 处理后可返回 WebP/AVIF 并按宽度缩小，显著减少传输体积。
 * 非 Supabase 图片保持原地址，避免触发 remotePatterns 限制。
 */
export function getOptimizedImageSrc(
  src: string,
  width: number,
  quality = 75
): string {
  if (!src || src.startsWith("data:") || src.startsWith("blob:")) return src;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return src;

  try {
    const imageUrl = new URL(src);
    const baseUrl = new URL(supabaseUrl);

    if (imageUrl.hostname !== baseUrl.hostname) return src;
    if (!imageUrl.pathname.startsWith("/storage/v1/object/public/")) return src;

    const params = new URLSearchParams({
      url: src,
      w: String(width),
      q: String(quality),
    });
    return `/_next/image?${params.toString()}`;
  } catch {
    return src;
  }
}

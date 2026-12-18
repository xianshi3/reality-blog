/**
 * 把 Supabase Storage 的公开图片地址转换为 Next.js 图片优化地址。
 *
 * 首页封面原图常有 1MB 以上，而卡片实际显示宽度只有几百像素。
 * 经 /_next/image 处理后可返回 WebP/AVIF 并按宽度缩小，显著减少传输体积。
 * 非 Supabase 图片保持原地址，避免触发 remotePatterns 限制。
 */
export function isOptimizableImage(src: string): boolean {
  if (!src || src.startsWith("data:") || src.startsWith("blob:")) return false;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return false;

  try {
    const imageUrl = new URL(src);
    const baseUrl = new URL(supabaseUrl);

    return (
      imageUrl.hostname === baseUrl.hostname &&
      imageUrl.pathname.startsWith("/storage/v1/object/public/")
    );
  } catch {
    return false;
  }
}

export function getOptimizedImageSrc(
  src: string,
  width: number,
  quality = 75
): string {
  if (!isOptimizableImage(src)) return src;

  const params = new URLSearchParams({
    url: src,
    w: String(width),
    q: String(quality),
  });
  return `/_next/image?${params.toString()}`;
}

/**
 * 生成响应式 srcSet，让浏览器按「视口宽度 × 设备像素比」自动挑档。
 *
 * 只用单一宽度（例如固定 w=1920）在高分屏或宽屏上会被拉伸发糊，或在小屏上浪费流量；
 * 配合 <img srcSet sizes> 使用，小屏下载小图，大屏才取大图。
 * widths 必须是 images.deviceSizes / imageSizes 允许的宽度，否则优化接口返回 400。
 */
export function getOptimizedImageSrcSet(
  src: string,
  widths: number[],
  quality = 75
): string | undefined {
  if (!isOptimizableImage(src) || widths.length === 0) return undefined;

  return widths
    .map((width) => `${getOptimizedImageSrc(src, width, quality)} ${width}w`)
    .join(", ");
}

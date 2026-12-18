"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { FaSpinner } from "react-icons/fa6";
import { getOptimizedImageSrc, getOptimizedImageSrcSet } from "@/lib/imageUrl";

interface ImageWithLoaderProps {
  src: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  loading?: "lazy" | "eager";
  hoverable?: boolean;
  /** 传入后经 Next 图片优化接口按该宽度输出（仅 Supabase 图片生效） */
  optimizeWidth?: number;
  /** 响应式宽度档位：配合 sizes 让浏览器按视口/DPR 选择合适尺寸，减少流量 */
  srcSetWidths?: number[];
  /** 响应式 sizes 描述，例如 "(min-width: 1280px) 30vw, 46vw" */
  sizes?: string;
  /** 首屏关键图片可提高浏览器抓取优先级 */
  priority?: boolean;
}

export default function ImageWithLoader({
  src,
  alt,
  className = "",
  wrapperClassName = "",
  loading = "lazy",
  hoverable = false,
  optimizeWidth,
  srcSetWidths,
  sizes,
  priority = false,
}: ImageWithLoaderProps) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [fallbackToOriginal, setFallbackToOriginal] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  const optimizedSrc = optimizeWidth
    ? getOptimizedImageSrc(src, optimizeWidth)
    : src;
  const resolvedSrc = fallbackToOriginal ? src : optimizedSrc;

  const srcSetKey = srcSetWidths?.join(",") ?? "";
  const optimizedSrcSet =
    srcSetWidths && srcSetWidths.length > 0
      ? getOptimizedImageSrcSet(src, srcSetWidths)
      : undefined;
  const resolvedSrcSet = fallbackToOriginal ? undefined : optimizedSrcSet;

  const handleLoad = useCallback(() => setLoaded(true), []);

  const handleError = useCallback(() => {
    // 优化接口失败（额度、配置或远端拒绝）时回退到原图
    if (!fallbackToOriginal && optimizedSrc !== src) {
      setFallbackToOriginal(true);
      setLoaded(false);
      return;
    }
    setError(true);
  }, [fallbackToOriginal, optimizedSrc, src]);

  useEffect(() => {
    setLoaded(false);
    setError(false);
    setFallbackToOriginal(false);
  }, [src, optimizeWidth, srcSetKey]);

  useEffect(() => {
    if (imgRef.current?.complete) {
      setLoaded(true);
    }
  }, [resolvedSrc]);

  if (error) {
    return (
      <div className={`flex items-center justify-center bg-gray-100 dark:bg-gray-800 rounded-lg ${wrapperClassName || "w-full h-32"}`}>
        <span className="text-xs text-gray-400">加载失败</span>
      </div>
    );
  }

  return (
    <div className={`relative ${hoverable ? "overflow-visible hover:overflow-visible" : "overflow-hidden"} ${wrapperClassName}`}>
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800 animate-pulse rounded-lg">
          <FaSpinner className="w-5 h-5 text-gray-400 animate-spin" />
        </div>
      )}
      <img
        ref={imgRef}
        src={resolvedSrc}
        srcSet={resolvedSrcSet}
        sizes={resolvedSrcSet ? sizes : undefined}
        alt={alt}
        onLoad={handleLoad}
        onError={handleError}
        className={`transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"} ${className}`}
        loading={loading}
        decoding="async"
        fetchPriority={priority ? "high" : undefined}
      />
    </div>
  );
}

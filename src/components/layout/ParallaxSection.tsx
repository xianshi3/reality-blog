"use client";

import { useEffect, useRef, useState } from "react";
import { getOptimizedImageSrc, getOptimizedImageSrcSet } from "@/lib/imageUrl";

/**
 * 视差大图的响应式宽度档位（必须命中 next.config 允许的 deviceSizes/imageSizes）。
 * 原来固定用 w=1920：在 2x 屏或 2560 宽屏上被放大，肉眼明显发糊。
 * 1200 覆盖手机，1920 常规桌面，2048/3840 覆盖高分屏与超宽屏。
 */
const PARALLAX_WIDTHS = [1200, 1920, 2048, 3840];
const PARALLAX_WIDTH = 1920;

interface ParallaxSectionProps {
  backgroundImage: string;
  height?: number;
  children?: React.ReactNode;
}

export default function ParallaxSection({
  backgroundImage,
  height = 500,
  children,
}: ParallaxSectionProps) {
  const [offsetY, setOffsetY] = useState(0);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });
  // 首屏大图常见 2–3MB，经 Next 图片优化输出 WebP，并按屏幕选择合适宽度（见 PARALLAX_WIDTHS）
  // 记录优化接口失败的源图地址，失败后回退原图；源图变化时自动恢复优化地址
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const fallbackToOriginal = failedSrc === backgroundImage;
  const optimizedSrc = getOptimizedImageSrc(backgroundImage, PARALLAX_WIDTH);
  const backgroundSrc = fallbackToOriginal ? backgroundImage : optimizedSrc;
  const backgroundSrcSet = fallbackToOriginal
    ? undefined
    : getOptimizedImageSrcSet(backgroundImage, PARALLAX_WIDTHS);

  // 判断是否为移动端
  useEffect(() => {
    setIsMounted(true);
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // 滚动监听
  useEffect(() => {
    const handleScroll = () => {
      setOffsetY(window.scrollY);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // 进入视口时触发动画
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.2 }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
  }, []);

  // 鼠标移动监听
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMobile) return;
    
    // 直接获取鼠标在容器内的位置
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setMousePosition({ x, y });
    
    // 计算中心偏移量（用于背景效果）
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    const offsetX = (x - centerX) / rect.width;
    const offsetY = (y - centerY) / rect.height;
    
    setMouseOffset({ x: offsetX, y: offsetY });
  };

  const handleMouseEnter = () => {
    if (isMobile) return;
    setIsHovered(true);
    
    // 隐藏系统鼠标指针
    if (containerRef.current) {
      containerRef.current.style.cursor = 'none';
    }
  };

  const handleMouseLeave = () => {
    if (isMobile) return;
    setIsHovered(false);
    setMouseOffset({ x: 0, y: 0 });
    
    // 恢复系统鼠标指针
    if (containerRef.current) {
      containerRef.current.style.cursor = 'auto';
    }
  };

  // 计算视差移动距离
  const parallaxOffset = isMobile ? offsetY * 0.3 : offsetY * 0.5;

  // 计算鼠标交互效果
  const mouseMoveX = mouseOffset.x * 20;
  const mouseMoveY = mouseOffset.y * 20;
  const mouseTiltX = mouseOffset.x * 5;
  const mouseTiltY = mouseOffset.y * 5;
  const mouseScale = 1 + Math.abs(mouseOffset.x) * 0.03 + Math.abs(mouseOffset.y) * 0.03;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="relative overflow-hidden group transition-all duration-500 w-full"
      style={{
        height: isMobile ? 280 : height,
        transform: isHovered && !isMobile 
          ? `perspective(1000px) rotateX(${mouseTiltY}deg) rotateY(${-mouseTiltX}deg) scale(1.01)` 
          : "none",
        transition: "transform 0.5s cubic-bezier(0.23, 1, 0.32, 1)",
      }}
    >
      {/* 现代简约背景 - 添加鼠标交互效果 */}
      <div
        className="absolute inset-0 will-change-transform"
        style={{
          transform: isMobile
            ? `translateY(${parallaxOffset}px)`
            : `translateY(${parallaxOffset}px) 
               translateX(${mouseMoveX}px) 
               translateY(${mouseMoveY}px) 
               scale(${mouseScale})`,
          transition: "transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
        }}
      >
        <img
          src={backgroundSrc}
          srcSet={backgroundSrcSet}
          sizes="100vw"
          alt=""
          aria-hidden
          className="h-full w-full object-cover object-center"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          onError={() => {
            // 优化接口失败时回退原图
            if (!fallbackToOriginal && optimizedSrc !== backgroundImage) {
              setFailedSrc(backgroundImage);
            }
          }}
        />
      </div>
      
      
      
      {/* 渐变遮罩 - 与背景同步移动 */}
      <div 
        className="absolute inset-0 will-change-transform"
        style={{
          transform: isMobile 
            ? `translateY(${parallaxOffset}px)` 
            : `translateY(${parallaxOffset}px) 
               translateX(${mouseMoveX * 0.5}px) 
               translateY(${mouseMoveY * 0.5}px)`,
          transition: "transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
          opacity: isHovered && !isMobile ? 0.9 : 1,
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/30" />
        <div className="absolute inset-0 bg-gradient-to-r from-blue-900/5 to-purple-900/5" />
      </div>
      
      {/* 前景内容层 - 添加鼠标交互效果 */}
      <div className="relative z-10 flex items-center justify-center h-full px-4 text-white pointer-events-none">
        <div
          className={`text-center max-w-4xl w-full transition-all duration-700 ease-out ${
            isVisible
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-10"
          }`}
          style={{
            transform: isHovered && !isMobile 
              ? `translateY(${mouseOffset.y * -10}px) translateX(${mouseOffset.x * -10}px)` 
              : "none",
            textShadow: isHovered && !isMobile 
              ? "0 0 15px rgba(255,255,255,0.5)" 
              : "none",
          }}
        >
          {children}
        </div>
      </div>
      
      {/* 自定义鼠标指针 - 替代系统指针 */}
      {isMounted && !isMobile && (
        <div 
          className="absolute z-50 pointer-events-none transition-opacity duration-300"
          style={{
            left: `${mousePosition.x}px`,
            top: `${mousePosition.y}px`,
            transform: "translate(-50%, -50%)",
            opacity: isHovered ? 1 : 0,
            display: isHovered ? 'block' : 'none',
          }}
        >
          <div className="flex flex-col items-center">
            <div className="w-4 h-4 rounded-full border-2 border-white bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <div className="w-1 h-1 rounded-full bg-white animate-pulse" />
            </div>
            <span className="text-xs text-white/80 mt-2 whitespace-nowrap bg-black/30 px-2 py-1 rounded-md backdrop-blur-sm transition-all duration-500"
                  style={{ opacity: Math.sqrt(mouseOffset.x ** 2 + mouseOffset.y ** 2) * 2 }}>
              Reality Blog
            </span>
          </div>
        </div>
      )}
      
    </div>
  );
}
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getOptimizedImageSrc, getOptimizedImageSrcSet } from "@/lib/imageUrl";

interface ParallaxSectionProps {
  backgroundImage: string;
  height?: number;
  children?: React.ReactNode;
}

/**
 * 视差大图的响应式宽度档位（必须命中 next.config 允许的 deviceSizes/imageSizes）。
 * 1200 覆盖手机，1920 常规桌面，2048/3840 覆盖高分屏与超宽屏。
 */
const PARALLAX_WIDTHS = [1200, 1920, 2048, 3840];
const PARALLAX_WIDTH = 1920;

/**
 * 首页 Hero 视差。
 *
 * 性能要点：滚动与鼠标移动全部通过 refs + requestAnimationFrame 直接写 DOM transform，
 * 不触发 React 重渲染（避免长页面滚动时每帧重渲染整个 Hero 子树）。
 */
export default function ParallaxSection({
  backgroundImage,
  height = 500,
  children,
}: ParallaxSectionProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  // 记录优化接口失败的源图地址，失败后回退原图；源图变化时自动恢复优化地址
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);

  const scrollYRef = useRef(0);
  const mousePosRef = useRef({ x: 0, y: 0 });
  const mouseOffsetRef = useRef({ x: 0, y: 0 });
  const isHoveredRef = useRef(false);
  const isMobileRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const fallbackToOriginal = failedSrc === backgroundImage;
  const optimizedSrc = getOptimizedImageSrc(backgroundImage, PARALLAX_WIDTH);
  const backgroundSrc = fallbackToOriginal ? backgroundImage : optimizedSrc;
  const backgroundSrcSet = fallbackToOriginal
    ? undefined
    : getOptimizedImageSrcSet(backgroundImage, PARALLAX_WIDTHS);

  const applyTransforms = useCallback(() => {
    const container = containerRef.current;
    const bg = bgRef.current;
    const shade = shadeRef.current;
    if (!container || !bg || !shade) return;

    const mobile = isMobileRef.current;
    const hovered = isHoveredRef.current;
    const scrollY = scrollYRef.current;
    const offset = mobile ? scrollY * 0.3 : scrollY * 0.5;
    const mouse = mouseOffsetRef.current;

    if (mobile) {
      const translate = `translate3d(0, ${offset}px, 0)`;
      bg.style.transform = translate;
      shade.style.transform = translate;
      shade.style.opacity = "1";
      container.style.transform = "none";
      if (contentRef.current) {
        contentRef.current.style.transform = "none";
        contentRef.current.style.textShadow = "none";
      }
    } else {
      const mouseX = mouse.x * 20;
      const mouseY = mouse.y * 20;
      const mouseScale = 1 + Math.abs(mouse.x) * 0.03 + Math.abs(mouse.y) * 0.03;

      bg.style.transform = `translate3d(${mouseX}px, ${offset + mouseY}px, 0) scale(${mouseScale})`;
      shade.style.transform = `translate3d(${mouseX * 0.5}px, ${offset + mouseY * 0.5}px, 0)`;
      shade.style.opacity = hovered ? "0.9" : "1";
      container.style.transform = hovered
        ? `perspective(1000px) rotateX(${mouse.y * 5}deg) rotateY(${-mouse.x * 5}deg) scale(1.01)`
        : "none";

      if (contentRef.current) {
        contentRef.current.style.transform = hovered
          ? `translate3d(${mouse.x * -10}px, ${mouse.y * -10}px, 0)`
          : "none";
        contentRef.current.style.textShadow = hovered
          ? "0 0 15px rgba(255, 255, 255, 0.5)"
          : "none";
      }
    }

    const cursor = cursorRef.current;
    if (cursor) {
      cursor.style.left = `${mousePosRef.current.x}px`;
      cursor.style.top = `${mousePosRef.current.y}px`;
    }
  }, []);

  const scheduleUpdate = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      applyTransforms();
    });
  }, [applyTransforms]);

  // 移动端判断 + 卸载时清理 rAF
  useEffect(() => {
    setIsMounted(true);
    const checkMobile = () => {
      const mobile = window.innerWidth <= 768;
      isMobileRef.current = mobile;
      setIsMobile(mobile);
      scheduleUpdate();
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => {
      window.removeEventListener("resize", checkMobile);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [scheduleUpdate]);

  // 滚动监听：rAF 内直接写 DOM，不触发 React 重渲染
  useEffect(() => {
    scrollYRef.current = window.scrollY;
    scheduleUpdate();

    const handleScroll = () => {
      scrollYRef.current = window.scrollY;
      scheduleUpdate();
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [scheduleUpdate]);

  // 进入视口时触发前景文字入场动画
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

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMobileRef.current) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const point = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    mousePosRef.current = point;
    mouseOffsetRef.current = {
      x: (point.x - rect.width / 2) / rect.width,
      y: (point.y - rect.height / 2) / rect.height,
    };
    scheduleUpdate();
  };

  const handleMouseEnter = () => {
    if (isMobileRef.current) return;
    isHoveredRef.current = true;
    setIsHovered(true);
    if (containerRef.current) containerRef.current.style.cursor = "none";
    scheduleUpdate();
  };

  const handleMouseLeave = () => {
    if (isMobileRef.current) return;
    isHoveredRef.current = false;
    setIsHovered(false);
    mouseOffsetRef.current = { x: 0, y: 0 };
    if (containerRef.current) containerRef.current.style.cursor = "auto";
    scheduleUpdate();
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="relative overflow-hidden group w-full"
      style={{
        height: isMobile ? 280 : height,
        transition: "transform 0.5s cubic-bezier(0.23, 1, 0.32, 1)",
      }}
    >
      {/* 背景图：滚动/鼠标视差通过 ref 直接更新 transform */}
      <div
        ref={bgRef}
        className="absolute inset-0 will-change-transform"
        style={{ transition: "transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)" }}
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
        ref={shadeRef}
        className="absolute inset-0 will-change-transform"
        style={{ transition: "transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)" }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/50" />
        <div className="absolute inset-0 bg-gradient-to-tr from-black/35 via-transparent to-black/20" />
      </div>

      {/* 前景内容层 */}
      <div className="relative z-10 flex items-center justify-center h-full px-4 text-white pointer-events-none">
        <div
          ref={contentRef}
          className={`text-center max-w-4xl w-full transition-all duration-700 ease-out ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
          }`}
        >
          {children}
        </div>
      </div>

      {/* 自定义鼠标指针 - 替代系统指针 */}
      {isMounted && !isMobile && (
        <div
          ref={cursorRef}
          className="absolute z-50 pointer-events-none transition-opacity duration-300"
          style={{
            transform: "translate(-50%, -50%)",
            opacity: isHovered ? 1 : 0,
            display: isHovered ? "block" : "none",
          }}
        >
          <div className="flex flex-col items-center">
            <div className="w-4 h-4 rounded-full border-2 border-white bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <div className="w-1 h-1 rounded-full bg-white animate-pulse" />
            </div>
            <span className="text-xs text-white/80 mt-2 whitespace-nowrap bg-black/30 px-2 py-1 rounded-md backdrop-blur-sm">
              Reality Blog
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

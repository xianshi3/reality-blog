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

/** 鼠标视差平滑时间常数（毫秒） */
const POINTER_TAU = 90;
/** 悬停/离开过渡时间常数（毫秒） */
const HOVER_TAU = 150;

/**
 * 首页 Hero 视差。
 *
 * 性能要点：
 * - 滚动与鼠标视差全部通过 refs + 单个 rAF 直接写 DOM transform，不触发 React 重渲染。
 * - 滚动位移即时生效（不经过 CSS transition，避免拖动式滞后）；
 * - 鼠标偏移与悬停程度在 rAF 内做指数平滑，进入/移出时自然过渡，
 *   动画收敛后自动停止 rAF，不持续占用主线程。
 */
export default function ParallaxSection({
  backgroundImage,
  height = 500,
  children,
}: ParallaxSectionProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  // 记录优化接口失败时的源图地址，失败后回退原图；源图变化时自动恢复优化地址
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);

  const scrollYRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  /** 鼠标目标归一化偏移（-0.5 ~ 0.5） */
  const mouseTargetRef = useRef({ x: 0, y: 0 });
  /** 当前平滑后的鼠标偏移 */
  const mouseCurrentRef = useRef({ x: 0, y: 0 });
  /** 悬停程度目标值 0~1 与当前平滑值 */
  const hoverTargetRef = useRef(0);
  const hoverCurrentRef = useRef(0);
  const isMobileRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef(0);

  const fallbackToOriginal = failedSrc === backgroundImage;
  const optimizedSrc = getOptimizedImageSrc(backgroundImage, PARALLAX_WIDTH);
  const backgroundSrc = fallbackToOriginal ? backgroundImage : optimizedSrc;
  const backgroundSrcSet = fallbackToOriginal
    ? undefined
    : getOptimizedImageSrcSet(backgroundImage, PARALLAX_WIDTHS);

  /**
   * 执行一帧变换。返回 true 表示平滑尚未收敛，需要继续下一帧。
   */
  const applyTransforms = useCallback((dt: number): boolean => {
    const bg = bgRef.current;
    const shade = shadeRef.current;
    if (!bg || !shade) return false;

    const mobile = isMobileRef.current;
    const scrollY = scrollYRef.current;
    const offset = mobile ? scrollY * 0.3 : scrollY * 0.5;

    // 指数平滑：与帧率无关，dt 越大单帧追赶越多
    const pointerK = 1 - Math.exp(-dt / POINTER_TAU);
    const hoverK = 1 - Math.exp(-dt / HOVER_TAU);

    const cur = mouseCurrentRef.current;
    const target = mouseTargetRef.current;
    cur.x += (target.x - cur.x) * pointerK;
    cur.y += (target.y - cur.y) * pointerK;

    let hover = hoverCurrentRef.current;
    const hoverTarget = hoverTargetRef.current;
    hover += (hoverTarget - hover) * hoverK;

    // 足够接近目标值时直接吸附，方便结束 rAF 循环
    const mouseSettled =
      Math.abs(target.x - cur.x) < 0.0002 && Math.abs(target.y - cur.y) < 0.0002;
    if (mouseSettled) {
      cur.x = target.x;
      cur.y = target.y;
    }
    const hoverSettled = Math.abs(hoverTarget - hover) < 0.002;
    if (hoverSettled) {
      hover = hoverTarget;
    }

    if (mobile) {
      const translate = `translate3d(0, ${offset}px, 0)`;
      bg.style.transform = translate;
      shade.style.transform = translate;
      shade.style.opacity = "1";
      if (contentRef.current) {
        contentRef.current.style.transform = "none";
        contentRef.current.style.textShadow = "none";
      }
    } else {
      const mouseX = cur.x * 20;
      const mouseY = cur.y * 20;
      const mouseScale = 1 + Math.abs(cur.x) * 0.03 + Math.abs(cur.y) * 0.03;

      bg.style.transform = `translate3d(${mouseX}px, ${offset + mouseY}px, 0) scale(${mouseScale})`;
      shade.style.transform = `translate3d(${mouseX * 0.5}px, ${offset + mouseY * 0.5}px, 0)`;
      shade.style.opacity = (1 - hover * 0.1).toFixed(3);

      if (contentRef.current) {
        contentRef.current.style.transform = `translate3d(${(cur.x * -10 * hover).toFixed(2)}px, ${(cur.y * -10 * hover).toFixed(2)}px, 0)`;
        contentRef.current.style.textShadow =
          hover > 0.01
            ? `0 0 15px rgba(255, 255, 255, ${(0.5 * hover).toFixed(3)})`
            : "none";
      }
    }

    // 自定义鼠标指针：位置直接跟随光标，透明度跟随悬停缓冲值淡入淡出
    const cursor = cursorRef.current;
    if (cursor) {
      const pos = pointerRef.current;
      cursor.style.left = `${pos.x}px`;
      cursor.style.top = `${pos.y}px`;
      cursor.style.opacity = hover > 0.005 ? hover.toFixed(3) : "0";
    }

    return !mouseSettled || !hoverSettled;
  }, []);

  const schedule = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(function tick(now) {
      rafRef.current = null;
      const last = lastFrameRef.current;
      // 首帧按 60fps 处理，长任务后最多按 50ms 追赶，避免跳变
      const dt = last ? Math.min(now - last, 50) : 16.67;
      lastFrameRef.current = now;

      const keepGoing = applyTransforms(dt);
      if (keepGoing) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        lastFrameRef.current = 0;
      }
    });
  }, [applyTransforms]);

  // 移动端判断 + 卸载时清理 rAF
  useEffect(() => {
    setIsMounted(true);
    const checkMobile = () => {
      const mobile = window.innerWidth <= 768;
      isMobileRef.current = mobile;
      setIsMobile(mobile);
      if (mobile) {
        hoverTargetRef.current = 0;
        hoverCurrentRef.current = 0;
        mouseTargetRef.current = { x: 0, y: 0 };
        mouseCurrentRef.current = { x: 0, y: 0 };
        if (containerRef.current) containerRef.current.style.cursor = "auto";
        const cursor = cursorRef.current;
        if (cursor) cursor.style.opacity = "0";
      }
      schedule();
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
  }, [schedule]);

  // 滚动监听：只记录 scrollY，rAF 内直接写 DOM，不触发 React 重渲染
  useEffect(() => {
    scrollYRef.current = window.scrollY;
    schedule();

    const handleScroll = () => {
      scrollYRef.current = window.scrollY;
      schedule();
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [schedule]);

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

  const updatePointer = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const point = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    pointerRef.current = point;
    mouseTargetRef.current = {
      x: (point.x - rect.width / 2) / rect.width,
      y: (point.y - rect.height / 2) / rect.height,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMobileRef.current) return;
    updatePointer(e);
    schedule();
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMobileRef.current) return;
    updatePointer(e);
    hoverTargetRef.current = 1;
    if (containerRef.current) containerRef.current.style.cursor = "none";
    schedule();
  };

  const handleMouseLeave = () => {
    if (isMobileRef.current) return;
    // 目标值归零，由 rAF 平滑回到初始状态，避免突然跳回
    hoverTargetRef.current = 0;
    mouseTargetRef.current = { x: 0, y: 0 };
    if (containerRef.current) containerRef.current.style.cursor = "auto";
    schedule();
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="relative overflow-hidden group w-full"
      style={{ height: isMobile ? 280 : height }}
    >
      {/* 背景图：滚动/鼠标视差通过 ref 直接更新 transform（不加 CSS transition，避免追赶造成的滞后感） */}
      <div ref={bgRef} className="absolute inset-0 will-change-transform">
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
      <div ref={shadeRef} className="absolute inset-0 will-change-transform">
        <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/50" />
        <div className="absolute inset-0 bg-gradient-to-tr from-black/35 via-transparent to-black/20" />
      </div>

      {/* 前景内容层：外层由 rAF 直接平移，内层只负责入场动画，避免 CSS transition 干扰鼠标跟随 */}
      <div className="relative z-10 flex items-center justify-center h-full px-4 text-white pointer-events-none">
        <div ref={contentRef} className="text-center max-w-4xl w-full">
          <div
            className={`transition-all duration-700 ease-out ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
            }`}
          >
            {children}
          </div>
        </div>
      </div>

      {/* 自定义鼠标指针 - 替代系统指针；位置与透明度由 rAF 直接更新 */}
      {isMounted && !isMobile && (
        <div
          ref={cursorRef}
          aria-hidden
          className="absolute z-50 pointer-events-none"
          style={{
            left: 0,
            top: 0,
            opacity: 0,
            transform: "translate(-50%, -50%)",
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

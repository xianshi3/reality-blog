"use client";

import { useEffect, useRef, useState } from "react";
import { getOptimizedImageSrc } from "@/lib/imageUrl";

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
  const scrollRafRef = useRef<number | null>(null);
  const mouseRafRef = useRef<number | null>(null);
  const pendingMouseRef = useRef<{ x: number; y: number } | null>(null);
  // 首屏大图常见 2–3MB，经 Next 图片优化后按 1920 宽输出 WebP
  const [backgroundSrc, setBackgroundSrc] = useState(() =>
    getOptimizedImageSrc(backgroundImage, 1920)
  );

  useEffect(() => {
    setBackgroundSrc(getOptimizedImageSrc(backgroundImage, 1920));
  }, [backgroundImage]);

  // 判断是否为移动端
  useEffect(() => {
    setIsMounted(true);
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // 滚动监听：用 requestAnimationFrame 节流，避免每个 scroll 事件都触发重渲染
  useEffect(() => {
    const handleScroll = () => {
      if (scrollRafRef.current !== null) return;
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null;
        setOffsetY(window.scrollY);
      });
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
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

  // 鼠标移动监听（rAF 节流，鼠标交互保持顺滑不抖动）
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMobile) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    pendingMouseRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };

    if (mouseRafRef.current !== null) return;
    mouseRafRef.current = requestAnimationFrame(() => {
      mouseRafRef.current = null;
      const point = pendingMouseRef.current;
      const latestRect = containerRef.current?.getBoundingClientRect();
      if (!point || !latestRect) return;

      setMousePosition(point);

      const centerX = latestRect.width / 2;
      const centerY = latestRect.height / 2;
      setMouseOffset({
        x: (point.x - centerX) / latestRect.width,
        y: (point.y - centerY) / latestRect.height,
      });
    });
  };

  useEffect(() => {
    return () => {
      if (mouseRafRef.current !== null) {
        cancelAnimationFrame(mouseRafRef.current);
        mouseRafRef.current = null;
      }
    };
  }, []);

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
          alt=""
          aria-hidden
          className="h-full w-full object-cover object-center"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          onError={() => {
            // 优化接口失败时回退原图
            if (backgroundSrc !== backgroundImage) {
              setBackgroundSrc(backgroundImage);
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
        <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/50" />
        <div className="absolute inset-0 bg-gradient-to-tr from-black/35 via-transparent to-black/20" />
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
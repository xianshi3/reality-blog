"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import {
  FiCompass,
  FiFolder,
  FiCpu,
  FiMenu,
  FiX,
} from "react-icons/fi";

interface NavbarProps {
  /** 站点标题（来自后台设置），留空回退默认值 */
  brandTitle?: string;
  /** 站点 Logo 图片地址，留空显示默认终端图标 */
  brandLogo?: string;
  /** 后台是否开启 AI 聊天（关闭后隐藏全屏入口） */
  showAIChat?: boolean;
}

export default function Navbar({ brandTitle, brandLogo, showAIChat = true }: NavbarProps = {}) {
  const title = brandTitle?.trim() || "Reality Blog";
  const logo = brandLogo?.trim() || "/icon.svg";
  const isBrandMark = logo === "/icon.svg";
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const prevScrollRef = useRef(0);
  const scrolledRef = useRef(false);
  const hiddenRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    prevScrollRef.current = window.scrollY;

    // 滚动事件在 rAF 内合并处理；仅在状态真正变化时 setState，避免无谓重渲染
    const handleScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const current = window.scrollY;
        const delta = current - prevScrollRef.current;

        const nextScrolled = current > 8;
        if (nextScrolled !== scrolledRef.current) {
          scrolledRef.current = nextScrolled;
          setScrolled(nextScrolled);
        }

        let nextHidden = hiddenRef.current;
        if (current <= 0) {
          nextHidden = false;
        } else if (delta > 5) {
          nextHidden = true;
        } else if (delta < -5) {
          nextHidden = false;
        }

        if (nextHidden !== hiddenRef.current) {
          hiddenRef.current = nextHidden;
          setHidden(nextHidden);
        }

        prevScrollRef.current = current;
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  // 路由变化时收起移动端菜单
  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const navItems = [
    { label: "首页", href: "/", icon: <FiCompass size={16} /> },
    { label: "分类", href: "/category", icon: <FiFolder size={16} /> },
    ...(showAIChat
      ? [{ label: "AI Chat", href: "/ai-chat/fullscreen", icon: <FiCpu size={16} /> }]
      : []),
  ];

  return (
    <nav
      className={`navbar-glass fixed top-0 left-0 right-0 z-50 transition-[transform,box-shadow,border-color] duration-300 ${
        scrolled ? "is-scrolled" : ""
      }`}
      style={{ transform: hidden ? "translateY(-100%)" : "translateY(0)" }}
    >
      <div className="mx-auto flex max-w-[104rem] items-center justify-between px-4 py-3 sm:px-6 sm:py-3.5">

        {/* Logo */}
        <Link
          href="/"
          prefetch={false}
          className="group flex items-center gap-2.5"
        >
          {isBrandMark ? (
            <>
              <img
                src="/icon.svg"
                alt=""
                aria-hidden
                className="h-9 w-9 shrink-0 object-contain transition-transform duration-300 ease-out group-hover:scale-105 dark:hidden"
              />
              <img
                src="/brand/icon-dark.svg"
                alt=""
                aria-hidden
                className="hidden h-9 w-9 shrink-0 object-contain transition-transform duration-300 ease-out group-hover:scale-105 dark:block"
              />
            </>
          ) : (
            <img
              src={logo}
              alt=""
              aria-hidden
              className="h-9 w-9 shrink-0 object-contain transition-transform duration-300 ease-out group-hover:scale-105"
            />
          )}
          <span className="text-xl font-semibold tracking-tight text-gray-800 dark:text-white [font-family:var(--font-title)] sm:text-2xl">
            {title}
          </span>
        </Link>

        {/* 右侧区域 */}
        <div className="flex items-center gap-3 sm:gap-4">

          {/* 桌面导航 */}
          <ul className="hidden items-center gap-1 md:flex">
            {navItems.map(({ label, href, icon }) => {
              const active = isActive(href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    prefetch={false}
                    aria-current={active ? "page" : undefined}
                    className={`
                      group relative flex items-center gap-2
                      text-sm sm:text-base font-medium
                      text-gray-600 dark:text-gray-300
                      px-3 py-2 rounded-full
                      transition-all duration-300 ease-out
                      hover:text-gray-900 dark:hover:text-white
                      hover:bg-white/60 dark:hover:bg-white/5
                      active:scale-95
                      ${active ? "nav-link-active" : ""}
                    `}
                  >
                    <span className="inline-flex text-gray-400 dark:text-gray-500 transition-all duration-300 ease-out group-hover:scale-110 group-hover:text-[#4f657e] dark:group-hover:text-[#a2b2c4]">
                      {icon}
                    </span>

                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* 主题切换 */}
          <ThemeToggle />

          {/* 移动端菜单按钮 */}
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label={isMenuOpen ? "关闭菜单" : "打开菜单"}
            aria-expanded={isMenuOpen}
            className="
              md:hidden
              flex items-center justify-center
              rounded-full
              p-2
              text-gray-800 dark:text-white
              border border-transparent
              transition-all duration-300 ease-out
              hover:bg-white/60 dark:hover:bg-white/10 hover:border-gray-200 dark:hover:border-white/10
              active:scale-90
            "
          >
            {isMenuOpen ? <FiX size={20} /> : <FiMenu size={20} />}
          </button>
        </div>
      </div>

      {/* 移动端菜单 */}
      <div
        className={`
          md:hidden absolute left-0 right-0 z-50 top-full
          transition-all duration-300 overflow-hidden
          ${
            isMenuOpen
              ? "max-h-96 opacity-100"
              : "max-h-0 opacity-0 pointer-events-none"
          }
        `}
      >
        <div className="navbar-glass mx-3 mb-3 rounded-2xl border p-3 shadow-xl space-y-1">
          {navItems.map(({ label, href, icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                onClick={() => setIsMenuOpen(false)}
                className={`
                  flex items-center gap-3
                  rounded-xl px-4 py-2.5
                  text-sm font-medium
                  transition-all duration-200
                  ${
                    active
                      ? "nav-link-active"
                      : "text-gray-700 dark:text-gray-200 hover:bg-white/60 dark:hover:bg-white/10"
                  }
                `}
              >
                <span className="text-gray-400 dark:text-gray-500">{icon}</span>
                {label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

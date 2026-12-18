"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { FiChevronRight, FiMenu, FiX } from "react-icons/fi";
import "./Navbar.css";

type NavIconName = "home" | "category" | "ai";

/** 导航使用统一的细线图标，避免不同图标库线条粗细不一致 */
function NavIcon({ name }: { name: NavIconName }) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === "home" && (
        <>
          <path d="M4.2 10.6 12 4l7.8 6.6" />
          <path d="M6.5 9.7V18a2 2 0 0 0 2 2h2.3v-5.2h2.4V20h2.3a2 2 0 0 0 2-2V9.7" />
        </>
      )}
      {name === "category" && (
        <>
          <path d="M12 4 4.2 8.1 12 12.2l7.8-4.1L12 4Z" />
          <path d="m4.2 12.1 7.8 4.1 7.8-4.1" />
          <path d="m4.2 15.9 7.8 4.1 7.8-4.1" />
        </>
      )}
      {name === "ai" && (
        <>
          <path d="M5 7.3A2.8 2.8 0 0 1 7.8 4.5h8.4A2.8 2.8 0 0 1 19 7.3v5.4a2.8 2.8 0 0 1-2.8 2.8h-3.9L8 19.2v-3.7h-.2A2.8 2.8 0 0 1 5 12.7V7.3Z" />
          <path
            d="M12 7.4l.72 1.88L14.6 10l-1.88.72L12 12.6l-.72-1.88L9.4 10l1.88-.72L12 7.4Z"
            fill="currentColor"
            stroke="none"
          />
        </>
      )}
    </svg>
  );
}

interface NavbarProps {
  /** 站点标题（来自后台设置），留空回退默认值 */
  brandTitle?: string;
  /** 站点 Logo 图片地址，留空显示默认图标 */
  brandLogo?: string;
  /** 后台是否开启 AI 聊天（关闭后隐藏全屏入口） */
  showAIChat?: boolean;
}

export default function Navbar({
  brandTitle,
  brandLogo,
  showAIChat = true,
}: NavbarProps = {}) {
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
  const menuOpenRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    menuOpenRef.current = isMenuOpen;
  }, [isMenuOpen]);

  // 滚动监听在 rAF 内处理，只写状态变化，避免每帧重渲染
  useEffect(() => {
    prevScrollRef.current = window.scrollY;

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

        if (!menuOpenRef.current) {
          let nextHidden = hiddenRef.current;
          if (current <= 0) {
            nextHidden = false;
          } else if (delta > 6) {
            nextHidden = true;
          } else if (delta < -6) {
            nextHidden = false;
          }
          if (nextHidden !== hiddenRef.current) {
            hiddenRef.current = nextHidden;
            setHidden(nextHidden);
          }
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

  // 移动端菜单打开时：Esc 关闭、桌面断点关闭、锁定页面滚动
  useEffect(() => {
    if (!isMenuOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 768) setIsMenuOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      document.body.style.overflow = previousOverflow;
    };
  }, [isMenuOpen]);

  const openMenu = () => {
    hiddenRef.current = false;
    setHidden(false);
    setIsMenuOpen(true);
  };

  const toggleMenu = () => {
    if (isMenuOpen) setIsMenuOpen(false);
    else openMenu();
  };

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  const navItems = [
    {
      label: "首页",
      href: "/",
      icon: <NavIcon name="home" />,
      description: "回到首页，浏览最新文章",
    },
    {
      label: "分类",
      href: "/category",
      icon: <NavIcon name="category" />,
      description: "按分类与标签探索内容",
    },
    ...(showAIChat
      ? [
          {
            label: "AI Chat",
            href: "/ai-chat/fullscreen",
            icon: <NavIcon name="ai" />,
            description: "向博客知识库提问",
          },
        ]
      : []),
  ];

  return (
    <>
      {isMenuOpen && (
        <div
          className="site-nav-backdrop"
          aria-hidden
          onClick={() => setIsMenuOpen(false)}
        />
      )}

      <nav
        className={`site-navbar ${scrolled ? "is-scrolled" : ""}`}
        aria-label="主导航"
        style={{
          transform:
            hidden && !isMenuOpen ? "translateY(-100%)" : "translateY(0)",
        }}
      >
        <div className="site-navbar-inner">
          {/* 品牌 */}
          <Link href="/" prefetch={false} className="site-nav-brand">
            {isBrandMark ? (
              <>
                <img
                  src="/icon.svg"
                  alt=""
                  aria-hidden
                  className="site-nav-logo site-nav-logo-light"
                />
                <img
                  src="/brand/icon-dark.svg"
                  alt=""
                  aria-hidden
                  className="site-nav-logo site-nav-logo-dark"
                />
              </>
            ) : (
              <img
                src={logo}
                alt=""
                aria-hidden
                className="site-nav-logo"
              />
            )}
            <span className="site-nav-brand-text">{title}</span>
          </Link>

          {/* 右侧区域 */}
          <div className="site-nav-right">
            <ul className="site-nav-links">
              {navItems.map(({ label, href, icon }) => {
                const active = isActive(href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      prefetch={false}
                      aria-current={active ? "page" : undefined}
                      className={`site-nav-link ${active ? "is-active" : ""}`}
                    >
                      <span aria-hidden>{icon}</span>
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <ThemeToggle />

            <button
              type="button"
              onClick={toggleMenu}
              aria-label={isMenuOpen ? "关闭菜单" : "打开菜单"}
              aria-expanded={isMenuOpen}
              aria-controls="site-mobile-menu"
              className={`site-nav-menu-btn ${isMenuOpen ? "is-open" : ""}`}
            >
              {isMenuOpen ? <FiX size={20} /> : <FiMenu size={20} />}
            </button>
          </div>
        </div>

        {/* 移动端下拉菜单 */}
        <div
          id="site-mobile-menu"
          className={`site-mobile-wrap ${isMenuOpen ? "is-open" : ""}`}
          aria-hidden={!isMenuOpen}
          inert={!isMenuOpen}
        >
          <div className="site-mobile-panel">
            {navItems.map(({ label, href, icon, description }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setIsMenuOpen(false)}
                  className={`site-mobile-link ${active ? "is-active" : ""}`}
                >
                  <span className="site-mobile-icon" aria-hidden>
                    {icon}
                  </span>
                  <span className="site-mobile-text">
                    <span className="site-mobile-title">{label}</span>
                    <span className="site-mobile-desc">{description}</span>
                  </span>
                  <FiChevronRight
                    className="site-mobile-arrow"
                    aria-hidden
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
}

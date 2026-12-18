import Link from "next/link";

type FooterProps = {
  currentYear: number;
  /** 站点标题（来自后台设置） */
  siteTitle?: string;
};

export default function Footer({
  currentYear,
  siteTitle,
}: FooterProps) {
  const brand = siteTitle?.trim() || "Reality Blog";

  return (
    <footer className="site-footer mt-auto">
      <div className="site-footer-inner">
        <div className="site-footer-main">
          <div>
            <Link href="/" className="site-footer-brand">
              <span className="site-footer-logo" aria-hidden>
                <img src="/icon.svg" alt="" width={32} height={32} className="logo-for-light" />
                <img src="/brand/icon-dark.svg" alt="" width={32} height={32} className="logo-for-dark" />
              </span>
              <span>{brand}</span>
            </Link>
            <p className="site-footer-tagline">记录技术，也记录思考。</p>
          </div>

          <div className="site-footer-links">
            <Link href="/">首页</Link>
            <Link href="/category">分类</Link>
            <a
              href="https://github.com/xianshi3/Reality-Blog"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Blog Open Source"
            >
              GitHub
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M7 17 17 7" />
                <path d="M7 7h10v10" />
              </svg>
            </a>
          </div>
        </div>

        <div className="site-footer-bottom">
          <span>&copy; {currentYear} {brand}. All rights reserved.</span>
          <span className="site-footer-tech">Built with Next.js · Supabase · Zhipu AI</span>
        </div>
      </div>
    </footer>
  );
}

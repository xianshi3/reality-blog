import Link from "next/link";
import { FaGhost } from "react-icons/fa6";

export default function NotFound() {
  return (
    <div className="status-page">
      <div className="status-card">
        <span className="status-eyebrow">404 · NOT FOUND</span>
        <div className="status-icon">
          <FaGhost />
        </div>
        <h2 className="status-title">页面不存在</h2>
        <p className="status-desc">你访问的页面可能已被移除，或者链接有误。</p>
        <div className="status-actions">
          <Link href="/" className="status-btn">
            返回首页
          </Link>
          <Link href="/category" className="status-btn status-btn-ghost">
            浏览分类
          </Link>
        </div>
      </div>
    </div>
  );
}

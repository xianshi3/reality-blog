import Link from "next/link";
import { FiArrowUpRight, FiFileText } from "react-icons/fi";
import ImageWithLoader from "@/components/common/ImageWithLoader";
import ArticleCardFooter from "@/components/common/ArticleCardFooter";
import type { Article } from "@/types/article";

interface MainContentProps {
  articles: Article[];
  className?: string;
  currentPage?: number;
  /** 是否显示卡片上的 AI 摘要按钮（后台「功能开关」可关闭） */
  showAISummary?: boolean;
  /** 卡片底部展示的作者信息 */
  authorName?: string;
  authorAvatar?: string;
}

/** 瀑布流封面比例：按顺序错落，形成小红书式高低起伏的卡片节奏 */
const COVER_RATIOS = ["4 / 5", "1 / 1", "3 / 4", "5 / 6", "4 / 5", "1 / 1"];

function formatCoverDate(date?: string): string {
  if (!date) return "";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";
  const sameYear = parsed.getFullYear() === new Date().getFullYear();
  return parsed.toLocaleDateString("zh-CN", sameYear
    ? { month: "short", day: "numeric" }
    : { year: "numeric", month: "short", day: "numeric" });
}

function normalizeTags(tags: Article["tags"]): string[] {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.map((tag) => String(tag).trim()).filter(Boolean);
  return String(tags)
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

/**
 * 首页文章瀑布流（小红书风格）：
 * - 多列瀑布流，卡片高度由封面比例 + 标题/摘要/标签自然决定
 * - 全幅封面 + 悬浮渐变与「阅读」胶囊，卡片底部展示作者头像、点赞数与 AI 摘要
 */
export default function MainContent({
  articles,
  className = "",
  currentPage = 1,
  showAISummary = true,
  authorName = "Reality",
  authorAvatar = "",
}: MainContentProps) {
  return (
    <main className={`space-y-8 ${className}`}>
      <div key={currentPage}>
        <div className="article-masonry">
          {articles.map((article, index) => {
            const tags = normalizeTags(article.tags);
            const ratio = COVER_RATIOS[index % COVER_RATIOS.length];
            const coverDate = formatCoverDate(article.date);

            return (
              <div key={article.link} className="article-masonry-item">
                <Link
                  href={article.link}
                  prefetch={false}
                  className="article-item group flex flex-col w-full overflow-hidden"
                  style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
                >
                  {/* 全幅封面：有图时按原图比例完整显示（不裁切）；无图时用定比例渐变占位 */}
                  <div
                    className={`article-cover${article.image_url ? " has-image" : " is-placeholder"}`}
                    style={article.image_url ? undefined : { aspectRatio: ratio }}
                  >
                    {article.image_url ? (
                      <ImageWithLoader
                        src={article.image_url}
                        alt={article.title}
                        className="article-cover-img"
                        wrapperClassName="article-cover-inner"
                        loading={index < 3 ? "eager" : "lazy"}
                        priority={index === 0}
                        optimizeWidth={1200}
                        srcSetWidths={[640, 828, 1080, 1200]}
                        sizes="(min-width: 1280px) 30vw, (min-width: 700px) 46vw, 100vw"
                      />
                    ) : (
                      <div className="article-cover-placeholder" aria-hidden>
                        <FiFileText />
                        <span>{article.category || "Article"}</span>
                      </div>
                    )}

                    <div className="article-cover-shade" aria-hidden />

                    {article.category && (
                      <span className="article-cover-category">{article.category}</span>
                    )}
                    {coverDate && (
                      <span className="article-cover-date">{coverDate}</span>
                    )}

                    <span className="article-cover-cta" aria-hidden>
                      阅读 <FiArrowUpRight />
                    </span>
                  </div>

                  {/* 卡片内容 */}
                  <div className="article-body">
                    <h3 className="article-title">{article.title}</h3>

                    {article.summary && (
                      <p className="article-summary">{article.summary}</p>
                    )}

                    {tags.length > 0 && (
                      <div className="article-hashtags">
                        {tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="article-hashtag">
                            #{tag}
                          </span>
                        ))}
                        {tags.length > 3 && (
                          <span className="article-hashtag article-hashtag-more">
                            +{tags.length - 3}
                          </span>
                        )}
                      </div>
                    )}

                    <ArticleCardFooter
                      articleId={article.id}
                      showAISummary={showAISummary}
                      authorName={authorName}
                      authorAvatar={authorAvatar}
                      likes={article.likes ?? 0}
                    />
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}

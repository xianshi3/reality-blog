import ReactMarkdown from "react-markdown";
import MermaidDiagram from "@/components/common/MermaidDiagram";
import { getMermaidCode } from "@/lib/markdownText";
import { articleRemarkPlugins, articleRehypePlugins } from "@/lib/markdownPlugins";
import { getOptimizedImageSrc, getOptimizedImageSrcSet } from "@/lib/imageUrl";
import 'katex/dist/katex.min.css';

const INLINE_IMAGE_WIDTHS = [640, 828, 1080, 1200];
const INLINE_IMAGE_SIZES = "(min-width: 900px) 800px, 100vw";

type Props = {
  content: string;
};

export default function ArticleContent({ content }: Props) {
  return (
    <div className="prose dark:prose-invert max-w-none">
      <ReactMarkdown
        remarkPlugins={articleRemarkPlugins}
        rehypePlugins={articleRehypePlugins}
        components={{
          img: ({ src, alt }) => {
            const rawSrc = typeof src === "string" ? src : undefined;
            // 正文中的 Supabase 图片也走 Next 图片优化并按宽度生成 srcSet，避免直出 1MB+ 原图
            const optimizedSrc = rawSrc ? getOptimizedImageSrc(rawSrc, 1200) : undefined;
            const srcSet = rawSrc
              ? getOptimizedImageSrcSet(rawSrc, INLINE_IMAGE_WIDTHS)
              : undefined;

            return (
              // 文章内插图懒加载，避免长文一次请求全部图片
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={optimizedSrc}
                srcSet={srcSet}
                sizes={srcSet ? INLINE_IMAGE_SIZES : undefined}
                alt={alt ?? ""}
                loading="lazy"
                decoding="async"
              />
            );
          },
          table: ({ children, ...props }) => (
            <div className="overflow-x-auto my-4">
              <table {...props} className="w-full border-collapse">
                {children}
              </table>
            </div>
          ),
          code: ({ children, className, ...props }) => {
            const inline = typeof children === "string" && !children.includes("\n");
            if (inline) {
              return <code {...props} className={`bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-sm font-mono ${className ?? ""}`}>{children}</code>;
            }
            return <code {...props} className={`block p-4 overflow-x-auto text-sm font-mono ${className ?? ""}`}>{children}</code>;
          },
          pre: ({ children, className, ...props }) => {
            const mermaidCode = getMermaidCode(children);
            if (mermaidCode !== null) {
              return <MermaidDiagram code={mermaidCode} />;
            }
            return (
              <pre {...props} className={`overflow-x-auto p-4 rounded-lg ${className ?? ""}`}>
                {children}
              </pre>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

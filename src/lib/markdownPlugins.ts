import React from "react";
import type ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import remarkMath from "remark-math";
import rehypeRaw from "rehype-raw";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";

type RemarkPlugins = NonNullable<
  React.ComponentProps<typeof ReactMarkdown>["remarkPlugins"]
>;
type RehypePlugins = NonNullable<
  React.ComponentProps<typeof ReactMarkdown>["rehypePlugins"]
>;

/** 完整插件集：博客文章页（信任管理员编写的内容，允许原始 HTML） */
export const articleRemarkPlugins: RemarkPlugins = [remarkGfm, remarkBreaks, remarkMath];
export const articleRehypePlugins: RehypePlugins = [
  rehypeRaw,
  rehypeSlug,
  [rehypeAutolinkHeadings, { behavior: "prepend" }],
  rehypeKatex,
  [rehypeHighlight, { plainText: ["mermaid"] }],
];

/**
 * AI 聊天插件集（浮窗 + 全屏共用）。
 * 不包含 rehypeRaw：AI 输出与可被外部构造的消息都属于不可信内容，
 * 不能把其中的原始 HTML 直接渲染进页面。
 */
export const chatRemarkPlugins: RemarkPlugins = [remarkGfm, remarkBreaks, remarkMath];
export const chatRehypePlugins: RehypePlugins = [
  rehypeKatex,
  [rehypeHighlight, { plainText: ["mermaid"] }],
];

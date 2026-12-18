"use client";

import { useMemo, useState } from "react";
import { FaChevronDown, FaChevronUp } from "react-icons/fa6";
import { parseTags } from "@/lib/parseTags";

interface TagListProps {
  tags: string[] | string | undefined;
}

const DEFAULT_VISIBLE_TAGS = 6;
const MAX_VISIBLE_TAGS_EXPANDED = 12;

function TagItem({ label }: { label: string }) {
  return (
    <a
      href={`/category?tag=${encodeURIComponent(label)}`}
      className="
        inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium rounded-full
        bg-gray-100 dark:bg-gray-700
        text-gray-700 dark:text-gray-200
        hover:bg-gray-200 dark:hover:bg-gray-600
        hover:text-gray-900 dark:hover:text-white
        transition-all duration-200
        hover:-translate-y-0.5 active:scale-95
        cursor-pointer
        whitespace-nowrap
        shadow-sm hover:shadow-md
        no-underline
      "
    >
      #{label}
    </a>
  );
}

export default function TagList({ tags }: TagListProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const tagArray = useMemo(() => parseTags(tags), [tags]);

  const visibleTags = isExpanded
    ? tagArray.slice(0, MAX_VISIBLE_TAGS_EXPANDED)
    : tagArray.slice(0, DEFAULT_VISIBLE_TAGS);

  const hasMore = tagArray.length > DEFAULT_VISIBLE_TAGS;

  if (tagArray.length === 0) return null;

  return (
    <div className="tag-list-wrapper">
      {/* 标签列表 */}
      <div className="flex flex-wrap gap-2">
        {visibleTags.map((tag: string) => (
          <TagItem key={tag} label={tag} />
        ))}

        {/* 展开/收起按钮 */}
        {hasMore && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="
              inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium rounded-full
              bg-gray-100 dark:bg-gray-700
              text-gray-500 dark:text-gray-400
              hover:bg-gray-200 dark:hover:bg-gray-600
              transition-all duration-200
              hover:-translate-y-0.5 active:scale-95
              cursor-pointer
            "
          >
            {isExpanded ? (
              <>
                <FaChevronUp className="text-xs" />
                收起
              </>
            ) : (
              <>
                <FaChevronDown className="text-xs" />
                更多 ({tagArray.length - DEFAULT_VISIBLE_TAGS})
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

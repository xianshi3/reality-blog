"use client";

import { useEffect, useState } from "react";
import ImageWithLoader from "@/components/common/ImageWithLoader";
import {
  FaUser,
  FaGithub,
  FaXTwitter,
  FaEnvelope,
} from "react-icons/fa6";
import { SiZhihu, SiJuejin, SiBilibili } from "react-icons/si";
import type { Profile } from "@/types/profile";

interface SocialLink {
  href: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  external: boolean;
}

/**
 * 个人资料卡片（首页右侧栏）
 * 展示头像、昵称、职位与社交链接，数据来自 /api/profile。
 * 留空的社交链接不会渲染，卡片样式与侧栏其它卡片保持一致。
 */
export default function ProfileCard({
  className,
  profile: initialProfile,
}: {
  className?: string;
  profile?: Profile | null;
}) {
  const [profile, setProfile] = useState<Profile | null>(initialProfile ?? null);

  useEffect(() => {
    // 服务端已传入资料时不再额外请求 /api/profile
    if (initialProfile) {
      setProfile(initialProfile);
      return;
    }

    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => {
        if (!data.error) setProfile(data);
      })
      .catch(() => {
        // 资料加载失败时保持占位，不影响页面其余部分
      });
  }, [initialProfile]);

  const p = profile;

  const socialLinks: SocialLink[] = p
    ? [
        { href: p.github_url?.trim() ?? "", label: "GitHub", Icon: FaGithub, external: true },
        { href: p.twitter_url?.trim() ?? "", label: "X (Twitter)", Icon: FaXTwitter, external: true },
        { href: p.zhihu_url?.trim() ?? "", label: "知乎", Icon: SiZhihu, external: true },
        { href: p.juejin_url?.trim() ?? "", label: "掘金", Icon: SiJuejin, external: true },
        { href: p.bilibili_url?.trim() ?? "", label: "Bilibili", Icon: SiBilibili, external: true },
        {
          href: p.email?.trim() ? `mailto:${p.email.trim()}` : "",
          label: "邮箱",
          Icon: FaEnvelope,
          external: false,
        },
      ].filter((link) => link.href)
    : [];

  return (
    <div
      className={`
        flex flex-col items-center rounded-2xl border border-gray-100 bg-white p-5 text-center
        shadow-lg transition-all duration-300 ease-in-out
        hover:-translate-y-1 hover:scale-[1.02] hover:shadow-xl
        dark:border-gray-800 dark:bg-[#23272f] sm:p-6
        ${className ?? ""}
      `}
    >
      {/* 头像：方形（rounded-xl 圆角），与网站卡片风格保持一致 */}
      <div className="group">
        {p?.avatar_url ? (
          <ImageWithLoader
            src={p.avatar_url}
            alt="头像"
            wrapperClassName="h-24 w-24 rounded-xl"
            className="h-24 w-24 rounded-xl object-cover ring-2 ring-gray-100 transition-transform duration-300 group-hover:scale-[1.03] dark:ring-white/10"
            optimizeWidth={256}
          />
        ) : (
          <div className="flex h-24 w-24 items-center justify-center rounded-xl bg-gray-100 ring-2 ring-gray-100 transition-transform duration-300 group-hover:scale-[1.03] dark:bg-gray-800 dark:ring-white/10">
            <FaUser className="h-8 w-8 text-gray-400" />
          </div>
        )}
      </div>

      {/* 昵称 */}
      <h1 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
        {p?.name || "Reality"}
      </h1>

      {/* 职位 */}
      <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
        {p?.title || "Full Stack Developer"}
      </p>

      {/* 分隔线 */}
      <div className="my-4 h-px w-full bg-gray-200 dark:bg-gray-800" />

      {/* 社交链接 */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {socialLinks.map(({ href, label, Icon, external }) => (
          <a
            key={label}
            href={href}
            {...(external
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
            aria-label={label}
            title={label}
            className="
              flex h-8 w-8 items-center justify-center rounded-lg
              border border-gray-200 text-gray-600 transition-all duration-300 ease-out
              hover:-translate-y-0.5 hover:border-gray-900 hover:bg-gray-900 hover:text-white hover:shadow-md
              dark:border-gray-700 dark:text-gray-300 dark:hover:border-white dark:hover:bg-white dark:hover:text-gray-900
            "
          >
            <Icon className="h-3.5 w-3.5" />
          </a>
        ))}
      </div>
    </div>
  );
}

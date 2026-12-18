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
 * 服务端直接渲染，资料由首页服务端传入，无需客户端再次请求。
 */
export default function ProfileCard({
  className,
  profile: p,
}: {
  className?: string;
  profile?: Profile | null;
}) {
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

  const name = p?.name?.trim() || "Reality";
  const title = p?.title?.trim() || "Full Stack Developer";

  return (
    <div className={`side-card p-5 text-center ${className ?? ""}`}>
      <div className="group relative mx-auto h-20 w-20">
        {p?.avatar_url ? (
          <ImageWithLoader
            src={p.avatar_url}
            alt={name}
            wrapperClassName="h-20 w-20 rounded-2xl"
            className="h-20 w-20 rounded-2xl object-cover ring-2 ring-gray-100 transition-transform duration-300 group-hover:scale-[1.03] dark:ring-white/10"
            optimizeWidth={256}
          />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gray-100 ring-2 ring-gray-100 transition-transform duration-300 group-hover:scale-[1.03] dark:bg-white/[0.05] dark:ring-white/10">
            <FaUser className="h-7 w-7 text-gray-400" />
          </div>
        )}
      </div>

      <h1 className="mt-3 truncate text-base font-semibold text-gray-900 dark:text-white">
        {name}
      </h1>
      <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
        {title}
      </p>

      {socialLinks.length > 0 && (
        <>
          <div className="my-3.5 h-px w-full bg-gray-200/80 dark:bg-white/[0.07]" />
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {socialLinks.map(({ href, label, Icon, external }) => (
              <a
                key={label}
                href={href}
                {...(external
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                aria-label={label}
                title={label}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200/80 text-gray-500 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#566b82] hover:bg-[#566b82] hover:text-white hover:shadow-sm dark:border-gray-700/70 dark:text-gray-400 dark:hover:border-[#a9bccc] dark:hover:bg-[#a9bccc] dark:hover:text-[#1c1f26]"
              >
                <Icon className="h-3.5 w-3.5" />
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

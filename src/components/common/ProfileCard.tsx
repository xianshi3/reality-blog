import ImageWithLoader from "@/components/common/ImageWithLoader";
import EmailCopyButton from "@/components/common/EmailCopyButton";
import { FaUser, FaGithub, FaXTwitter } from "react-icons/fa6";
import { SiZhihu, SiJuejin, SiBilibili } from "react-icons/si";
import type { Profile } from "@/types/profile";

interface SocialLink {
  href: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}

/**
 * 个人资料卡片（首页右侧栏）
 * 服务端直接渲染，资料由首页服务端传入，无需客户端再次请求。
 */
export default function ProfileCard({
  className,
  profile: p,
  articleCount,
}: {
  className?: string;
  profile?: Profile | null;
  /** 全站文章总数（可选，用于展示发布数量） */
  articleCount?: number;
}) {
  const socialLinks: SocialLink[] = p
    ? [
        { href: p.github_url?.trim() ?? "", label: "GitHub", Icon: FaGithub },
        { href: p.twitter_url?.trim() ?? "", label: "X", Icon: FaXTwitter },
        { href: p.zhihu_url?.trim() ?? "", label: "知乎", Icon: SiZhihu },
        { href: p.juejin_url?.trim() ?? "", label: "掘金", Icon: SiJuejin },
        { href: p.bilibili_url?.trim() ?? "", label: "B站", Icon: SiBilibili },
      ].filter((link) => link.href)
    : [];
  const email = p?.email?.trim() ?? "";

  const name = p?.name?.trim() || "Reality";
  const title = p?.title?.trim() || "Full Stack Developer";
  const socialTotal = socialLinks.length + (email ? 1 : 0);
  const hasSocials = socialTotal > 0;
  const hasOddSocials = socialTotal % 2 === 1;
  const socialButtonClass = (isLast: boolean) =>
    `inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200/80 bg-white/60 px-2 py-1.5 text-[11px] font-medium text-gray-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#566b82]/35 hover:bg-[#566b82] hover:text-white hover:shadow-sm dark:border-white/[0.07] dark:bg-white/[0.03] dark:text-gray-400 dark:hover:border-transparent dark:hover:bg-[#a9bccc] dark:hover:text-[#1c1f26] ${
      hasOddSocials && isLast ? "col-span-2" : ""
    }`;

  return (
    <div className={`side-card ${className ?? ""}`}>
      {/* 顶部氛围横幅：低饱和雾蓝灰 + 细点阵 */}
      <div className="relative h-16 w-full overflow-hidden bg-gradient-to-br from-[#e5eaef] via-[#f1f2f0] to-[#dde4ea] dark:from-[#222a34] dark:via-[#1c2027] dark:to-[#28303a]">
        <div className="absolute -right-6 -top-8 h-24 w-24 rounded-full bg-[#566b82]/15 blur-2xl" />
        <div className="absolute -bottom-8 left-3 h-16 w-16 rounded-full bg-white/50 blur-xl dark:bg-white/[0.05]" />
        <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(rgba(91,112,135,0.28)_1px,transparent_1px)] [background-size:12px_12px]" />
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent dark:via-white/10" />
      </div>

      <div className="px-5 pb-5">
        {/* 头像：叠在横幅下沿 */}
        <div className="group relative mx-auto -mt-10 h-20 w-20">
          {p?.avatar_url ? (
            <ImageWithLoader
              src={p.avatar_url}
              alt={name}
              wrapperClassName="h-20 w-20 rounded-2xl shadow-lg ring-4 ring-white dark:ring-[#1b1e25]"
              className="h-20 w-20 rounded-2xl object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              optimizeWidth={256}
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gray-100 shadow-lg ring-4 ring-white transition-transform duration-300 group-hover:scale-[1.03] dark:bg-[#262b34] dark:ring-[#1b1e25]">
              <FaUser className="h-7 w-7 text-gray-400" />
            </div>
          )}
          <span
            aria-hidden
            className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#6f9481] dark:border-[#23272f]"
          />
        </div>

        {/* 昵称与职位 */}
        <div className="mt-3 text-center">
          <h1 className="truncate text-base font-semibold tracking-tight text-gray-900 dark:text-white">
            {name}
          </h1>
          <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
            {title}
          </p>
          {typeof articleCount === "number" && articleCount > 0 && (
            <span className="mt-2 inline-flex items-center rounded-full bg-gray-100/90 px-2.5 py-0.5 text-[10px] text-gray-500 dark:bg-white/[0.05] dark:text-gray-400">
              已发布 {articleCount} 篇文章
            </span>
          )}
        </div>

        {/* 社交链接 */}
        {hasSocials && (
          <>
            <div className="mt-4 flex items-center gap-2">
              <span className="h-px flex-1 bg-gray-200/80 dark:bg-white/[0.07]" />
              <span className="text-[9px] font-medium tracking-[0.18em] text-gray-300 dark:text-gray-600">
                CONTACT
              </span>
              <span className="h-px flex-1 bg-gray-200/80 dark:bg-white/[0.07]" />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {socialLinks.map(({ href, label, Icon }, index) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className={socialButtonClass(
                    index === socialTotal - 1
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </a>
              ))}
              {email && (
                <EmailCopyButton
                  email={email}
                  className={socialButtonClass(
                    socialLinks.length === socialTotal - 1
                  )}
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

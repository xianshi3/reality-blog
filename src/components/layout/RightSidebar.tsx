import ProfileCard from "@/components/common/ProfileCard";
import SidebarTools from "@/components/common/SidebarTools";
import type { Article } from "@/types/article";
import type { Profile } from "@/types/profile";

interface RightSidebarProps {
  articles: Article[];
  className?: string;
  /** 是否显示作者资料卡（后台「外观设置」可关闭） */
  showAuthorCard?: boolean;
  /** 服务端读取的站点资料，传给作者卡片避免客户端再次请求 */
  profile?: Profile;
  /** 全站文章总数（展示在作者卡片中） */
  articleCount?: number;
}

/**
 * 首页右侧栏
 * 个人资料 + 「搜索 / 技术栈 / 标签」合集卡片；
 * xl 以下不并排显示，而是排在文章列表之后。
 */
export default function RightSidebar({
  articles,
  className,
  showAuthorCard = true,
  profile,
  articleCount,
}: RightSidebarProps) {
  return (
    <aside className={`w-full xl:w-60 2xl:w-64 flex-shrink-0 space-y-5 ${className ?? ""}`}>

      {showAuthorCard && <ProfileCard profile={profile} articleCount={articleCount} />}

      <SidebarTools articles={articles} />

    </aside>
  );
}

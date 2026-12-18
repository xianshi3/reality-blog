import { redirect } from "next/navigation";
import { getProfile } from "@/lib/getProfile";
import FullscreenChat from "./ChatClient";

/**
 * 全屏 AI 聊天页（服务端入口）。
 * 后台关闭「AI 聊天助手」后直接跳回首页，避免页面与接口被继续直接访问。
 */
export default async function FullscreenChatPage() {
  const profile = await getProfile();
  if (!profile.enable_ai_chat) {
    redirect("/");
  }
  return <FullscreenChat />;
}

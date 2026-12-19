import { cache } from "react";
import { createPublicServerSupabase } from "@/lib/supabaseServer";
import {
  DEFAULT_PROFILE,
  mergeProfile,
  type Profile,
} from "@/types/profile";

/**
 * 读取站点资料（profile id = 1）。
 *
 * 使用 React cache 在同一请求内去重：layout / generateMetadata / page
 * 多处调用只会真正查询一次。使用不读取 cookies 的公共客户端，
 * 让 layout 与公开页面可以静态生成 / ISR。数据库不可用或尚未迁移时回退到默认值，
 * 保证前台不会因为后台设置问题而白屏。
 */
export const getProfile = cache(async (): Promise<Profile> => {
  try {
    const supabase = createPublicServerSupabase();
    const { data, error } = await supabase
      .from("profile")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) return DEFAULT_PROFILE;
    return mergeProfile(data as Partial<Profile>);
  } catch {
    return DEFAULT_PROFILE;
  }
});

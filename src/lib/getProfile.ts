import { cache } from "react";
import { createServerSupabase } from "@/lib/supabaseServer";
import {
  DEFAULT_PROFILE,
  mergeProfile,
  type Profile,
} from "@/types/profile";

/**
 * 读取站点资料（profile id = 1）。
 *
 * 使用 React cache 在同一请求内去重：layout / generateMetadata / page
 * 多处调用只会真正查询一次。数据库不可用或尚未迁移时回退到默认值，
 * 保证前台不会因为后台设置问题而白屏。
 */
export const getProfile = cache(async (): Promise<Profile> => {
  try {
    const supabase = await createServerSupabase();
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

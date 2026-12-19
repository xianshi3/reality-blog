import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

// Supabase 项目在新加坡，Vercel 函数如果跑在美东，单次查询可能跨洋挂起十几秒。
// 给所有服务端 Supabase 请求加硬超时，失败时走页面自己的降级逻辑，避免整页卡死。
const SUPABASE_FETCH_TIMEOUT_MS = 8_000;

const fetchWithTimeout: typeof fetch = (input, init) => {
  const timeoutSignal = AbortSignal.timeout(SUPABASE_FETCH_TIMEOUT_MS);
  const signal = init?.signal
    ? AbortSignal.any([init.signal, timeoutSignal])
    : timeoutSignal;

  return fetch(input, { ...init, signal });
};

/**
 * 公共只读 Supabase 客户端：不读取 cookies，供静态生成 / ISR 的公开页面使用。
 * 读取 cookies() 会让整个路由退化为动态渲染，导致每次访问都回源查询数据库。
 * 仍然使用 anon key，遵守 RLS；仅用于公开可读数据。
 */
export function createPublicServerSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing Supabase environment variables');
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: { fetch: fetchWithTimeout },
  });
}

export async function createServerSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing Supabase environment variables');
  }

  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabaseKey, {
    cookieEncoding: 'base64url',
    global: { fetch: fetchWithTimeout },
    cookies: {
      getAll() {
        return cookieStore.getAll().map(cookie => ({
          name: cookie.name,
          value: cookie.value,
        }));
      },
      setAll(_cookiesToSet: { name: string; value: string; options?: any }[]) {
        // SSR 环境无法设置 cookie，这里留空即可
      },
    },
  });
}

// 校验当前请求是否已登录，未登录返回 null
// 所有后台写操作接口（文章/资料/存储）必须先调用此函数
// 若配置了 ADMIN_EMAIL，则只有该邮箱对应的用户可操作（防止其他注册用户越权）
export async function requireUser() {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const adminEmail = process.env.ADMIN_EMAIL;
  if (adminEmail && data.user.email !== adminEmail) return null;

  return data.user;
}

// 服务端管理客户端（service role key，绕过 RLS）
// 仅用于受保护的服务端 API 路由（如图片存储管理），切勿暴露给客户端
export function createServerSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing Supabase environment variables (SERVICE_ROLE_KEY)');
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: { fetch: fetchWithTimeout },
  });
}
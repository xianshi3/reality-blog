import { NextResponse } from 'next/server';
import { createServerSupabase, createServerSupabaseAdmin, requireUser } from '@/lib/supabaseServer';
import { revalidateSitePages } from '@/lib/revalidateContent';
import {
  DEFAULT_PROFILE,
  PROFILE_WRITABLE_FIELDS,
  mergeProfile,
  normalizePageSize,
  type Profile,
} from '@/types/profile';

// 与 Supabase（新加坡）保持同区域，降低 /api/profile 的查询延迟
export const preferredRegion = 'sin1';

const THEME_VALUES = new Set(['light', 'dark', 'system']);
const MIGRATION_HINT =
  '数据库缺少站点设置字段，请先在 Supabase 执行 supabase/migrations/20261212000000_profile_settings.sql';

/** 只接收白名单字段，并按类型做最小校验，避免任意列写入 */
function sanitizeUpdate(body: Record<string, unknown>): Partial<Profile> {
  const update: Record<string, unknown> = {};

  for (const field of PROFILE_WRITABLE_FIELDS) {
    if (!(field in body)) continue;
    const value = body[field];

    if (field === 'articles_per_page') {
      update[field] = normalizePageSize(value);
    } else if (field === 'theme_mode') {
      update[field] = THEME_VALUES.has(String(value)) ? String(value) : 'system';
    } else if (typeof DEFAULT_PROFILE[field] === 'boolean') {
      update[field] = Boolean(value);
    } else {
      update[field] = typeof value === 'string' ? value : String(value ?? '');
    }
  }

  return update as Partial<Profile>;
}

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase
      .from('profile')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (error && error.code === 'PGRST116') {
      return NextResponse.json(DEFAULT_PROFILE);
    }
    if (error) throw error;

    return NextResponse.json(mergeProfile(data as Partial<Profile> | null));
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: '未登录' }, { status: 401 });

  try {
    const supabase = createServerSupabaseAdmin();
    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: '请求体格式不正确' }, { status: 400 });
    }
    const updateData = sanitizeUpdate(body);

    const { data, error } = await supabase
      .from('profile')
      .upsert({ id: 1, ...updateData, updated_at: new Date().toISOString() })
      .select()
      .single();

    if (error) {
      // PostgREST 找不到列时给出可操作的提示，而不是只抛原始错误
      if (error.code === 'PGRST204' || /column .* does not exist/i.test(error.message ?? '')) {
        return NextResponse.json({ error: MIGRATION_HINT }, { status: 409 });
      }
      throw error;
    }

    // 站点标题、头像、功能开关等设置变化后，刷新整站静态页面
    revalidateSitePages();

    return NextResponse.json(mergeProfile(data as Partial<Profile>));
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

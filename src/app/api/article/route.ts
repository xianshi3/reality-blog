import { NextResponse } from 'next/server';
import { createServerSupabaseAdmin, requireUser } from '@/lib/supabaseServer';
import { removeArticleFromIndex, syncArticleToIndex, type ArticleForIndex } from '@/lib/rag';
import { revalidateArticlePages } from '@/lib/revalidateContent';

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: '未登录' }, { status: 401 });

  try {
    const supabase = createServerSupabaseAdmin();
    const body = await req.json();

    const { data, error } = await supabase
      .from('articles')
      .insert([body])
      .select()
      .single();

    if (error) throw error;

    // 保存成功后同步知识库索引，失败不影响文章保存（例如尚未执行知识库迁移）
    try {
      await syncArticleToIndex(data as ArticleForIndex);
    } catch (syncError) {
      console.warn('Sync article index failed:', syncError);
    }

    // 立即刷新首页、分类页、文章页、sitemap 等静态缓存
    revalidateArticlePages(String(data.id));

    return NextResponse.json(data);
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
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    }

    // 标题或正文变化后，旧的 AI 一句话摘要不再对应当前内容：清空缓存以便按需重新生成
    // （单独 best-effort 更新，兼容尚未执行 ai_summary 字段迁移的数据库）
    let shouldClearAiSummary = false;
    if ('title' in updateData || 'content' in updateData) {
      const { data: existing } = await supabase
        .from('articles')
        .select('title, content')
        .eq('id', id)
        .maybeSingle();
      const titleChanged = updateData.title !== undefined && updateData.title !== existing?.title;
      const contentChanged = updateData.content !== undefined && updateData.content !== existing?.content;
      shouldClearAiSummary = !existing || titleChanged || contentChanged;
    }

    const { data, error } = await supabase
      .from('articles')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    if (shouldClearAiSummary) {
      try {
        await supabase.from('articles').update({ ai_summary: null }).eq('id', id);
      } catch {
        // 忽略：旧数据库可能还没有 ai_summary 字段
      }
    }

    // 更新后同步知识库索引（失败不影响保存）
    try {
      await syncArticleToIndex(data as ArticleForIndex);
    } catch (syncError) {
      console.warn('Sync article index failed:', syncError);
    }

    // 立即刷新首页、分类页、文章页、sitemap 等静态缓存
    revalidateArticlePages(String(id));

    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: '未登录' }, { status: 401 });

  try {
    const supabase = createServerSupabaseAdmin();
    const { id } = await req.json();

    const { error } = await supabase
      .from('articles')
      .delete()
      .eq('id', id);

    if (error) throw error;

    try {
      await removeArticleFromIndex(id);
    } catch (cleanupError) {
      console.warn('Remove article index failed:', cleanupError);
    }

    // 立即刷新首页、分类页、文章页、sitemap 等静态缓存
    revalidateArticlePages(String(id));

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

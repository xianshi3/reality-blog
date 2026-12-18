import { NextResponse } from "next/server";
import { requireUser } from "@/lib/supabaseServer";
import { getKnowledgeIndexStats, rebuildKnowledgeIndex } from "@/lib/rag";

export const runtime = "nodejs";
export const maxDuration = 60;

/** 查看知识库索引状态（仅管理员） */
export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  try {
    const stats = await getKnowledgeIndexStats();
    return NextResponse.json(stats);
  } catch (err) {
    console.error("AI index stats error:", err);
    return NextResponse.json({ error: "读取索引状态失败" }, { status: 500 });
  }
}

/** 重建全站文章的知识库索引（仅管理员） */
export async function POST() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  try {
    const result = await rebuildKnowledgeIndex();
    return NextResponse.json(result);
  } catch (err) {
    console.error("AI reindex error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "重建索引失败" },
      { status: 500 }
    );
  }
}

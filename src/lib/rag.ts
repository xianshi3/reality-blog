import { createServerSupabaseAdmin } from "@/lib/supabaseServer";
import { stripMarkdown } from "@/lib/text";
import { embedQuery, embedTexts, getEmbeddingConfig, isEmbeddingConfigured } from "@/lib/embeddings";

export interface RagSource {
  id: string;
  title: string;
}

export interface RagChunk {
  articleId: string;
  title: string;
  chunkIndex: number;
  content: string;
  score: number;
}

export interface ArticleForIndex {
  id: string;
  title: string;
  summary?: string | null;
  content?: string | null;
  tags?: string | null;
  category?: string | null;
}

export interface KnowledgeIndexStats {
  ready: boolean;
  articles: number;
  chunks: number;
  embeddedChunks: number;
  embeddingConfigured: boolean;
  embeddingModel: string;
  mode: "hybrid" | "keyword";
  message?: string;
}

export interface RebuildResult {
  articles: number;
  chunks: number;
  embeddedChunks: number;
  mode: "hybrid" | "keyword";
  warning?: string;
}

const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 120;
const MAX_CONTEXT_CHUNKS = 4;
const MIN_VECTOR_SCORE = 0.25;
const MAX_KEYWORDS = 12;

/** 查询里的常见疑问词/泛词，先剥离再分词，避免中文问句产生大量无关二元组 */
const STOP_PHRASES =
  /为什么|怎么样|怎么|如何|什么|哪些|哪个|哪里|多少|请问|帮我|告诉|介绍|一下|关于|以及|或者|还是|有没有|是否|可以|能否|博客|文章|内容|我们|你们|他们|这个|那个|一个/g;

interface IndexedChunk extends RagChunk {
  docLength: number;
  termFrequency: Map<string, number>;
}

/** 把文章切成带重叠的纯文本分块 */
export function buildArticleChunks(
  article: ArticleForIndex
): Array<{ article_id: string; chunk_index: number; title: string; content: string }> {
  const body = stripMarkdown(article.content ?? "");
  const summary = (article.summary ?? "").trim();
  const base = [summary ? `摘要：${summary}` : "", body].filter(Boolean).join("\n\n");
  if (!base.trim()) return [];

  const chunks: string[] = [];
  let start = 0;

  while (start < base.length) {
    let end = Math.min(start + CHUNK_SIZE, base.length);

    if (end < base.length) {
      const windowText = base.slice(start, end);
      const cutCandidates = [
        windowText.lastIndexOf("\n"),
        windowText.lastIndexOf("。"),
        windowText.lastIndexOf("！"),
        windowText.lastIndexOf("？"),
        windowText.lastIndexOf(". "),
      ];
      const cut = Math.max(...cutCandidates);
      if (cut > CHUNK_SIZE * 0.5) {
        end = start + cut + 1;
      }
    }

    const content = base.slice(start, end).trim();
    if (content) chunks.push(content);

    if (end >= base.length) break;
    start = Math.max(end - CHUNK_OVERLAP, start + 1);
  }

  return chunks.map((content, index) => ({
    article_id: article.id,
    chunk_index: index,
    title: article.title ?? "",
    content,
  }));
}

// 向量索引 / 分块缓存（15-30 秒），避免每次聊天都查库
let vectorIndexCache: { value: boolean; at: number } | null = null;
let chunkCache: { docs: IndexedChunk[]; at: number } | null = null;

export function invalidateVectorIndexCache() {
  vectorIndexCache = null;
  chunkCache = null;
}

async function hasVectorIndex(
  admin: ReturnType<typeof createServerSupabaseAdmin>
): Promise<boolean> {
  if (vectorIndexCache && Date.now() - vectorIndexCache.at < 30_000) {
    return vectorIndexCache.value;
  }

  try {
    const { count, error } = await admin
      .from("article_chunks")
      .select("id", { count: "exact", head: true })
      .not("embedding", "is", null);
    const value = !error && (count ?? 0) > 0;
    vectorIndexCache = { value, at: Date.now() };
    return value;
  } catch {
    vectorIndexCache = { value: false, at: Date.now() };
    return false;
  }
}

/**
 * 同步单篇文章到知识库索引（文章新建/更新时调用）。
 * 会先删除旧分块再写入新分块；如果当前已有向量索引且 embedding 可用，同时写入向量。
 * 抛出异常由调用方决定是否忽略（自动同步不应阻塞文章保存）。
 */
export async function syncArticleToIndex(article: ArticleForIndex): Promise<{
  chunks: number;
  embedded: boolean;
}> {
  const admin = createServerSupabaseAdmin();
  const chunks = buildArticleChunks(article);

  const del = await admin.from("article_chunks").delete().eq("article_id", article.id);
  if (del.error) throw new Error(del.error.message);

  if (chunks.length === 0) return { chunks: 0, embedded: false };

  let embeddings: (number[] | null)[] = chunks.map(() => null);
  let embedded = false;

  // 仅在向量索引已经启用时才尝试生成向量：
  // 避免账号没有 embedding 额度时，每次保存文章都额外触发一次失败的付费接口请求
  if (isEmbeddingConfigured() && (await hasVectorIndex(admin))) {
    try {
      embeddings = await embedTexts(chunks.map((chunk) => chunk.content));
      embedded = true;
    } catch (err) {
      console.warn(
        "Embedding article failed, storing text-only chunks:",
        err instanceof Error ? err.message : err
      );
    }
  }

  const rows = chunks.map((chunk, index) => ({
    ...chunk,
    embedding: embeddings[index] ?? null,
  }));

  const { error } = await admin.from("article_chunks").insert(rows);
  if (error) throw new Error(error.message);

  invalidateVectorIndexCache();
  return { chunks: rows.length, embedded };
}

/** 文章删除时清理对应索引 */
export async function removeArticleFromIndex(articleId: string): Promise<void> {
  const admin = createServerSupabaseAdmin();
  const { error } = await admin.from("article_chunks").delete().eq("article_id", articleId);
  if (error) throw new Error(error.message);
  invalidateVectorIndexCache();
}

/** 重建整个博客知识库索引（后台「重建索引」按钮） */
export async function rebuildKnowledgeIndex(): Promise<RebuildResult> {
  const admin = createServerSupabaseAdmin();

  const { data: articles, error: articlesError } = await admin
    .from("articles")
    .select("id, title, summary, content, tags, category")
    .order("date", { ascending: false });

  if (articlesError) {
    throw new Error(`读取文章失败：${articlesError.message}`);
  }

  const articleList = (articles ?? []) as ArticleForIndex[];
  const allChunks = articleList.flatMap((article) => buildArticleChunks(article));

  let embeddings: number[][] | null = null;
  let warning: string | undefined;

  if (!isEmbeddingConfigured()) {
    warning = "未配置可用的 Embedding，已使用 PostgreSQL 关键词 / 三元组检索（仍可正常问答）。";
  } else if (allChunks.length > 0) {
    try {
      embeddings = await embedTexts(allChunks.map((chunk) => chunk.content));
    } catch (err) {
      warning = `向量索引不可用，已回退到关键词检索：${err instanceof Error ? err.message : "embedding failed"}`;
      console.warn(warning);
    }
  }

  const del = await admin.from("article_chunks").delete().gte("id", 0);
  if (del.error) {
    throw new Error(
      `清理旧索引失败，请先执行知识库迁移（supabase/migrations/20261218000200_rag_index.sql）：${del.error.message}`
    );
  }

  if (allChunks.length > 0) {
    const rows = allChunks.map((chunk, index) => ({
      ...chunk,
      embedding: embeddings?.[index] ?? null,
    }));

    for (let i = 0; i < rows.length; i += 100) {
      const { error } = await admin.from("article_chunks").insert(rows.slice(i, i + 100));
      if (error) throw new Error(`写入知识库索引失败：${error.message}`);
    }
  }

  invalidateVectorIndexCache();

  const embeddedCount = embeddings ? embeddings.length : 0;
  return {
    articles: articleList.length,
    chunks: allChunks.length,
    embeddedChunks: embeddedCount,
    mode: embeddedCount > 0 ? "hybrid" : "keyword",
    warning,
  };
}

/** 后台展示索引状态 */
export async function getKnowledgeIndexStats(): Promise<KnowledgeIndexStats> {
  const admin = createServerSupabaseAdmin();
  const { disabled, model: embeddingModel } = getEmbeddingConfig();
  const embeddingConfigured = !disabled;

  const base = {
    embeddingConfigured,
    embeddingModel,
  };

  try {
    const { count: articles, error: articlesError } = await admin
      .from("articles")
      .select("id", { count: "exact", head: true });
    if (articlesError) throw articlesError;

    const { count: chunks, error: chunksError } = await admin
      .from("article_chunks")
      .select("id", { count: "exact", head: true });
    if (chunksError) throw chunksError;

    const { count: embeddedChunks, error: embeddedError } = await admin
      .from("article_chunks")
      .select("id", { count: "exact", head: true })
      .not("embedding", "is", null);
    if (embeddedError) throw embeddedError;

    return {
      ...base,
      ready: true,
      articles: articles ?? 0,
      chunks: chunks ?? 0,
      embeddedChunks: embeddedChunks ?? 0,
      mode: (embeddedChunks ?? 0) > 0 ? "hybrid" : "keyword",
    };
  } catch (err) {
    return {
      ...base,
      ready: false,
      articles: 0,
      chunks: 0,
      embeddedChunks: 0,
      mode: "keyword",
      message:
        err instanceof Error && err.message
          ? `知识库尚未初始化：${err.message}`
          : "知识库尚未初始化",
    };
  }
}

/**
 * 轻量分词：英文/数字按词，中文按二元组（bigram）。
 * 博客是中文内容且不依赖额外分词扩展，二元组 + BM25 的效果足够好。
 */
export function tokenizeForSearch(text: string): string[] {
  const cleaned = text.toLowerCase().replace(STOP_PHRASES, " ");
  const tokens: string[] = [];

  for (const word of cleaned.match(/[a-z0-9][a-z0-9.+_-]*/g) ?? []) {
    if (word.length >= 2) tokens.push(word);
  }
  for (const run of cleaned.match(/[\u4e00-\u9fff]+/g) ?? []) {
    if (run.length < 2) continue;
    for (let i = 0; i < run.length - 1; i++) {
      tokens.push(run.slice(i, i + 2));
    }
  }

  return tokens;
}

/** 提取查询关键词（保留旧导出供调试/兼容使用） */
export function extractSearchKeywords(query: string): string[] {
  return Array.from(new Set(tokenizeForSearch(query))).slice(0, MAX_KEYWORDS);
}

async function loadIndexedChunks(
  admin: ReturnType<typeof createServerSupabaseAdmin>
): Promise<IndexedChunk[]> {
  if (chunkCache && Date.now() - chunkCache.at < 15_000) {
    return chunkCache.docs;
  }

  const rows: Array<{
    article_id?: unknown;
    title?: unknown;
    chunk_index?: unknown;
    content?: unknown;
  }> = [];

  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await admin
      .from("article_chunks")
      .select("article_id, title, chunk_index, content")
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    rows.push(...(data as typeof rows));
    if (data.length < pageSize) break;
  }

  const docs: IndexedChunk[] = [];
  for (const row of rows) {
    if (
      typeof row.article_id !== "string" ||
      typeof row.title !== "string" ||
      typeof row.content !== "string"
    ) {
      continue;
    }
    const titleTokens = tokenizeForSearch(row.title);
    const contentTokens = tokenizeForSearch(row.content);
    // 标题权重 ×3，提升命中标题的片段排名
    const allTokens = [...titleTokens, ...titleTokens, ...titleTokens, ...contentTokens];
    const termFrequency = new Map<string, number>();
    for (const token of allTokens) {
      termFrequency.set(token, (termFrequency.get(token) ?? 0) + 1);
    }
    docs.push({
      articleId: row.article_id,
      title: row.title,
      chunkIndex: typeof row.chunk_index === "number" ? row.chunk_index : 0,
      content: row.content,
      score: 0,
      docLength: allTokens.length,
      termFrequency,
    });
  }

  chunkCache = { docs, at: Date.now() };
  return docs;
}

/** 使用 BM25 在已分块的文章上做关键词检索 */
async function retrieveByKeyword(
  admin: ReturnType<typeof createServerSupabaseAdmin>,
  query: string
): Promise<RagChunk[]> {
  const queryTerms = Array.from(new Set(tokenizeForSearch(query)));
  if (queryTerms.length === 0) return [];

  const docs = await loadIndexedChunks(admin);
  if (docs.length === 0) return [];

  const avgDocLength =
    docs.reduce((sum, doc) => sum + doc.docLength, 0) / Math.max(1, docs.length) || 1;
  const totalDocs = docs.length;

  // 文档频率（IDF）
  const idf = new Map<string, number>();
  for (const term of queryTerms) {
    let df = 0;
    for (const doc of docs) {
      if (doc.termFrequency.has(term)) df++;
    }
    idf.set(term, Math.log(1 + (totalDocs - df + 0.5) / (df + 0.5)));
  }

  const k1 = 1.5;
  const b = 0.6;
  const scored: RagChunk[] = [];

  for (const doc of docs) {
    let score = 0;
    for (const term of queryTerms) {
      const tf = doc.termFrequency.get(term) ?? 0;
      if (tf === 0) continue;
      const termIdf = idf.get(term) ?? 0;
      const norm = k1 * (1 - b + (b * doc.docLength) / avgDocLength);
      score += termIdf * ((tf * (k1 + 1)) / (tf + norm));
    }
    if (score > 0) {
      scored.push({
        articleId: doc.articleId,
        title: doc.title,
        chunkIndex: doc.chunkIndex,
        content: doc.content,
        score,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length === 0) return [];

  // 过滤掉与最高分差距过大的弱匹配
  const topScore = scored[0].score;
  const threshold = Math.max(0.6, topScore * 0.3);
  return scored
    .filter((chunk) => chunk.score >= threshold)
    .slice(0, MAX_CONTEXT_CHUNKS * 2);
}

function mapChunkRows(data: unknown): RagChunk[] {
  if (!Array.isArray(data)) return [];
  const chunks: RagChunk[] = [];
  for (const row of data) {
    if (!row || typeof row !== "object") continue;
    const item = row as {
      article_id?: unknown;
      title?: unknown;
      chunk_index?: unknown;
      content?: unknown;
      score?: unknown;
    };
    if (
      typeof item.article_id !== "string" ||
      typeof item.title !== "string" ||
      typeof item.content !== "string"
    ) {
      continue;
    }
    chunks.push({
      articleId: item.article_id,
      title: item.title,
      chunkIndex: typeof item.chunk_index === "number" ? item.chunk_index : 0,
      content: item.content,
      score: typeof item.score === "number" ? item.score : 0,
    });
  }
  return chunks;
}

/**
 * 检索与问题相关的博客片段。
 * 优先使用向量检索（需要已有向量索引且 embedding 可用），
 * 否则使用 PostgreSQL 三元组相似度 + 关键词的混合检索。
 * 任何失败都只记录日志并返回空结果，保证聊天不中断。
 */
export async function retrieveBlogContext(query: string): Promise<{
  chunks: RagChunk[];
  sources: RagSource[];
}> {
  const q = query.replace(/\s+/g, " ").trim().slice(0, 300);
  if (!q) return { chunks: [], sources: [] };

  try {
    const admin = createServerSupabaseAdmin();
    let chunks: RagChunk[] = [];

    if (isEmbeddingConfigured() && (await hasVectorIndex(admin))) {
      const vector = await embedQuery(q);
      if (vector) {
        const { data, error } = await admin.rpc("match_article_chunks", {
          p_query_embedding: vector,
          p_match_count: MAX_CONTEXT_CHUNKS,
        });
        if (error) {
          console.warn("Vector search failed, falling back to text retrieval:", error.message);
        } else {
          chunks = mapChunkRows(data)
            .filter((chunk) => chunk.score >= MIN_VECTOR_SCORE)
            .slice(0, MAX_CONTEXT_CHUNKS);
        }
      }
    }

    if (chunks.length === 0) {
      chunks = await retrieveByKeyword(admin, q);
    }

    // 同一篇文章最多保留 2 个片段，尽量覆盖不同来源
    const perArticle = new Map<string, number>();
    const selected: RagChunk[] = [];
    for (const chunk of chunks) {
      if (selected.length >= MAX_CONTEXT_CHUNKS) break;
      const used = perArticle.get(chunk.articleId) ?? 0;
      if (used >= 2) continue;
      perArticle.set(chunk.articleId, used + 1);
      selected.push(chunk);
    }

    const sources: RagSource[] = [];
    const seen = new Set<string>();
    for (const chunk of selected) {
      if (seen.has(chunk.articleId)) continue;
      seen.add(chunk.articleId);
      sources.push({ id: chunk.articleId, title: chunk.title });
    }

    return { chunks: selected, sources };
  } catch (err) {
    console.warn(
      "RAG retrieval failed, answering without blog context:",
      err instanceof Error ? err.message : err
    );
    return { chunks: [], sources: [] };
  }
}

/** 把检索到的片段拼成给模型的系统提示 */
export function buildRagPrompt(chunks: RagChunk[]): string | null {
  if (chunks.length === 0) return null;

  const blocks = chunks
    .map(
      (chunk, index) =>
        `[资料 ${index + 1}] 标题：${chunk.title}\n链接：/article/${chunk.articleId}\n内容：${chunk.content}`
    )
    .join("\n\n");

  return [
    "以下是从本站博客中检索到的相关文章片段，请优先依据这些资料回答用户问题：",
    "1. 如果资料能回答问题，请结合资料作答，并在相关结论后用 Markdown 链接标注来源，例如 [《文章标题》](/article/文章ID)。",
    "2. 不要编造资料中没有的事实或链接；资料不足以回答时请明确说明，可以再结合通用知识补充但要与博客内容区分。",
    "3. 与问题无关的资料请忽略。",
    "",
    blocks,
  ].join("\n");
}

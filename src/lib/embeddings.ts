/**
 * 文本向量（Embedding）客户端。
 *
 * 默认走智谱 embeddings 接口（OpenAI 兼容格式），可通过环境变量调整：
 * - EMBEDDING_MODEL：模型名，默认 embedding-3
 * - EMBEDDING_API_URL：接口地址，默认智谱公开地址
 * - EMBEDDING_API_KEY：独立密钥，未设置时回退使用 ZHIPU_API_KEY
 * - EMBEDDING_DISABLED=1：显式关闭向量通道，只使用关键词/三元组检索
 *
 * 当账号没有 embedding 额度（智谱会返回 429 / code 1113）时，调用方会捕获错误并
 * 自动退化到 PostgreSQL 三元组/关键词检索，聊天功能不受影响。
 */

const DEFAULT_EMBEDDING_API_URL = "https://open.bigmodel.cn/api/paas/v4/embeddings";
export const EMBEDDING_MODEL =
  process.env.EMBEDDING_MODEL?.trim() || "embedding-3";

const EMBEDDING_BATCH_SIZE = 16;
const EMBEDDING_TIMEOUT_MS = 8_000;

export function getEmbeddingConfig(): {
  url: string;
  apiKey: string;
  model: string;
  disabled: boolean;
} {
  const apiKey =
    process.env.EMBEDDING_API_KEY?.trim() || process.env.ZHIPU_API_KEY?.trim() || "";
  const disabled = process.env.EMBEDDING_DISABLED === "1" || !apiKey;

  return {
    url: process.env.EMBEDDING_API_URL?.trim() || DEFAULT_EMBEDDING_API_URL,
    apiKey,
    model: EMBEDDING_MODEL,
    disabled,
  };
}

export function isEmbeddingConfigured(): boolean {
  return !getEmbeddingConfig().disabled;
}

function combineSignals(signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(EMBEDDING_TIMEOUT_MS);
  if (!signal) return timeout;
  return typeof AbortSignal.any === "function"
    ? AbortSignal.any([signal, timeout])
    : timeout;
}

async function requestEmbeddings(texts: string[], signal?: AbortSignal): Promise<number[][]> {
  const { url, apiKey, model, disabled } = getEmbeddingConfig();
  if (disabled) throw new Error("Embedding 未配置");

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, input: texts }),
    signal: combineSignals(signal),
  });

  const raw = await res.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const message =
      (parsed as { error?: { message?: string; code?: string } } | null)?.error?.message ||
      raw.slice(0, 200) ||
      `HTTP ${res.status}`;
    throw new Error(`Embedding 请求失败（HTTP ${res.status}）：${message}`);
  }

  const data = (parsed as { data?: Array<{ embedding?: unknown; index?: number }> } | null)?.data;
  if (!Array.isArray(data) || data.length !== texts.length) {
    throw new Error("Embedding 响应格式不正确");
  }

  const sorted = [...data].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  return sorted.map((item) => {
    if (!Array.isArray(item.embedding)) {
      throw new Error("Embedding 响应缺少向量");
    }
    return item.embedding as number[];
  });
}

/** 批量生成向量（自动分批，保持与输入顺序一致） */
export async function embedTexts(
  texts: string[],
  signal?: AbortSignal
): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += EMBEDDING_BATCH_SIZE) {
    const batch = texts.slice(i, i + EMBEDDING_BATCH_SIZE);
    vectors.push(...(await requestEmbeddings(batch, signal)));
  }
  return vectors;
}

/** 查询向量：失败返回 null（由调用方回退到关键词检索） */
export async function embedQuery(
  text: string,
  signal?: AbortSignal
): Promise<number[] | null> {
  try {
    const [vector] = await embedTexts([text], signal);
    return vector ?? null;
  } catch (err) {
    console.warn(
      "Embedding query failed, fallback to text retrieval:",
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

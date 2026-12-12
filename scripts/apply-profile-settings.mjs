/* eslint-disable no-console */
/**
 * 通过 Supabase Management API 执行站点设置迁移。
 *
 * 用法：
 *   SUPABASE_ACCESS_TOKEN=sbp_xxx node scripts/apply-profile-settings.mjs
 *
 * Token 在 https://supabase.com/dashboard/account/tokens 创建。
 * 脚本从 .env.local 读取 NEXT_PUBLIC_SUPABASE_URL 推导项目 ref，
 * 不会打印 token；执行结果只输出状态与错误信息。
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readEnvLocal() {
  try {
    const text = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
    const env = {};
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const index = trimmed.indexOf("=");
      if (index === -1) continue;
      env[trimmed.slice(0, index).trim()] = trimmed.slice(index + 1).trim();
    }
    return env;
  } catch {
    return {};
  }
}

const env = readEnvLocal();
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
const token = process.env.SUPABASE_ACCESS_TOKEN;

if (!supabaseUrl) {
  console.error("缺少 NEXT_PUBLIC_SUPABASE_URL（可在 .env.local 中配置）");
  process.exit(1);
}
if (!token) {
  console.error("缺少 SUPABASE_ACCESS_TOKEN");
  process.exit(1);
}

let projectRef;
try {
  projectRef = new URL(supabaseUrl).hostname.split(".")[0];
} catch {
  console.error("NEXT_PUBLIC_SUPABASE_URL 不是合法 URL");
  process.exit(1);
}

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261212000000_profile_settings.sql"),
  "utf8"
);

const response = await fetch(
  `https://api.supabase.com/v1/projects/${encodeURIComponent(projectRef)}/database/query`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: sql }),
  }
);

const text = await response.text();
if (!response.ok) {
  console.error(`迁移失败（HTTP ${response.status}）`);
  console.error(text);
  process.exit(1);
}

console.log(`迁移成功：已更新项目 ${projectRef} 的 profile 设置字段`);
if (text && text !== "[]") console.log(text);

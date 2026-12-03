/**
 * AI 客户端（OpenAI 兼容 /chat/completions，非流式，JSON 输出）
 *
 * 环境变量与线上私有版一致：
 *   AI_PROVIDER = deepseek（默认）| openai | openrouter | mimo
 *   DEEPSEEK_API_KEY / DEEPSEEK_BASE_URL / DEEPSEEK_MODEL
 *   OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_MODEL
 *   OPENROUTER_API_KEY / OPENROUTER_BASE_URL / OPENROUTER_MODEL
 *   MIMO_API_KEY / MIMO_BASE_URL / MIMO_MODEL
 *
 * 没有 key：开发环境走 mock（调用方提供的确定性模板文本）；生产环境报 AiNotConfiguredError，
 * 付费接口据此在扣费之前就返回 503，绝不拿 mock 文本收费。AI_MOCK=1 可在任何环境强制 mock（预发验收用）。
 */
import 'server-only';

export interface ResolvedAiConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  provider: string;
}

export interface AiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super('AI 接口未配置（缺少 API Key）');
    this.name = 'AiNotConfiguredError';
  }
}

export function resolveAiConfig(): ResolvedAiConfig {
  const provider = (process.env.AI_PROVIDER || 'deepseek').trim().toLowerCase();
  const env = (k: string, d = '') => (process.env[k] || d).trim();
  if (provider === 'mimo') {
    return { provider, apiKey: env('MIMO_API_KEY'), baseUrl: env('MIMO_BASE_URL'), model: env('MIMO_MODEL') };
  }
  if (provider === 'openai') {
    return { provider, apiKey: env('OPENAI_API_KEY'), baseUrl: env('OPENAI_BASE_URL', 'https://api.openai.com/v1'), model: env('OPENAI_MODEL', 'gpt-4o-mini') };
  }
  if (provider === 'openrouter') {
    return { provider, apiKey: env('OPENROUTER_API_KEY'), baseUrl: env('OPENROUTER_BASE_URL', 'https://openrouter.ai/api/v1'), model: env('OPENROUTER_MODEL', 'deepseek/deepseek-chat') };
  }
  return { provider: 'deepseek', apiKey: env('DEEPSEEK_API_KEY'), baseUrl: env('DEEPSEEK_BASE_URL', 'https://api.deepseek.com/v1'), model: env('DEEPSEEK_MODEL', 'deepseek-chat') };
}

export type AiMode = 'ai' | 'mock';

/** 决定本次走真 AI 还是 mock；生产缺 key 直接抛错 */
export function resolveAiMode(): AiMode {
  if (process.env.AI_MOCK === '1') return 'mock';
  const cfg = resolveAiConfig();
  if (cfg.apiKey && cfg.baseUrl && cfg.model) return 'ai';
  if (process.env.NODE_ENV === 'production') throw new AiNotConfiguredError();
  return 'mock';
}

/** 去掉 ```json 围栏后解析 */
export function parseJsonLoose(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('AI 返回的不是 JSON');
  return JSON.parse(trimmed.slice(start, end + 1));
}

export async function completeJson(params: {
  messages: AiMessage[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<{ data: unknown; model: string }> {
  const cfg = resolveAiConfig();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 150_000);
  try {
    const res = await fetch(`${cfg.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({
        model: cfg.model,
        messages: params.messages,
        temperature: params.temperature ?? 0.6,
        max_tokens: params.maxTokens ?? 6000,
        response_format: { type: 'json_object' },
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`AI 请求失败 ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[]; model?: string };
    const content = body.choices?.[0]?.message?.content ?? '';
    return { data: parseJsonLoose(content), model: body.model || cfg.model };
  } finally {
    clearTimeout(timer);
  }
}

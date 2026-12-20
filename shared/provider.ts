import { z } from "zod";

export const PROVIDER_STORAGE_KEY = "divination-spaces.provider";

export const providerSchema = z.object({
  mode: z.enum(["muse", "openai"]),
  baseUrl: z.string().trim().max(300).default(""),
  apiKey: z.string().trim().max(500).default(""),
  model: z.string().trim().max(120).default(""),
});

export type ProviderConfig = z.infer<typeof providerSchema>;

export const MUSE_PROVIDER: ProviderConfig = { mode: "muse", baseUrl: "", apiKey: "", model: "" };

/** 只有明确选了 OpenAI 兼容且三项都填好才返回配置；Muse 模式返回 undefined。 */
export function usableProvider(input: ProviderConfig | undefined | null): ProviderConfig | undefined {
  if (!input || input.mode !== "openai") return undefined;
  const baseUrl = input.baseUrl.trim();
  const apiKey = input.apiKey.trim();
  const model = input.model.trim();
  if (!baseUrl || !apiKey || !model) return undefined;
  return { mode: "openai", baseUrl, apiKey, model };
}

/** 接受 https://host、https://host/v1、https://host/v1/chat/completions 三种写法。 */
export function providerEndpoint(baseUrl: string): string {
  const raw = baseUrl.trim().replace(/\/+$/, "");
  if (/\/chat\/completions$/i.test(raw)) return raw;
  if (/\/v1$/i.test(raw)) return `${raw}/chat/completions`;
  return `${raw}/v1/chat/completions`;
}

/** 判断是否为公网 HTTPS 地址：拒绝 http、localhost、内网/保留地址与常见内网后缀。 */
export function isPublicHttpsUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host.endsWith(".internal") || host.endsWith(".lan") || host === "0.0.0.0") return false;
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0 || a >= 224) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
  }
  if (host.includes(":")) {
    // IPv6：只允许公网全球单播，拒绝回环/链路本地/唯一本地地址。
    if (host === "::1" || host === "::" || host.startsWith("fe80:") || host.startsWith("fc") || host.startsWith("fd")) return false;
  }
  return true;
}

/** 展示用：保留首尾各 4 位。 */
export function maskApiKey(key: string): string {
  const value = key.trim();
  if (!value) return "";
  if (value.length <= 10) return "•".repeat(Math.max(4, value.length));
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

export function redactProviderError(text: string, apiKey: string): string {
  let out = text;
  const key = apiKey.trim();
  if (key.length >= 6) out = out.split(key).join("[已隐藏密钥]");
  out = out.replace(/Bearer\s+[A-Za-z0-9._-]{8,}/gi, "Bearer [已隐藏密钥]");
  return out.slice(0, 600);
}

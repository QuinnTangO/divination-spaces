import {
  MUSE_PROVIDER,
  PROVIDER_STORAGE_KEY,
  providerSchema,
  usableProvider,
  type ProviderConfig,
} from "../../../shared/provider";

export function readProviderConfig(): ProviderConfig {
  try {
    const raw = window.localStorage.getItem(PROVIDER_STORAGE_KEY);
    if (!raw) return { ...MUSE_PROVIDER };
    const parsed = providerSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : { ...MUSE_PROVIDER };
  } catch {
    return { ...MUSE_PROVIDER };
  }
}

export function writeProviderConfig(config: ProviderConfig) {
  try {
    if (config.mode === "muse") window.localStorage.removeItem(PROVIDER_STORAGE_KEY);
    else window.localStorage.setItem(PROVIDER_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // 私密 WebView 中只影响本机持久化，当前会话仍可继续使用设置值。
  }
}

export function providerForRequest(): ProviderConfig | undefined {
  return usableProvider(readProviderConfig());
}

export function hasCustomProvider(): boolean {
  return Boolean(providerForRequest());
}

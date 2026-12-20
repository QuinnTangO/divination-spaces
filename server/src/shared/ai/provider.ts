import { z, type Ctx } from "@hatch/space-sdk";
import {
  isPublicHttpsUrl,
  providerEndpoint,
  redactProviderError,
  usableProvider,
  type ProviderConfig,
} from "../../../../shared/provider";

type CompletionOptions<S extends z.ZodType> = {
  schema: S;
  system?: string;
  timeout_secs?: number;
};

type ChatMessage = { role: "system" | "user"; content: string };

function jsonSchemaText(schema: z.ZodType): string {
  try {
    return JSON.stringify(z.toJSONSchema(schema));
  } catch {
    return "（输出结构由调用方在提示中描述）";
  }
}

function extractContent(payload: unknown): string {
  const data = payload as {
    choices?: Array<{ message?: { content?: unknown }; text?: unknown }>;
  };
  const choice = data.choices?.[0];
  const content = choice?.message?.content ?? choice?.text;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && "text" in part) return String((part as { text?: unknown }).text ?? "");
      return "";
    }).join("");
  }
  return "";
}

function stripFences(text: string): string {
  let out = text.trim();
  const fence = /^```(?:json|JSON)?\s*([\s\S]*?)\s*```$/.exec(out);
  if (fence?.[1]) out = fence[1].trim();
  return out;
}

async function postCompletion(
  provider: ProviderConfig,
  messages: ChatMessage[],
  timeoutMs: number,
  structured: boolean,
): Promise<string> {
  if (!isPublicHttpsUrl(provider.baseUrl)) {
    throw new Error("Base URL 必须是公网 HTTPS 地址，不能指向本机或内网");
  }
  const endpoint = providerEndpoint(provider.baseUrl);
  if (!isPublicHttpsUrl(endpoint)) throw new Error("Base URL 格式不正确");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const body: Record<string, unknown> = {
      model: provider.model,
      messages,
      temperature: 0.6,
      stream: false,
    };
    if (structured) body.response_format = { type: "json_object" };
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${provider.apiKey}`,
        },
        body: JSON.stringify(body),
      });
    } catch (error) {
      if (controller.signal.aborted) throw new Error(`自定义模型请求超时（${Math.round(timeoutMs / 1000)} 秒）`);
      throw new Error(redactProviderError(error instanceof Error ? error.message : "网络请求失败", provider.apiKey));
    }
    if (response.status >= 300 && response.status < 400) {
      throw new Error("自定义模型地址发生了重定向，请直接填写最终 HTTPS 接口地址");
    }
    // 部分兼容服务不认 response_format：仅在这种情况下有限回退一次。
    if (structured && (response.status === 400 || response.status === 422)) {
      response = await fetch(endpoint, {
        method: "POST",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${provider.apiKey}`,
        },
        body: JSON.stringify({ ...body, response_format: undefined }),
      });
    }
    const raw = (await response.text()).slice(0, 2_000_000);
    if (!response.ok) {
      let detail = raw;
      try {
        const parsed = JSON.parse(raw) as { error?: { message?: string } | string; message?: string };
        detail = typeof parsed.error === "string" ? parsed.error : parsed.error?.message ?? parsed.message ?? raw;
      } catch { /* keep raw */ }
      const message = redactProviderError(String(detail || `HTTP ${response.status}`), provider.apiKey);
      if (response.status === 401 || response.status === 403) throw new Error(`自定义模型鉴权失败（${response.status}）：请检查 Key 与模型权限。${message}`);
      if (response.status === 429) throw new Error(`自定义模型触发限流（429）：请稍后重试或检查配额。${message}`);
      if (response.status >= 500) throw new Error(`自定义模型服务异常（${response.status}）：请稍后重试。${message}`);
      throw new Error(`自定义模型请求失败（${response.status}）：${message}`);
    }
    let payload: unknown;
    try { payload = JSON.parse(raw); } catch { throw new Error("自定义模型返回的不是合法 JSON"); }
    const content = extractContent(payload);
    if (!content.trim()) throw new Error("自定义模型返回了空内容");
    return content;
  } finally {
    clearTimeout(timer);
  }
}

async function completeWithProvider<S extends z.ZodType>(
  provider: ProviderConfig,
  prompt: string,
  options: CompletionOptions<S>,
): Promise<z.output<S>> {
  const isText = options.schema instanceof z.ZodString;
  const schemaText = isText ? "" : `\n\n输出必须是一个 JSON 对象，严格符合以下 JSON Schema：\n${jsonSchemaText(options.schema)}\n只输出 JSON，不要 Markdown 围栏或解释。`;
  const messages: ChatMessage[] = [
    ...(options.system ? [{ role: "system" as const, content: options.system }] : []),
    { role: "user", content: `${prompt}${schemaText}` },
  ];
  const timeoutMs = Math.min(Math.max((options.timeout_secs ?? 180) * 1000, 10_000), 300_000);
  const content = await postCompletion(provider, messages, timeoutMs, !isText);
  if (isText) return options.schema.parse(stripFences(content)) as z.output<S>;
  const cleaned = stripFences(content);
  let candidate = cleaned;
  if (!cleaned.startsWith("{") && !cleaned.startsWith("[")) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) candidate = cleaned.slice(start, end + 1);
  }
  let parsed: unknown;
  try { parsed = JSON.parse(candidate); }
  catch { throw new Error("自定义模型没有返回可解析的 JSON，请重试或换一个模型"); }
  const checked = options.schema.safeParse(parsed);
  if (!checked.success) {
    const issue = checked.error.issues[0];
    throw new Error(`自定义模型返回结构不符合要求${issue ? `（${issue.path.join(".") || "根"}：${issue.message}）` : ""}`);
  }
  return checked.data as z.output<S>;
}

/** 只替换本次请求的推理能力，db、invalidateQueries、web_search 与方法绑定全部保留。 */
export function withProvider(ctx: Ctx, input?: ProviderConfig): Ctx {
  const provider = usableProvider(input);
  if (!provider) return ctx;
  return {
    ...ctx,
    inference: {
      complete: ((prompt: string, options: CompletionOptions<z.ZodType>) =>
        completeWithProvider(provider, prompt, options)) as Ctx["inference"]["complete"],
    },
  };
}

export async function testProvider(provider: ProviderConfig): Promise<{ ok: boolean; latencyMs: number }> {
  const started = Date.now();
  const result = await completeWithProvider(
    provider,
    "请只回复 JSON：{\"ok\":true}",
    { schema: z.object({ ok: z.boolean() }), timeout_secs: 30 },
  );
  return { ok: result.ok === true, latencyMs: Date.now() - started };
}

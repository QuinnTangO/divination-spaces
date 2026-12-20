import { useState } from "react";
import { unifiedApi } from "../../../shared/action-client";
import { maskApiKey, MUSE_PROVIDER, providerSchema, type ProviderConfig } from "../../../shared/provider";
import { readProviderConfig, writeProviderConfig } from "./provider-store";

type TestState = { kind: "idle" } | { kind: "testing" } | { kind: "ok"; message: string } | { kind: "error"; message: string };

export function ProviderSettings() {
  const [config, setConfig] = useState<ProviderConfig>(() => readProviderConfig());
  const [saved, setSaved] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [test, setTest] = useState<TestState>({ kind: "idle" });

  const update = (patch: Partial<ProviderConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
    setSaved(false);
    setTest({ kind: "idle" });
  };

  const save = () => {
    const parsed = providerSchema.safeParse(config);
    if (!parsed.success) { setTest({ kind: "error", message: parsed.error.issues[0]?.message ?? "设置不完整" }); return; }
    if (parsed.data.mode === "openai" && (!parsed.data.baseUrl.trim() || !parsed.data.apiKey.trim() || !parsed.data.model.trim())) {
      setTest({ kind: "error", message: "使用自定义模型时，请完整填写 Base URL、API Key 与模型名称" });
      return;
    }
    writeProviderConfig(parsed.data);
    setConfig(parsed.data);
    setSaved(true);
    setTest({ kind: "idle" });
  };

  const testConnection = async () => {
    const parsed = providerSchema.safeParse(config);
    if (!parsed.success) { setTest({ kind: "error", message: parsed.error.issues[0]?.message ?? "设置不完整" }); return; }
    setTest({ kind: "testing" });
    try {
      const result = await unifiedApi.app_testProvider({ provider: parsed.data });
      setTest({ kind: "ok", message: result.message });
    } catch (error) {
      setTest({ kind: "error", message: error instanceof Error ? error.message : "连接测试失败" });
    }
  };

  return (
    <section className="settings-block" aria-labelledby="provider-heading">
      <div className="settings-heading">
        <h2 id="provider-heading">解读服务</h2>
        <span className="settings-kicker">MODEL PROVIDER</span>
      </div>
      <p className="settings-lead">默认使用 Muse 原生推理；也可以接入任意 OpenAI Chat Completions 兼容服务。</p>
      <div className="segmented" role="group" aria-label="解读服务来源">
        <button type="button" aria-pressed={config.mode === "muse"}
          onClick={() => update({ mode: "muse" })}>Muse 原生</button>
        <button type="button" aria-pressed={config.mode === "openai"}
          onClick={() => update({ mode: "openai" })}>OpenAI 兼容</button>
      </div>
      {config.mode === "muse" ? (
        <div className="settings-note">
          <b>平台模型 · 平台搜索</b>
          <p>三个领域继续通过 Muse inference 解读与追问，联网搜索也由 Muse 提供，无需配置 Key。</p>
        </div>
      ) : (
        <div className="provider-form">
          <label>
            <span>Base URL</span>
            <input type="url" inputMode="url" value={config.baseUrl}
              onChange={(e) => update({ baseUrl: e.target.value })}
              placeholder="https://api.example.com/v1" autoComplete="off" spellCheck={false} />
            <small>支持 https://host、以 /v1 结尾，或完整 /v1/chat/completions。只接受公网 HTTPS。</small>
          </label>
          <label>
            <span>API Key</span>
            <div className="key-row">
              <input type={showKey ? "text" : "password"} value={config.apiKey}
                onChange={(e) => update({ apiKey: e.target.value })}
                placeholder="sk-…" autoComplete="off" spellCheck={false} />
              <button type="button" className="mini-button" onClick={() => setShowKey((v) => !v)}>
                {showKey ? "隐藏" : "显示"}
              </button>
            </div>
            <small>{config.apiKey ? `当前：${maskApiKey(config.apiKey)} · ` : ""}Key 只保存在此浏览器 localStorage，不写入数据库、备份或日志。</small>
          </label>
          <label>
            <span>模型名称</span>
            <input value={config.model} onChange={(e) => update({ model: e.target.value })}
              placeholder="例如 gpt-4.1-mini / deepseek-chat" autoComplete="off" spellCheck={false} />
          </label>
          <div className="settings-actions">
            <button type="button" className="settings-primary" onClick={save}>保存设置</button>
            <button type="button" className="settings-secondary" onClick={testConnection}
              disabled={test.kind === "testing"}>{test.kind === "testing" ? "测试中…" : "测试连接"}</button>
            <button type="button" className="settings-ghost" onClick={() => { update({ apiKey: "" }); writeProviderConfig({ ...config, apiKey: "" }); }}>
              清除密钥
            </button>
          </div>
          {test.kind !== "idle" && test.kind !== "testing" && (
            <p role="status" className={`settings-status ${test.kind === "error" ? "is-error" : "is-ok"}`}>{test.message}</p>
          )}
          {saved && <p role="status" className="settings-status is-ok">已保存，本机所有解读与追问将使用此设置。</p>}
        </div>
      )}
      {config.mode === "muse" && saved && <p role="status" className="settings-status is-ok">已切换为 Muse 原生推理。</p>}
    </section>
  );
}

export { MUSE_PROVIDER };

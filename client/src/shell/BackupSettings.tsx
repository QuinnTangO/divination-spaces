import { useRef, useState } from "react";
import { unifiedApi } from "../../../shared/action-client";
import { BACKUP_FORMAT, BACKUP_VERSION, type BackupDomain } from "../../../shared/backup";

type Validation = Awaited<ReturnType<typeof unifiedApi.app_validateBackup>>;
type ImportResult = Awaited<ReturnType<typeof unifiedApi.app_importBackup>>;

const DOMAIN_LABEL: Record<BackupDomain, string> = { tarot: "塔罗", liuyao: "六爻", qizheng: "星盘" };

export function BackupSettings() {
  const [selected, setSelected] = useState<Record<BackupDomain, boolean>>({ tarot: true, liuyao: true, qizheng: true });
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<{ backup: unknown; validation: Validation } | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportBackup = async () => {
    const domains = (Object.keys(selected) as BackupDomain[]).filter((domain) => selected[domain]);
    if (!domains.length) { setError("至少选择一个领域"); return; }
    setBusy("export"); setError(""); setMessage(""); setResult(null);
    try {
      const output: Record<string, unknown> = {};
      for (const domain of domains) {
        let offset = 0;
        const records: Record<string, unknown>[] = [];
        let aux: Record<string, unknown> | undefined;
        for (;;) {
          const page = await unifiedApi.app_exportBackup({ domain, offset, limit: 200 });
          records.push(...page.records);
          if (offset === 0 && page.aux) aux = page.aux;
          if (page.nextOffset == null) break;
          offset = page.nextOffset;
        }
        output[domain] = domain === "tarot"
          ? { readings: records, customSpreads: aux?.customSpreads ?? [], dailyDraws: aux?.dailyDraws ?? [] }
          : domain === "liuyao" ? { readings: records } : { profiles: records };
      }
      const backup = {
        format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(),
        app: { name: "星象典藏", slug: "divination-spaces" }, domains: output,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      const link = document.createElement("a");
      link.href = url; link.download = `星象典藏备份-${stamp}.json`;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setMessage(`已导出 ${domains.map((domain) => DOMAIN_LABEL[domain]).join("、")} 记录，文件只含记录本身。`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "导出失败，请重试");
    } finally { setBusy(""); }
  };

  const chooseFile = async (file: File | null) => {
    if (!file) return;
    setBusy("validate"); setError(""); setMessage(""); setResult(null); setPending(null);
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const validation = await unifiedApi.app_validateBackup({ backup: parsed });
      if (!validation.ok) {
        setPending({ backup: parsed, validation });
        setError(validation.errors[0] ?? "备份文件校验未通过");
      } else {
        setPending({ backup: parsed, validation });
        setMessage("备份文件校验通过，确认后会按领域追加，不覆盖已有记录。");
      }
    } catch (e) {
      setError(e instanceof Error ? `文件无法解析：${e.message}` : "文件无法解析");
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const confirmImport = async () => {
    if (!pending) return;
    setBusy("import"); setError(""); setMessage("");
    try {
      const result = await unifiedApi.app_importBackup({ backup: pending.backup });
      setResult(result);
      setMessage(result.ok ? "导入完成。" : "导入完成，但有部分记录被跳过，请查看明细。");
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "导入失败，请重试");
    } finally { setBusy(""); }
  };

  return (
    <section className="settings-block" aria-labelledby="backup-heading">
      <div className="settings-heading">
        <h2 id="backup-heading">记录备份</h2>
        <span className="settings-kicker">ARCHIVE</span>
      </div>
      <p className="settings-lead">按领域导出版本化 JSON，或从旧 Space 的备份迁入。导入只追加，并以稳定导入键去重。</p>
      <div className="backup-domains" role="group" aria-label="备份领域">
        {(Object.keys(DOMAIN_LABEL) as BackupDomain[]).map((domain) => (
          <label key={domain} className="check-pill">
            <input type="checkbox" checked={selected[domain]} onChange={(e) => setSelected((prev) => ({ ...prev, [domain]: e.target.checked }))} />
            <span>{DOMAIN_LABEL[domain]}</span>
          </label>
        ))}
      </div>
      <div className="settings-actions">
        <button type="button" className="settings-primary" onClick={exportBackup} disabled={busy === "export"}>
          {busy === "export" ? "正在打包…" : "导出所选领域"}
        </button>
        <button type="button" className="settings-secondary" onClick={() => fileRef.current?.click()} disabled={busy === "validate" || busy === "import"}>
          {busy === "validate" ? "正在校验…" : "选择备份文件导入"}
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden
          onChange={(e) => void chooseFile(e.target.files?.[0] ?? null)} />
      </div>
      {pending && (
        <div className="backup-preview">
          <p><b>校验结果</b> · 导出于 {pending.validation.exportedAt || "未知时间"}</p>
          <ul>{Object.entries(pending.validation.counts).map(([key, value]) => <li key={key}>{key}：{value} 条</li>)}</ul>
          {pending.validation.errors.length > 0 && (
            <details><summary>{pending.validation.errors.length} 条错误</summary>
              <ul>{pending.validation.errors.map((item) => <li key={item}>{item}</li>)}</ul>
            </details>
          )}
          <button type="button" className="settings-primary" onClick={confirmImport} disabled={busy === "import" || pending.validation.errors.length > 0}>
            {busy === "import" ? "正在导入…" : "确认追加导入"}
          </button>
        </div>
      )}
      {message && <p role="status" className="settings-status is-ok">{message}</p>}
      {error && <p role="alert" className="settings-status is-error">{error}</p>}
      {result && (
        <div className="backup-result">
          <p>已导入：{Object.entries(result.imported).map(([key, value]) => `${key} ${value}`).join(" · ") || "无"}</p>
          <p>已跳过：{Object.entries(result.skipped).map(([key, value]) => `${key} ${value}`).join(" · ") || "无"}</p>
          {result.errors.length > 0 && <details><summary>错误 {result.errors.length} 条</summary><ul>{result.errors.map((item) => <li key={item}>{item}</li>)}</ul></details>}
        </div>
      )}
      <p className="settings-footnote">备份不包含 API Key、搜索缓存或设备偏好。旧 Space 可用 legacy-export 脚本生成同格式文件。</p>
    </section>
  );
}

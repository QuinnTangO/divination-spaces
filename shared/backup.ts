export const BACKUP_FORMAT = "divination-spaces-backup" as const;
export const BACKUP_VERSION = 1 as const;

export type BackupDomain = "tarot" | "liuyao" | "qizheng";

export type BackupFile = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  app?: { name: string; slug: string };
  domains: Partial<Record<BackupDomain, Record<string, unknown>>>;
};

export function emptyBackup(domains: Partial<Record<BackupDomain, Record<string, unknown>>> = {}): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    app: { name: "星象典藏", slug: "divination-spaces" },
    domains,
  };
}

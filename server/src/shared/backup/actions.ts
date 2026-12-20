import { defineAction, z } from "@hatch/space-sdk";
import { count, inArray, eq } from "drizzle-orm";
import * as schema from "../../schema";
import { readingOut } from "../../domains/tarot/actions";
import { readingSchema as liuyaoReadingSchema } from "../../domains/liuyao/actions";
import { profileSchema } from "../../domains/qizheng/actions";
import { BACKUP_FORMAT, BACKUP_VERSION } from "../../../../shared/backup";

const importedReading = readingOut.omit({ id: true }).extend({
  sourceId: z.number().int().positive(),
  importKey: z.string().optional(),
});
const tarotDomain = z.object({
  readings: z.array(importedReading),
  customSpreads: z.array(z.object({
    sourceId: z.number().int().positive(),
    name: z.string(),
    positions: z.array(z.string()),
    createdAt: z.string(),
    importKey: z.string().optional(),
  })).default([]),
  dailyDraws: z.array(z.object({
    dateKey: z.string(),
    cardId: z.string(),
    reversed: z.boolean(),
    revealedAt: z.string(),
  })).default([]),
});
const liuyaoDomain = z.object({
  readings: z.array(liuyaoReadingSchema.omit({ id: true }).extend({
    sourceId: z.number().int().positive(),
    importKey: z.string().optional(),
  })),
});
const qizhengDomain = z.object({
  profiles: z.array(profileSchema.omit({ id: true }).extend({
    sourceId: z.number().int().positive(),
    importKey: z.string().optional(),
  })),
});
const backupShape = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.string(),
  domains: z.object({
    tarot: tarotDomain.optional(),
    liuyao: liuyaoDomain.optional(),
    qizheng: qizhengDomain.optional(),
  }),
});

const domainNames = ["tarot", "liuyao", "qizheng"] as const;
type DomainName = (typeof domainNames)[number];

function hashText(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

function keyFor(prefix: string, parts: unknown[]): string {
  return `${prefix}:${hashText(JSON.stringify(parts))}`;
}

function json(raw: string | null, fallback: unknown) {
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

function safeMessage(error: unknown): string {
  return error instanceof Error ? error.message : "未知错误";
}

export const backupActions = {
  app_exportBackup: defineAction({
    description: "Exports one domain of records as versioned backup records in pages. Tarot page zero also returns custom spreads and daily draws.",
    request: z.object({
      domain: z.enum(domainNames),
      offset: z.number().int().nonnegative().default(0),
      limit: z.number().int().positive().max(500).default(200),
    }),
    response: z.object({
      domain: z.enum(domainNames),
      offset: z.number(),
      total: z.number(),
      nextOffset: z.number().nullable(),
      records: z.array(z.record(z.string(), z.unknown())),
      aux: z.record(z.string(), z.unknown()).optional(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (args.domain === "tarot") {
        const [[stats], rows] = await Promise.all([
          db.select({ n: count() }).from(schema.tarotReadings),
          db.select().from(schema.tarotReadings).orderBy(schema.tarotReadings.id)
            .limit(args.limit).offset(args.offset),
        ]);
        const followups = rows.length
          ? await db.select().from(schema.tarotFollowups)
              .where(inArray(schema.tarotFollowups.readingId, rows.map((row) => row.id)))
              .orderBy(schema.tarotFollowups.id)
          : [];
        const records = rows.map((row) => ({
          sourceId: row.id,
          importKey: row.importKey ?? keyFor("tarot:reading", [row.question, row.createdAt.toISOString(), row.cardsJson]),
          question: row.question,
          direction: row.direction,
          spread: row.spread,
          cards: json(row.cardsJson, []),
          interpretation: json(row.interpretationJson, {}),
          sources: json(row.sourcesJson, []),
          style: row.style,
          spreadName: row.spreadName,
          shuffleSeed: row.shuffleSeed,
          source: row.source,
          createdAt: row.createdAt.toISOString(),
          followups: followups.filter((f) => f.readingId === row.id).map((f) => ({
            id: f.id,
            question: f.question,
            answer: f.answer,
            sources: json(f.sourcesJson, []),
            createdAt: f.createdAt.toISOString(),
          })),
        }));
        let aux: Record<string, unknown> | undefined;
        if (args.offset === 0) {
          const [spreads, draws] = await Promise.all([
            db.select().from(schema.tarotCustomSpreads).orderBy(schema.tarotCustomSpreads.id),
            db.select().from(schema.tarotDailyDraws).orderBy(schema.tarotDailyDraws.dateKey),
          ]);
          aux = {
            customSpreads: spreads.map((row) => ({
              sourceId: row.id,
              importKey: row.importKey ?? keyFor("tarot:spread", [row.name, row.positionsJson, row.createdAt.toISOString()]),
              name: row.name,
              positions: json(row.positionsJson, []),
              createdAt: row.createdAt.toISOString(),
            })),
            dailyDraws: draws.map((row) => ({
              dateKey: row.dateKey, cardId: row.cardId, reversed: row.reversed === 1,
              revealedAt: row.revealedAt.toISOString(),
            })),
          };
        }
        return { domain: args.domain, offset: args.offset, total: stats?.n ?? 0,
          nextOffset: args.offset + rows.length < (stats?.n ?? 0) ? args.offset + rows.length : null,
          records, ...(aux ? { aux } : {}) };
      }
      if (args.domain === "liuyao") {
        const [[stats], rows] = await Promise.all([
          db.select({ n: count() }).from(schema.liuyaoReadings),
          db.select().from(schema.liuyaoReadings).orderBy(schema.liuyaoReadings.id)
            .limit(args.limit).offset(args.offset),
        ]);
        return {
          domain: args.domain, offset: args.offset, total: stats?.n ?? 0,
          nextOffset: args.offset + rows.length < (stats?.n ?? 0) ? args.offset + rows.length : null,
          records: rows.map((row) => ({
            sourceId: row.id,
            importKey: row.importKey ?? keyFor("liuyao:reading", [row.question, row.createdAt.toISOString(), row.lines]),
            question: row.question, category: row.category,
            lines: json(row.lines, []), chart: json(row.chart, {}),
            interpretation: row.interpretation ? json(row.interpretation, null) : null,
            followUps: json(row.followUps, []),
            outcome: row.outcome, outcomeNote: row.outcomeNote,
            createdAt: row.createdAt.toISOString(),
            revision: row.revision, versions: json(row.versions, []),
          })),
        };
      }
      const [[stats], rows] = await Promise.all([
        db.select({ n: count() }).from(schema.qizhengProfiles),
        db.select().from(schema.qizhengProfiles).orderBy(schema.qizhengProfiles.id)
          .limit(args.limit).offset(args.offset),
      ]);
      return {
        domain: args.domain, offset: args.offset, total: stats?.n ?? 0,
        nextOffset: args.offset + rows.length < (stats?.n ?? 0) ? args.offset + rows.length : null,
        records: rows.map((row) => ({
          sourceId: row.id,
          importKey: row.importKey ?? keyFor("qizheng:profile", [row.name, row.birthDate, row.birthTime, row.lat, row.lon, row.createdAt.toISOString()]),
          name: row.name, gender: row.gender, birthDate: row.birthDate, birthTime: row.birthTime,
          placeName: row.placeName, lat: row.lat, lon: row.lon, tzOffsetMin: row.tzOffsetMin,
          frame: row.frame, hourMode: row.hourMode, chart: json(row.chart, {}),
          question: row.question,
          interpretation: row.interpretation ? json(row.interpretation, null) : null,
          followUps: json(row.followUps, []),
          createdAt: row.createdAt.toISOString(),
          revision: row.revision, versions: json(row.versions, []),
        })),
      };
    },
  }),

  app_validateBackup: defineAction({
    description: "Validates a complete backup JSON without writing; returns per-domain counts and row errors.",
    request: z.object({ backup: z.unknown() }),
    response: z.object({
      ok: z.boolean(),
      exportedAt: z.string(),
      counts: z.record(z.string(), z.number()),
      errors: z.array(z.string()),
    }),
    async handler(_ctx, args) {
      const parsed = backupShape.safeParse(args.backup);
      if (!parsed.success) {
        return {
          ok: false, exportedAt: "",
          counts: {},
          errors: parsed.error.issues.slice(0, 50).map((issue) => `${issue.path.join(".") || "备份文件"}：${issue.message}`),
        };
      }
      const domains = parsed.data.domains;
      const counts: Record<string, number> = {};
      const errors: string[] = [];
      if (domains.tarot) {
        counts["tarot.readings"] = domains.tarot.readings.length;
        counts["tarot.customSpreads"] = domains.tarot.customSpreads.length;
        counts["tarot.dailyDraws"] = domains.tarot.dailyDraws.length;
      }
      if (domains.liuyao) counts["liuyao.readings"] = domains.liuyao.readings.length;
      if (domains.qizheng) counts["qizheng.profiles"] = domains.qizheng.profiles.length;
      return { ok: errors.length === 0, exportedAt: parsed.data.exportedAt, counts, errors };
    },
  }),

  app_importBackup: defineAction({
    description: "Imports a validated versioned backup. Existing records are deduplicated by import key; tarot parent/child ids and custom spread references are remapped.",
    request: z.object({ backup: z.unknown() }),
    response: z.object({
      ok: z.boolean(),
      imported: z.record(z.string(), z.number()),
      skipped: z.record(z.string(), z.number()),
      errors: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const parsed = backupShape.safeParse(args.backup);
      if (!parsed.success) {
        return {
          ok: false, imported: {}, skipped: {},
          errors: parsed.error.issues.slice(0, 50).map((issue) => `${issue.path.join(".") || "备份文件"}：${issue.message}`),
        };
      }
      const db = ctx.db<typeof schema>();
      const data = parsed.data.domains;
      const imported: Record<string, number> = {};
      const skipped: Record<string, number> = {};
      const errors: string[] = [];
      const bump = (bucket: Record<string, number>, key: string) => { bucket[key] = (bucket[key] ?? 0) + 1; };

      if (data.tarot) {
        const spreadIdMap = new Map<number, number>();
        const spreadKeys = data.tarot.customSpreads.map((spread) =>
          spread.importKey ?? keyFor("tarot:spread", [spread.name, JSON.stringify(spread.positions), spread.createdAt]));
        const existingSpreads = spreadKeys.length
          ? await db.select().from(schema.tarotCustomSpreads).where(inArray(schema.tarotCustomSpreads.importKey, spreadKeys))
          : [];
        const existingSpreadKeys = new Set(existingSpreads.map((row) => row.importKey));
        for (const [index, spread] of data.tarot.customSpreads.entries()) {
          const importKey = spreadKeys[index]!;
          const existing = existingSpreads.find((row) => row.importKey === importKey);
          if (existing) {
            spreadIdMap.set(spread.sourceId, existing.id);
            bump(skipped, "tarot.customSpreads");
            continue;
          }
          try {
            const [row] = await db.insert(schema.tarotCustomSpreads).values({
              importKey, name: spread.name, positionsJson: JSON.stringify(spread.positions),
              createdAt: new Date(spread.createdAt),
            }).returning();
            if (!row) throw new Error("写入失败");
            spreadIdMap.set(spread.sourceId, row.id);
            bump(imported, "tarot.customSpreads");
          } catch (error) {
            errors.push(`自创牌阵「${spread.name}」：${safeMessage(error)}`);
          }
        }
        const readingKeys = data.tarot.readings.map((reading) =>
          reading.importKey ?? keyFor("tarot:reading", [reading.question, reading.createdAt, JSON.stringify(reading.cards)]));
        const existingReadings = readingKeys.length
          ? await db.select({ id: schema.tarotReadings.id, importKey: schema.tarotReadings.importKey })
              .from(schema.tarotReadings).where(inArray(schema.tarotReadings.importKey, readingKeys))
          : [];
        const existingReadingKeys = new Set(existingReadings.map((row) => row.importKey));
        for (const [index, reading] of data.tarot.readings.entries()) {
          const importKey = readingKeys[index]!;
          if (existingReadingKeys.has(importKey)) {
            bump(skipped, "tarot.readings");
            bump(skipped, "tarot.followups");
            continue;
          }
          let spread = reading.spread;
          if (spread.startsWith("custom-")) {
            const oldId = Number(spread.slice(7));
            const mapped = spreadIdMap.get(oldId);
            if (!mapped) {
              errors.push(`塔罗记录「${reading.question}」：引用的自创牌阵 ${spread} 不在备份中，已跳过`);
              continue;
            }
            spread = `custom-${mapped}`;
          }
          try {
            const [row] = await db.insert(schema.tarotReadings).values({
              importKey, question: reading.question, direction: reading.direction, spread,
              cardsJson: JSON.stringify(reading.cards), interpretationJson: JSON.stringify(reading.interpretation),
              sourcesJson: JSON.stringify(reading.sources), style: reading.style, spreadName: reading.spreadName,
              shuffleSeed: reading.shuffleSeed, source: reading.source, createdAt: new Date(reading.createdAt),
            }).returning();
            if (!row) throw new Error("写入失败");
            bump(imported, "tarot.readings");
            for (const [followIndex, follow] of reading.followups.entries()) {
              await db.insert(schema.tarotFollowups).values({
                readingId: row.id, question: follow.question, answer: follow.answer,
                sourcesJson: JSON.stringify(follow.sources),
                clientRequestId: null,
                createdAt: follow.createdAt ? new Date(follow.createdAt) : new Date(reading.createdAt),
              });
              void followIndex;
              bump(imported, "tarot.followups");
            }
          } catch (error) {
            errors.push(`塔罗记录「${reading.question}」：${safeMessage(error)}`);
          }
        }
        for (const draw of data.tarot.dailyDraws) {
          try {
            await db.insert(schema.tarotDailyDraws).values({
              dateKey: draw.dateKey, cardId: draw.cardId, reversed: draw.reversed ? 1 : 0,
              revealedAt: new Date(draw.revealedAt),
            }).onConflictDoNothing();
            bump(imported, "tarot.dailyDraws");
          } catch (error) {
            errors.push(`每日牌 ${draw.dateKey}：${safeMessage(error)}`);
          }
        }
      }

      if (data.liuyao) {
        const keys = data.liuyao.readings.map((reading) =>
          reading.importKey ?? keyFor("liuyao:reading", [reading.question, reading.createdAt, JSON.stringify(reading.lines)]));
        const existing = keys.length
          ? await db.select({ importKey: schema.liuyaoReadings.importKey }).from(schema.liuyaoReadings)
              .where(inArray(schema.liuyaoReadings.importKey, keys))
          : [];
        const seen = new Set(existing.map((row) => row.importKey));
        for (const [index, reading] of data.liuyao.readings.entries()) {
          const importKey = keys[index]!;
          if (seen.has(importKey)) { bump(skipped, "liuyao.readings"); continue; }
          try {
            await db.insert(schema.liuyaoReadings).values({
              importKey, question: reading.question, category: reading.category,
              lines: JSON.stringify(reading.lines), chart: JSON.stringify(reading.chart),
              interpretation: reading.interpretation ? JSON.stringify(reading.interpretation) : null,
              followUps: JSON.stringify(reading.followUps), outcome: reading.outcome,
              outcomeNote: reading.outcomeNote, createdAt: new Date(reading.createdAt),
              revision: (reading as { revision?: number }).revision ?? 0,
              versions: JSON.stringify((reading as { versions?: unknown[] }).versions ?? []),
            });
            bump(imported, "liuyao.readings");
          } catch (error) {
            errors.push(`六爻卦例「${reading.question}」：${safeMessage(error)}`);
          }
        }
      }

      if (data.qizheng) {
        const keys = data.qizheng.profiles.map((profile) =>
          profile.importKey ?? keyFor("qizheng:profile", [profile.name, profile.birthDate, profile.birthTime, profile.lat, profile.lon, profile.createdAt]));
        const existing = keys.length
          ? await db.select({ importKey: schema.qizhengProfiles.importKey }).from(schema.qizhengProfiles)
              .where(inArray(schema.qizhengProfiles.importKey, keys))
          : [];
        const seen = new Set(existing.map((row) => row.importKey));
        for (const [index, profile] of data.qizheng.profiles.entries()) {
          const importKey = keys[index]!;
          if (seen.has(importKey)) { bump(skipped, "qizheng.profiles"); continue; }
          try {
            await db.insert(schema.qizhengProfiles).values({
              importKey, name: profile.name, gender: profile.gender, birthDate: profile.birthDate,
              birthTime: profile.birthTime, placeName: profile.placeName, lat: profile.lat, lon: profile.lon,
              tzOffsetMin: profile.tzOffsetMin, frame: profile.frame, hourMode: profile.hourMode,
              chart: JSON.stringify(profile.chart), question: profile.question,
              interpretation: profile.interpretation ? JSON.stringify(profile.interpretation) : null,
              followUps: JSON.stringify(profile.followUps), createdAt: new Date(profile.createdAt),
              revision: (profile as { revision?: number }).revision ?? 0,
              versions: JSON.stringify((profile as { versions?: unknown[] }).versions ?? []),
            });
            bump(imported, "qizheng.profiles");
          } catch (error) {
            errors.push(`星盘档案「${profile.name || "未命名"}」：${safeMessage(error)}`);
          }
        }
      }

      ctx.invalidateQueries();
      return { ok: errors.length === 0, imported, skipped, errors: errors.slice(0, 50) };
    },
  }),
};

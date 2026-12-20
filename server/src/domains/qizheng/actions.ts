import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, count, desc, eq, or, sql } from "drizzle-orm";
import * as schema from "./schema";
import { buildChart, buildFlowYear, chartToText, type BirthInput, type Chart } from "./qizheng";
import { providerSchema } from "../../../../shared/provider";
import { withProvider } from "../../shared/ai/provider";

const starSchema = z.object({
  key: z.string(), name: z.string(), short: z.string(), element: z.string(),
  lon: z.number(), lonTropical: z.number(), branch: z.string(), degreeInPalace: z.number(),
  palaceName: z.string(), xiu: z.string(), xiuFull: z.string(), xiuDegree: z.number(),
  dignity: z.array(z.string()), retro: z.boolean(), speed: z.number(),
});
const huayaoSchema = z.array(z.object({ god: z.string(), short: z.string(), name: z.string(), lucky: z.boolean() }));
const chartSchema = z.object({
  frame: z.enum(["回归", "恒星"]), frameOffset: z.number(), utcIso: z.string(),
  trueSolar: z.object({ offsetMin: z.number(), clockLabel: z.string(), trueLabel: z.string(), hourBranch: z.string(), hourBranchClock: z.string() }),
  pillars: z.object({ year: z.string(), month: z.string(), day: z.string(), hour: z.string() }),
  ming: z.object({
    branch: z.string(), degreeInPalace: z.number(), lon: z.number(), xiu: z.string(), xiuFull: z.string(),
    xiuDegree: z.number(), lord: z.string(), lordName: z.string(), degreeLord: z.string(), degreeLordName: z.string(), direction: z.string(),
  }),
  shen: z.object({
    branch: z.string(), degreeInPalace: z.number(), xiu: z.string(), xiuFull: z.string(),
    xiuDegree: z.number(), lord: z.string(), lordName: z.string(),
  }),
  stars: z.array(starSchema),
  palaces: z.array(z.object({
    branch: z.string(), name: z.string(), lord: z.string(), lordName: z.string(), direction: z.string(),
    starKeys: z.array(z.string()), isMing: z.boolean(), isShen: z.boolean(),
  })),
  mansions: z.array(z.object({ name: z.string(), full: z.string(), lord: z.string(), startLon: z.number(), widthDeg: z.number(), widthGu: z.number() })),
  enYong: z.object({
    baseShort: z.string(), baseName: z.string(), baseElement: z.string(),
    en: z.object({ element: z.string(), stars: z.array(z.string()) }),
    yong: z.object({ element: z.string(), stars: z.array(z.string()) }),
    chou: z.object({ element: z.string(), stars: z.array(z.string()) }),
    nan: z.object({ element: z.string(), stars: z.array(z.string()) }),
  }),
  huayaoBirth: huayaoSchema,
  dayStemHuayao: z.string(),
  patterns: z.array(z.object({ name: z.string(), detail: z.string(), level: z.enum(["吉", "凶", "中"]) })),
  daxian: z.array(z.object({
    palaceName: z.string(), branch: z.string(), years: z.number(), startAge: z.number(), endAge: z.number(),
    startYear: z.number(), endYear: z.number(), starNames: z.array(z.string()), lordName: z.string(),
  })),
  western: z.object({
    sun: z.object({ sign: z.string(), degree: z.number() }),
    moon: z.object({ sign: z.string(), degree: z.number() }),
    asc: z.object({ sign: z.string(), degree: z.number(), branch: z.string() }),
    mc: z.object({ sign: z.string(), degree: z.number() }),
    aspects: z.array(z.object({ a: z.string(), b: z.string(), type: z.string(), angle: z.number(), orb: z.number() })),
  }),
  notes: z.array(z.string()),
});
const interpretationSchema = z.object({
  conclusion: z.string(),
  mingShen: z.string(),
  palaces: z.array(z.object({ name: z.string(), text: z.string() })),
  stars: z.array(z.object({ name: z.string(), text: z.string() })),
  xianYun: z.string(),
  advice: z.string(),
  background: z.string(),
  sources: z.array(z.object({ title: z.string(), url: z.string() })),
  backgroundSources: z.array(z.object({ title: z.string(), url: z.string() })),
  searched: z.boolean(),
});
export const profileSchema = z.object({
  id: z.number(), name: z.string(), gender: z.enum(["男", "女"]),
  birthDate: z.string(), birthTime: z.string(), placeName: z.string(),
  lat: z.number(), lon: z.number(), tzOffsetMin: z.number(),
  frame: z.enum(["回归", "恒星"]), hourMode: z.enum(["真太阳时", "钟表时"]),
  chart: chartSchema, question: z.string(),
  interpretation: interpretationSchema.nullable(),
  followUps: z.array(z.object({ q: z.string(), a: z.string() })),
  createdAt: z.string(),
  revision: z.number().optional(),
  versions: z.array(z.object({
    revision: z.number(), kind: z.enum(["frame", "edit", "interpret", "followUp", "restore"]), at: z.string(),
    frame: z.enum(["回归", "恒星"]).optional(), chart: chartSchema.optional(), question: z.string().optional(),
    interpretation: interpretationSchema.nullable().optional(),
    followUps: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
  })).optional(),
});
type Profile = z.infer<typeof profileSchema>;
type Row = typeof schema.profiles.$inferSelect;

function toProfile(row: Row): Profile {
  const versions = (() => {
    try { return JSON.parse(row.versions || "[]") as Profile["versions"]; } catch { return []; }
  })();
  return {
    id: row.id, name: row.name, gender: row.gender,
    birthDate: row.birthDate, birthTime: row.birthTime, placeName: row.placeName,
    lat: row.lat, lon: row.lon, tzOffsetMin: row.tzOffsetMin,
    frame: row.frame, hourMode: row.hourMode,
    chart: JSON.parse(row.chart) as Chart,
    question: row.question,
    interpretation: row.interpretation ? (JSON.parse(row.interpretation) as Profile["interpretation"]) : null,
    followUps: JSON.parse(row.followUps) as { q: string; a: string }[],
    createdAt: row.createdAt.toISOString(),
    revision: row.revision, versions,
  };
}
function inputOf(row: Row): BirthInput {
  return {
    birthDate: row.birthDate, birthTime: row.birthTime, tzOffsetMin: row.tzOffsetMin,
    lat: row.lat, lon: row.lon, gender: row.gender, frame: row.frame, hourMode: row.hourMode,
  };
}

const SYSTEM = `你是精通中国传统七政四余（果老星宗）的星命师，断法遵《张果星宗》《果老星宗》，兼参《星学大成》《三辰通载》。
铁律：星盘已由确定性天文排盘引擎算好（十一曜落宫落宿、命宫命度、身宫、三主、庙旺、恩用仇难、化曜、格局、洞微大限），你只能依据给出的盘面解读，绝不改动任何落宫、宿度、庙旺、限运信息；盘上没有的信息不要编造。西洋星座只是参考小节，不得以西洋占星为主体。
权重铁律：星盘为主、背景为次，约七三分。先只看盘面独立得出结论，结论须写清由哪一曜、哪一宫、哪一格局支持；联网查到的现实背景只作次要参照简短核对，不主导结论，绝不因背景已知结局倒推盘义。盘面与背景不一致时以盘面为准并指出。
先给结论，再讲命身三主、逐宫（十二宫逐一）、逐曜要点、行限流年、建议。语言通俗但专业，指出庙旺得失、恩难生克、格局成败，不要空话套话，不要保证结果，不作医疗/投资等确定性断言，结尾提醒仅供传统文化参考、仅供娱乐。`;

type SourceRef = { title: string; url: string; snippet: string };
async function webSearchAll(ctx: Ctx, queries: string[], into: Map<string, SourceRef>) {
  const results = await Promise.all(queries.map((q) => ctx.tool.web_search(q).catch(() => null)));
  for (const r of results) {
    for (const item of r?.content.results ?? []) {
      if (item.url && !into.has(item.url))
        into.set(item.url, { title: item.title, url: item.url, snippet: (item.snippet ?? "").slice(0, 300) });
    }
  }
}

/** 问题涉及具体人物/事件时深查背景（次要参照）；无具体对象则只查事项常识。 */
async function researchBackground(ctx: Ctx, question: string) {
  let entities: string[] = [];
  let queries: string[] = [];
  try {
    const plan = await ctx.inference.complete(
      `用户在七政四余星盘解读中问：「${question}」。请识别问题中出现的具体人物、事件、公司、作品、地点等对象（没有就空数组），并给出联网查背景的搜索词（最多5条，中文为主）：覆盖百科、新闻、官方公告、公众号、微博公开帖、短视频公开标题简介等渠道；有具体对象时包含对象名并指向其经历、现状与公开说法。无具体对象时给出查该事项公开常识的搜索词。`,
      { timeout_secs: 90, schema: z.object({ entities: z.array(z.string()).max(6), queries: z.array(z.string()).min(1).max(5) }) },
    );
    entities = plan.entities; queries = plan.queries;
  } catch {
    queries = [`${question} 背景 现状`];
  }
  const found = new Map<string, SourceRef>();
  await webSearchAll(ctx, queries.slice(0, 5), found);
  if (entities.length && found.size < 10) {
    const round2 = entities.slice(0, 3).flatMap((e) => [`${e} 经历 时间线`, `${e} 最新 现状`, `${e} 微博 公众号 公开说法`]);
    await webSearchAll(ctx, round2.slice(0, 6), found);
  }
  const sources = [...found.values()].slice(0, 8);
  return {
    sources: sources.map(({ title, url }) => ({ title, url })),
    refs: sources.map((x) => `- 《${x.title}》(${x.url})：${x.snippet}`).join("\n"),
  };
}

function realDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month! - 1 && date.getUTCDate() === day &&
    year! >= 1900 && year! <= 2100;
}

function realTime(value: string): boolean {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return Boolean(match && Number(match[1]) < 24 && Number(match[2]) < 60);
}

const birthFields = {
  name: z.string().trim().max(30).default(""),
  gender: z.enum(["男", "女"]),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "请选择出生日期").refine(realDate, "出生日期不存在或超出 1900–2100 年"),
  birthTime: z.string().regex(/^\d{2}:\d{2}$/, "请选择出生时间").refine(realTime, "出生时间不存在"),
  placeName: z.string().trim().max(60).default(""),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  tzOffsetMin: z.number().int().min(-720).max(840).default(480),
  frame: z.enum(["回归", "恒星"]).default("回归"),
  hourMode: z.enum(["真太阳时", "钟表时"]).default("真太阳时"),
};

export const Actions = {
  listProfiles: defineAction({
    description: "列出已存档的生辰档案与星盘（最新在前）。",
    request: z.object({
      limit: z.number().int().positive().max(100).default(50),
      offset: z.number().int().nonnegative().default(0),
      query: z.string().trim().max(100).default(""),
    }),
    response: z.object({ profiles: z.array(profileSchema), total: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const table = schema.profiles;
      const where = args.query
        ? or(sql`instr(lower(${table.name}), lower(${args.query})) > 0`,
              sql`instr(lower(${table.placeName}), lower(${args.query})) > 0`,
              sql`instr(lower(${table.question}), lower(${args.query})) > 0`,
              sql`instr(lower(${table.birthDate}), lower(${args.query})) > 0`)
        : undefined;
      const [[stats], rows] = await Promise.all([
        db.select({ n: count() }).from(table).where(where),
        db.select().from(table).where(where).orderBy(desc(table.id)).limit(args.limit).offset(args.offset),
      ]);
      return { profiles: rows.map(toProfile), total: stats?.n ?? 0 };
    },
  }),

  createProfile: defineAction({
    description: "按出生年月日时、出生地区经纬度、性别确定性排七政四余本命星盘并存档。",
    request: z.object(birthFields),
    response: z.object({ profile: profileSchema }),
    async handler(ctx, args) {
      const input: BirthInput = {
        birthDate: args.birthDate, birthTime: args.birthTime, tzOffsetMin: args.tzOffsetMin,
        lat: args.lat, lon: args.lon, gender: args.gender, frame: args.frame, hourMode: args.hourMode,
      };
      const chart = buildChart(input);
      const [row] = await ctx.db<typeof schema>().insert(schema.profiles).values({
        name: args.name, gender: args.gender, birthDate: args.birthDate, birthTime: args.birthTime,
        placeName: args.placeName, lat: args.lat, lon: args.lon, tzOffsetMin: args.tzOffsetMin,
        frame: args.frame, hourMode: args.hourMode, chart: JSON.stringify(chart),
      }).returning();
      if (!row) throw new Error("排盘存档失败，请重试");
      ctx.invalidateQueries();
      return { profile: toProfile(row) };
    },
  }),

  updateFrame: defineAction({
    description: "切换回归制/恒星制口径重新排盘；旧盘、旧解读与追问会先归档到历史版本，再清空当前解读。",
    request: z.object({ id: z.number().int().positive(), frame: z.enum(["回归", "恒星"]) }),
    response: z.object({ profile: profileSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, args.id));
      if (!row) throw new Error("找不到这份档案");
      const versions = (() => { try { return JSON.parse(row.versions) as unknown[]; } catch { return []; } })();
      versions.push({
        revision: row.revision, kind: "frame", at: new Date().toISOString(), frame: row.frame,
        chart: JSON.parse(row.chart), question: row.question,
        interpretation: row.interpretation ? JSON.parse(row.interpretation) : null,
        followUps: JSON.parse(row.followUps),
      });
      const chart = buildChart({ ...inputOf(row), frame: args.frame });
      const [updated] = await db.update(schema.profiles)
        .set({ frame: args.frame, chart: JSON.stringify(chart), interpretation: null, followUps: "[]", question: "",
          versions: JSON.stringify(versions.slice(-20)), revision: row.revision + 1 })
        .where(and(eq(schema.profiles.id, args.id), eq(schema.profiles.revision, row.revision))).returning();
      if (!updated) throw new Error("这份档案已在另一处更新，请刷新后再切换口径");
      ctx.invalidateQueries();
      return { profile: toProfile(updated) };
    },
  }),

  updateProfile: defineAction({
    description: "Edits a saved birth profile, recalculates the chart, and archives the previous chart and interpretation as a version.",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().max(30).default(""),
      gender: z.enum(["男", "女"]),
      birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "请选择出生日期").refine(realDate, "出生日期不存在或超出 1900–2100 年"),
      birthTime: z.string().regex(/^\d{2}:\d{2}$/, "请选择出生时间").refine(realTime, "出生时间不存在"),
      placeName: z.string().trim().max(60).default(""),
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
      tzOffsetMin: z.number().int().min(-720).max(840).default(480),
      frame: z.enum(["回归", "恒星"]).default("回归"),
      hourMode: z.enum(["真太阳时", "钟表时"]).default("真太阳时"),
    }),
    response: z.object({ profile: profileSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, args.id));
      if (!row) throw new Error("找不到这份档案");
      const versions = (() => { try { return JSON.parse(row.versions) as unknown[]; } catch { return []; } })();
      versions.push({
        revision: row.revision, kind: "edit", at: new Date().toISOString(), frame: row.frame,
        chart: JSON.parse(row.chart), question: row.question,
        interpretation: row.interpretation ? JSON.parse(row.interpretation) : null,
        followUps: JSON.parse(row.followUps),
      });
      const input: BirthInput = {
        birthDate: args.birthDate, birthTime: args.birthTime, tzOffsetMin: args.tzOffsetMin,
        lat: args.lat, lon: args.lon, gender: args.gender, frame: args.frame, hourMode: args.hourMode,
      };
      const chart = buildChart(input);
      const [updated] = await db.update(schema.profiles).set({
        name: args.name, gender: args.gender, birthDate: args.birthDate, birthTime: args.birthTime,
        placeName: args.placeName, lat: args.lat, lon: args.lon, tzOffsetMin: args.tzOffsetMin,
        frame: args.frame, hourMode: args.hourMode, chart: JSON.stringify(chart),
        interpretation: null, followUps: "[]", question: "",
        versions: JSON.stringify(versions.slice(-20)), revision: row.revision + 1,
      }).where(and(eq(schema.profiles.id, args.id), eq(schema.profiles.revision, row.revision))).returning();
      if (!updated) throw new Error("这份档案已在另一处更新，请刷新后再编辑");
      ctx.invalidateQueries();
      return { profile: toProfile(updated) };
    },
  }),

  deleteProfile: defineAction({
    description: "删除一份生辰档案。",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await ctx.db<typeof schema>().delete(schema.profiles).where(eq(schema.profiles.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  flowYear: defineAction({
    description: "计算某档案指定年份的流年：太岁宫、流年十一曜落宫、化曜、小限与当前大限。",
    request: z.object({ id: z.number().int().positive(), year: z.number().int().min(1900).max(2100) }),
    response: z.object({
      flow: z.object({
        year: z.number(), ganzhi: z.string(), lichunIso: z.string(),
        taiSui: z.object({ branch: z.string(), palaceName: z.string() }),
        nominalAge: z.number(), age: z.number(),
        xiaoxian: z.object({ palaceName: z.string(), branch: z.string() }),
        daxianNow: chartSchema.shape.daxian.element,
        stars: z.array(starSchema),
        huayao: huayaoSchema,
        meetings: z.array(z.string()),
      }),
    }),
    async handler(ctx, args) {
      const [row] = await ctx.db<typeof schema>().select().from(schema.profiles).where(eq(schema.profiles.id, args.id));
      if (!row) throw new Error("找不到这份档案");
      const chart = JSON.parse(row.chart) as Chart;
      return { flow: buildFlowYear(inputOf(row), chart, args.year) };
    },
  }),

  interpret: defineAction({
    description: "以星盘为主（约七成）AI 解读本命盘：联网查《张果星宗》等古籍规则交叉核对，问题背景只作次要参照；先结论后逐宫逐曜。",
    request: z.object({
      id: z.number().int().positive(),
      question: z.string().trim().min(1, "请先写下想问的事").max(200),
      length: z.enum(["brief", "medium", "detailed"]).default("medium"),
      provider: providerSchema.optional(),
    }),
    response: z.object({ profile: profileSchema }),
    async handler(ctx, args) {
      ctx = withProvider(ctx, args.provider);
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, args.id));
      if (!row) throw new Error("找不到这份档案");
      const chart = JSON.parse(row.chart) as Chart;
      const chartText = chartToText(row.name, inputOf(row), chart, row.placeName);

      const [bg, classicFound] = await Promise.all([
        researchBackground(ctx, args.question),
        (async () => {
          const found = new Map<string, SourceRef>();
          await webSearchAll(ctx, [
            `张果星宗 命宫${chart.ming.branch} 命度${chart.ming.xiu}宿 断法`,
            `果老星宗 ${chart.ming.lordName}命主 恩星 难星 格局`,
            `七政四余 洞微大限 行限 流年 断法 星学大成`,
          ], found);
          return found;
        })(),
      ]);
      const classicSources = [...classicFound.values()].slice(0, 6);
      const classicRefs = classicSources.map((x) => `- 《${x.title}》：${x.snippet}`).join("\n");

      const bgLimit = args.length === "brief" ? 100 : args.length === "detailed" ? 300 : 180;
      const bgInstruction = bg.sources.length
        ? `联网查到的问题背景资料如下（仅作次要参照，约占三成）：\n${bg.refs}\nbackground 字段只写简短「背景参照」：最多${bgLimit}字，挑最相关的2-4个已证实要点注明出处标题；传闻标注「传闻，未证实」；不要铺陈生平。背景不得主导结论。`
        : "本次联网未能查到该问题的具体背景。background 字段一句话明说查不到具体公开背景即可，不要编造，解读完全以星盘为准。";

      const ai = await ctx.inference.complete(
        `请解读下面这张七政四余本命星盘，回答所问之事：「${args.question}」

${chartText}

${bgInstruction}
${classicRefs ? `\n联网查到的古籍/规则参考（交叉核对用，与盘面冲突时以盘面为准）：\n${classicRefs}` : "\n（本次未能联网查古籍，请依你掌握的《张果星宗》《星学大成》规则解读。）"}

要求：权重星盘约七成、背景约三成。conclusion 先只依据盘面给明确结论并写清哪一曜哪一宫哪一格局支持；mingShen 讲命宫命度身宫与命主度主身主的庙旺得失、恩用仇难；palaces 十二宫逐一（name 用宫名，顺序命宫到相貌），每宫结合宫主、宫中曜庙旺与所问之事；stars 逐曜要点（十一曜，name 用曜名）；xianYun 结合洞微大限讲当前与近几年行限、流年要点（不要编造盘外年份细节）；advice 给可执行建议。${args.length === "brief" ? "篇幅档：简版——每段1-2句，逐宫逐曜每条一句话。" : args.length === "detailed" ? "篇幅档：详版——展开论证格局成败、恩难解救、限运应期，背景仍简短。" : "篇幅档：中版——每段3-5句，逐宫逐曜2句左右。"}`,
        {
          system: SYSTEM, timeout_secs: 280,
          schema: interpretationSchema.omit({ sources: true, backgroundSources: true, searched: true }),
        },
      );
      const interpretation = {
        ...ai,
        sources: classicSources.map(({ title, url }) => ({ title, url })),
        backgroundSources: bg.sources,
        searched: classicSources.length > 0,
      };
      const versions = (() => { try { return JSON.parse(row.versions) as unknown[]; } catch { return []; } })();
      if (row.interpretation) versions.push({
        revision: row.revision, kind: "interpret", at: new Date().toISOString(), frame: row.frame,
        chart: JSON.parse(row.chart), question: row.question,
        interpretation: JSON.parse(row.interpretation), followUps: JSON.parse(row.followUps),
      });
      const [updated] = await db.update(schema.profiles)
        .set({ interpretation: JSON.stringify(interpretation), question: args.question,
          versions: JSON.stringify(versions.slice(-20)), revision: row.revision + 1 })
        .where(and(eq(schema.profiles.id, args.id), eq(schema.profiles.revision, row.revision))).returning();
      if (!updated) throw new Error("这份档案已在另一处更新，请刷新后再解读");
      ctx.invalidateQueries();
      return { profile: toProfile(updated) };
    },
  }),

  followUp: defineAction({
    description: "围绕已排星盘追问：以原盘分析为主，追问涉及的新背景只作次要参照简短核实。",
    request: z.object({ id: z.number().int().positive(), question: z.string().trim().min(1).max(200), provider: providerSchema.optional() }),
    response: z.object({ profile: profileSchema }),
    async handler(ctx, args) {
      ctx = withProvider(ctx, args.provider);
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, args.id));
      if (!row) throw new Error("找不到这份档案");
      const chart = JSON.parse(row.chart) as Chart;
      const prev = row.interpretation ? (JSON.parse(row.interpretation) as { conclusion?: string }) : null;
      const bg = await researchBackground(ctx, `原问题：${row.question || "整体命盘"}。追问：${args.question}`);
      const answer = await ctx.inference.complete(
        `星盘如下：
${chartToText(row.name, inputOf(row), chart, row.placeName)}
${prev?.conclusion ? `原结论：${prev.conclusion}\n` : ""}${bg.sources.length ? `追问相关背景资料（仅次要参照，区分事实与传闻，查不到不要编）：\n${bg.refs}\n` : "（追问背景未能查到具体公开资料，如实说明，不要编造。）\n"}追问：${args.question}
请只围绕本盘回答，权重星盘约七成、背景约三成：先引用具体宫曜格局与行限、写清依据，再一两句背景参照核对；不得改盘，不得因背景倒推盘义。`,
        { system: SYSTEM, timeout_secs: 240, schema: z.object({ answer: z.string() }) },
      );
      const answerText = bg.sources.length
        ? `${answer.answer}\n\n背景参考来源：\n${bg.sources.map((x) => `- ${x.title} ${x.url}`).join("\n")}`
        : answer.answer;
      const versions = (() => { try { return JSON.parse(row.versions) as unknown[]; } catch { return []; } })();
      versions.push({
        revision: row.revision, kind: "followUp", at: new Date().toISOString(), frame: row.frame,
        chart: JSON.parse(row.chart), question: row.question,
        interpretation: row.interpretation ? JSON.parse(row.interpretation) : null,
        followUps: JSON.parse(row.followUps),
      });
      const followUps = [...(JSON.parse(row.followUps) as { q: string; a: string }[]), { q: args.question, a: answerText }];
      const [updated] = await db.update(schema.profiles)
        .set({ followUps: JSON.stringify(followUps), versions: JSON.stringify(versions.slice(-20)), revision: row.revision + 1 })
        .where(and(eq(schema.profiles.id, args.id), eq(schema.profiles.revision, row.revision))).returning();
      if (!updated) throw new Error("这份档案已在另一处更新，请刷新后再追问");
      ctx.invalidateQueries();
      return { profile: toProfile(updated) };
    },
  }),

  restoreVersion: defineAction({
    description: "Restores one archived version of a qizheng profile (frame, chart, interpretation and follow-ups). Current state is archived first.",
    request: z.object({ id: z.number().int().positive(), revision: z.number().int().nonnegative() }),
    response: z.object({ profile: profileSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, args.id));
      if (!row) throw new Error("找不到这份档案");
      const versions = (() => { try { return JSON.parse(row.versions) as Array<Record<string, unknown>>; } catch { return []; } })();
      const target = versions.find((item) => item.revision === args.revision);
      if (!target) throw new Error("找不到这个历史版本");
      const next = [...versions, {
        revision: row.revision, kind: "restore", at: new Date().toISOString(), frame: row.frame,
        chart: JSON.parse(row.chart), question: row.question,
        interpretation: row.interpretation ? JSON.parse(row.interpretation) : null,
        followUps: JSON.parse(row.followUps),
      }];
      const [updated] = await db.update(schema.profiles).set({
        frame: (target.frame as "回归" | "恒星" | undefined) ?? row.frame,
        chart: target.chart ? JSON.stringify(target.chart) : row.chart,
        question: typeof target.question === "string" ? target.question : row.question,
        interpretation: target.interpretation == null ? null : JSON.stringify(target.interpretation),
        followUps: JSON.stringify(target.followUps ?? []),
        versions: JSON.stringify(next.slice(-20)), revision: row.revision + 1,
      }).where(and(eq(schema.profiles.id, args.id), eq(schema.profiles.revision, row.revision))).returning();
      if (!updated) throw new Error("这份档案已在另一处更新，请刷新后再恢复");
      ctx.invalidateQueries();
      return { profile: toProfile(updated) };
    },
  }),
} satisfies ActionsModule;

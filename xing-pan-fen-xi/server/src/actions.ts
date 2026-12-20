import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";
import { buildChart, buildFlowYear, chartToText, type BirthInput, type Chart } from "./qizheng";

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
const profileSchema = z.object({
  id: z.number(), name: z.string(), gender: z.enum(["男", "女"]),
  birthDate: z.string(), birthTime: z.string(), placeName: z.string(),
  lat: z.number(), lon: z.number(), tzOffsetMin: z.number(),
  frame: z.enum(["回归", "恒星"]), hourMode: z.enum(["真太阳时", "钟表时"]),
  chart: chartSchema, question: z.string(),
  interpretation: interpretationSchema.nullable(),
  followUps: z.array(z.object({ q: z.string(), a: z.string() })),
  createdAt: z.string(),
});
type Profile = z.infer<typeof profileSchema>;
type Row = typeof schema.profiles.$inferSelect;

function toProfile(row: Row): Profile {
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

const birthFields = {
  name: z.string().trim().max(30).default(""),
  gender: z.enum(["男", "女"]),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "请选择出生日期"),
  birthTime: z.string().regex(/^\d{2}:\d{2}$/, "请选择出生时间"),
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
    request: z.object({ limit: z.number().int().positive().max(100).default(50) }),
    response: z.object({ profiles: z.array(profileSchema) }),
    async handler(ctx, args) {
      const rows = await ctx.db<typeof schema>().select().from(schema.profiles)
        .orderBy(desc(schema.profiles.id)).limit(args.limit);
      return { profiles: rows.map(toProfile) };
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
    description: "切换回归制/恒星制口径重新排盘（保留原解读时请注意口径已变，解读会被清空）。",
    request: z.object({ id: z.number().int().positive(), frame: z.enum(["回归", "恒星"]) }),
    response: z.object({ profile: profileSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, args.id));
      if (!row) throw new Error("找不到这份档案");
      const chart = buildChart({ ...inputOf(row), frame: args.frame });
      const [updated] = await db.update(schema.profiles)
        .set({ frame: args.frame, chart: JSON.stringify(chart), interpretation: null, followUps: "[]", question: "" })
        .where(eq(schema.profiles.id, args.id)).returning();
      ctx.invalidateQueries();
      return { profile: toProfile(updated ?? row) };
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
    }),
    response: z.object({ profile: profileSchema }),
    async handler(ctx, args) {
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
      const [updated] = await db.update(schema.profiles)
        .set({ interpretation: JSON.stringify(interpretation), question: args.question })
        .where(eq(schema.profiles.id, args.id)).returning();
      ctx.invalidateQueries();
      return { profile: toProfile(updated ?? row) };
    },
  }),

  followUp: defineAction({
    description: "围绕已排星盘追问：以原盘分析为主，追问涉及的新背景只作次要参照简短核实。",
    request: z.object({ id: z.number().int().positive(), question: z.string().trim().min(1).max(200) }),
    response: z.object({ profile: profileSchema }),
    async handler(ctx, args) {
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
      const followUps = [...(JSON.parse(row.followUps) as { q: string; a: string }[]), { q: args.question, a: answerText }];
      const [updated] = await db.update(schema.profiles)
        .set({ followUps: JSON.stringify(followUps) })
        .where(eq(schema.profiles.id, args.id)).returning();
      ctx.invalidateQueries();
      return { profile: toProfile(updated ?? row) };
    },
  }),
} satisfies ActionsModule;

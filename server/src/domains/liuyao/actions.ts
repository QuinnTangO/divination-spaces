import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, count, desc, eq, or, sql } from "drizzle-orm";
import * as schema from "./schema";
import { analyzeChart, buildChart, chartToText, pillarsAt, type Chart } from "./liuyao";
import { providerSchema } from "../../../../shared/provider";
import { withProvider } from "../../shared/ai/provider";

const lineSchema = z.object({
  pos: z.number(), value: z.number(), yang: z.boolean(), moving: z.boolean(),
  liushen: z.string(), liuqin: z.string(), najia: z.string(), branch: z.string(),
  element: z.string(), shiYing: z.string(), wangShuai: z.string(),
  states: z.array(z.string()), fushen: z.string().nullable(), marks: z.array(z.string()).optional(),
  changed: z.object({ yang: z.boolean(), liuqin: z.string(), najia: z.string(), element: z.string() }).nullable(),
});
const chartSchema = z.object({
  pillars: z.object({
    year: z.string(), month: z.string(), day: z.string(), hour: z.string(),
    monthBranch: z.string(), dayBranch: z.string(), dayStem: z.string(),
    xunKong: z.array(z.string()), dateLabel: z.string(),
  }),
  benName: z.string(), bianName: z.string().nullable(),
  palace: z.string(), palaceElement: z.string(), stage: z.string(),
  shi: z.number(), ying: z.number(), upper: z.string(), lower: z.string(),
  lines: z.array(lineSchema), movingCount: z.number(),
  guaShen: z.object({ branch: z.string(), element: z.string(), liuqin: z.string() }).optional(),
  shenSha: z.array(z.object({ name: z.string(), branch: z.string(), note: z.string() })).optional(),
  patterns: z.array(z.object({ tag: z.string(), detail: z.string() })).optional(),
});
const interpretationSchema = z.object({
  conclusion: z.string(),
  trend: z.string(),
  yongshen: z.string(),
  wangshuai: z.string(),
  dongbian: z.string(),
  shiying: z.string(),
  lines: z.array(z.object({ pos: z.string(), text: z.string() })),
  yingqi: z.string(),
  advice: z.string(),
  sources: z.array(z.object({ title: z.string(), url: z.string() })),
  searched: z.boolean(),
  background: z.string().optional(),
  backgroundSources: z.array(z.object({ title: z.string(), url: z.string() })).optional(),
  mode: z.enum(["najia", "wenzi"]).optional(),
});
export const readingSchema = z.object({
  id: z.number(), question: z.string(), category: z.string(),
  lines: z.array(z.number()), chart: chartSchema,
  interpretation: interpretationSchema.nullable(),
  followUps: z.array(z.object({ q: z.string(), a: z.string() })), outcome: z.string(), outcomeNote: z.string(),
  createdAt: z.string(),
  revision: z.number().optional(),
  versions: z.array(z.object({
    revision: z.number(), kind: z.enum(["interpret", "followUp", "outcome", "restore"]), at: z.string(),
    interpretation: interpretationSchema.nullable().optional(),
    followUps: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
    outcome: z.string().optional(), outcomeNote: z.string().optional(),
  })).optional(),
});
type Reading = z.infer<typeof readingSchema>;

function toReading(row: typeof schema.readings.$inferSelect): Reading {
  const versions = (() => {
    try { return JSON.parse(row.versions || "[]") as Reading["versions"]; } catch { return []; }
  })();
  return {
    id: row.id, question: row.question, category: row.category,
    lines: JSON.parse(row.lines) as number[],
    chart: JSON.parse(row.chart) as Chart,
    interpretation: row.interpretation ? (JSON.parse(row.interpretation) as Reading["interpretation"]) : null,
    followUps: JSON.parse(row.followUps) as Reading["followUps"],
    outcome: row.outcome ?? "", outcomeNote: row.outcomeNote ?? "", createdAt: row.createdAt.toISOString(),
    revision: row.revision, versions,
  };
}

const SYSTEM = `你是精通六爻纳甲筮法的断卦师，断法遵《增删卜易》，装卦遵《卜筮正宗》，兼参《黄金策》。
铁律：卦盘已由确定性排盘引擎算好，你只能依据给出的卦盘解读，绝不改动卦名、世应、纳甲、六亲、六神、动爻、旬空等任何盘面信息；盘上没有的信息不要编造。
先给结论（吉凶趋势、成败判断、应期要点），再依次讲取用神、旺衰、动变生克、世应关系、逐爻含义、应期推断、建议。
用神取法：事业官鬼、财运妻财、感情男占妻财女占官鬼（未明性别则世应合参并说明）、健康官鬼为病/子孙为药、出行世爻与父母（车船文书）合参；用神不上卦看伏神。
权重铁律：卦象为主、背景为次，约七三分。先只看卦盘（用神、旺衰、动变、世应、格局、应期候选）独立得出结论，结论须写清由哪一爻、哪一象支持；联网查到的现实背景只作次要参照，用来核对、落地与提醒，不主导结论，绝不因背景里已知的结局或现状倒推、改写卦义。卦象与背景不一致时以卦象为准，并明确指出不一致之处。背景部分篇幅不得超过全文约三成。
语言通俗但专业，指出关键爻的生克冲合空破，不要空话套话，不要保证结果，结尾提醒仅供传统文化参考。`;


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

/** 解读前深查问题背景：先识别人物/事件/公司/作品/地点，再多轮多关键词查公开资讯拼时间线。 */
async function researchBackground(ctx: Ctx, question: string, category: string) {
  let entities: string[] = [];
  let queries: string[] = [];
  let hasSpecific = false;
  try {
    const plan = await ctx.inference.complete(
      `用户在六爻占卦中问：「${question}」（类别：${category}）。请识别问题中出现的具体人物、事件、公司、作品、地点、组织等对象（没有就空数组），并给出联网深查背景的搜索词（最多6条，中文为主）：要覆盖百科、新闻报道、官方公告、公众号文章、微博公开帖、抖音/快手/B站公开标题简介、粉丝社区整理等渠道；有具体对象时搜索词应包含对象名并分别指向其经历时间线、关键共同经历、转折点、现状近况、公开说法原话。无具体对象时，给出查该事项公开常识/行业资讯的搜索词。`,
      {
        timeout_secs: 90,
        schema: z.object({
          hasSpecific: z.boolean(),
          entities: z.array(z.string()).max(6),
          queries: z.array(z.string()).min(1).max(6),
        }),
      },
    );
    entities = plan.entities; queries = plan.queries; hasSpecific = plan.hasSpecific;
  } catch {
    queries = [`${question} 背景`, `${category} 资讯 现状`];
  }
  const found = new Map<string, SourceRef>();
  await webSearchAll(ctx, queries.slice(0, 6), found);
  // 第二轮：针对每个具体对象补查时间线/现状/原话/社交平台公开内容
  if (entities.length && found.size < 14) {
    const round2: string[] = [];
    for (const e of entities.slice(0, 3)) {
      round2.push(`${e} 经历 时间线`, `${e} 最新 现状 近况`, `${e} 采访 原话 公开说法`, `${e} 微博 抖音 B站 公众号`);
    }
    await webSearchAll(ctx, round2.slice(0, 8), found);
  }
  const sources = [...found.values()].slice(0, 8);
  const refs = sources.map((x) => `- 《${x.title}》(${x.url})：${x.snippet}`).join("\n");
  return { entities, hasSpecific, sources: sources.map(({ title, url }) => ({ title, url })), refs };
}

export const Actions = {
  listReadings: defineAction({
    description: "列出已存档的卦例（最新在前）。",
    request: z.object({
      limit: z.number().int().positive().max(100).default(50),
      offset: z.number().int().nonnegative().default(0),
      query: z.string().trim().max(100).default(""),
    }),
    response: z.object({ readings: z.array(readingSchema), total: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const table = schema.readings;
      const where = args.query
        ? or(sql`instr(lower(${table.question}), lower(${args.query})) > 0`,
              sql`instr(lower(${table.category}), lower(${args.query})) > 0`,
              sql`instr(lower(${table.chart}), lower(${args.query})) > 0`,
              sql`instr(lower(${table.interpretation}), lower(${args.query})) > 0`)
        : undefined;
      const [[stats], rows] = await Promise.all([
        db.select({ n: count() }).from(table).where(where),
        db.select().from(table).where(where).orderBy(desc(table.id)).limit(args.limit).offset(args.offset),
      ]);
      return { readings: rows.map(toReading), total: stats?.n ?? 0 };
    },
  }),

  createReading: defineAction({
    description: "按六爻爻值（6老阴7少阳8少阴9老阳，初爻到上爻）确定性排盘并存档一卦；手动录入已有卦可传原起卦时间 castAt（ISO，含时区），干支按该时刻装卦。",
    request: z.object({
      question: z.string().trim().min(1, "请先写下你要问的事").max(120),
      category: z.enum(["事业", "财运", "感情", "健康", "出行", "其他"]),
      lines: z.array(z.number().int().min(6).max(9)).length(6),
      castAt: z.string().trim().max(40).optional(),
    }),
    response: z.object({ reading: readingSchema }),
    async handler(ctx, args) {
      let at = new Date();
      if (args.castAt) {
        const parsed = new Date(args.castAt);
        if (Number.isNaN(parsed.getTime())) throw new Error("原起卦时间格式不对，请重新选择");
        if (parsed.getTime() > Date.now() + 5 * 60_000) throw new Error("原起卦时间不能在未来，请核对");
        const year = parsed.getUTCFullYear();
        if (year < 1900 || year > 2100) throw new Error("原起卦时间请选 1900–2100 年之间");
        at = parsed;
      }
      const chart = buildChart(args.lines, at);
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.readings).values({
        question: args.question, category: args.category,
        lines: JSON.stringify(args.lines), chart: JSON.stringify(chart),
        createdAt: at,
      }).returning();
      if (!row) throw new Error("存档失败，请重试");
      ctx.invalidateQueries();
      return { reading: toReading(row) };
    },
  }),

  interpret: defineAction({
    description: "以卦象为主（约七成）对已存档卦例做 AI 解读：先只看卦盘得出结论并写清爻象依据，联网背景只作次要参照（约三成）简短核实，冲突时以卦象为准。",
    request: z.object({
      id: z.number().int().positive(),
      length: z.enum(["brief", "medium", "detailed"]).default("medium"),
      mode: z.enum(["najia", "wenzi"]).default("najia"),
      classicText: z.string().max(6000).default(""),
      provider: providerSchema.optional(),
    }),
    response: z.object({ reading: readingSchema }),
    async handler(ctx, args) {
      ctx = withProvider(ctx, args.provider);
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.readings).where(eq(schema.readings.id, args.id));
      if (!row) throw new Error("找不到这一卦");
      const chart = JSON.parse(row.chart) as Chart;
      const chartText = chartToText(row.question, row.category, chart);
      const analysis = analyzeChart(chart, row.category);
      const analysisText = [
        `确定性分析（引擎算定，解读必须引用）：用神取${analysis.yongshenLabel}，落位：${analysis.yongshenDesc}。`,
        `原神（生用神）：${analysis.yuan.join("、") || "无"}；忌神（克用神）：${analysis.ji.join("、") || "无"}；仇神（克原神生忌神）：${analysis.chou.join("、") || "无"}。`,
        `应期候选（确定性规则）：${analysis.yingqi.map((y) => `${y.branch}（${y.rule}：${y.reason}）`).join("；")}`,
      ].join("\n");

      // 1) 深查问题背景（多轮多关键词）
      const bg = await researchBackground(ctx, row.question, row.category);

      // 2) 查古籍规则交叉核对
      let sources: { title: string; url: string }[] = [];
      let refs = "";
      try {
        const queries = [
          `六爻 ${chart.benName} 增删卜易 断卦 用神`,
          `六爻纳甲 ${row.category} 取用神 卜筮正宗 黄金策 规则`,
        ];
        const results = await Promise.all(queries.map((q) => ctx.tool.web_search(q).catch(() => null)));
        const seen = new Set<string>();
        for (const r of results) {
          for (const item of r?.content.results ?? []) {
            if (item.url && !seen.has(item.url) && sources.length < 6) {
              seen.add(item.url);
              sources.push({ title: item.title, url: item.url });
              if (item.snippet) refs += `\n- 《${item.title}》：${item.snippet.slice(0, 300)}`;
            }
          }
        }
      } catch { sources = []; }

      const bgLimit = args.length === "brief" ? 120 : args.length === "detailed" ? 320 : 200;
      const bgInstruction = bg.sources.length
        ? `联网查到的问题背景资料如下（仅作次要参照，约占解读三成）：
${bg.refs}
background 字段只写简短「背景参照」：最多${bgLimit}字，只挑与所问之事最相关的 2-4 个已证实要点（现状/关键节点），注明出处标题；传闻只在确有必要时一句带过并标注「传闻，未证实」；不要铺陈完整时间线，不要复述人物生平。背景不得主导结论：先由卦盘独立断出结论，再用背景核对落地；不得因背景已知的结局倒推卦义；卦象与背景不一致时以卦象为准，并在 background 或 conclusion 中明确指出不一致。`
        : `本次联网未能查到该问题的具体背景资料。background 字段一句话明说查不到具体公开背景即可（不要编造），解读完全以卦象为准。`;
      const modeInstruction = args.mode === "wenzi"
        ? `断法：文辞义理模式。以《周易》卦辞、动爻爻辞、象传义理为据展开，不用纳甲生克那一套（两套不混）：yongshen 写卦辞主旨与本卦义理核心；wangshuai 写时位与卦象处境；dongbian 写动爻爻辞的转折之义；shiying 写内外卦关系与象传启示；lines 逐爻以爻辞义理讲（静爻简述其位义）。经文原文：
${args.classicText || "（未提供经文，请依你掌握的《周易》原文，引用须准确，不确定的爻辞不要逐字引用）"}`
        : `断法：纳甲断卦模式。yongshen 写取何爻为用神及理由（引用确定性分析的用神落位与原忌仇）；wangshuai 结合月建日辰论旺衰空破；dongbian 论动爻变爻生克回头生克；shiying 论世应生克合冲；lines 逐爻六条（pos 如「上爻」，自上而下），每条以该爻六亲六神纳甲状态与生克冲合空破为主讲与所问之事的关系，背景至多一句带过、不得喧宾夺主。`;

      const ai = await ctx.inference.complete(
        `请断下面这一卦。

${chartText}

${analysisText}

${bgInstruction}
${refs ? `
联网查到的古籍/规则参考（交叉核对用，与盘面冲突时以盘面为准）：${refs}` : "\n（本次未能联网查古籍，请依你掌握的《增删卜易》《卜筮正宗》规则断卦。）"}

要求：权重卦象约七成、背景约三成。conclusion 先只依据卦盘给明确结论（成败/吉凶趋势），并写清由哪一爻、哪一象（用神旺衰/动变/世应/格局）支持，不得以背景已知结局为结论理由；trend 依卦象写趋势走向；${modeInstruction}yingqi 必须引用确定性应期候选（列出候选日支与规则理由判断快慢，背景只作旁证，不要编造具体阳历日期）；advice 依卦象给可执行建议。${args.length === "brief" ? "篇幅档：简版——每段1-2句，逐爻每条一句话，只讲关键；背景参照一两句即可。" : args.length === "detailed" ? "篇幅档：详版——每段展开论证，引用格局（进退神/回头生克/三合/入墓/神煞/卦身）与古籍规则，逐爻详细，背景参照仍简短（不超过三成），详版的篇幅加在卦象推演上。" : "篇幅档：中版——每段3-5句，逐爻2句左右，背景参照简短列要点。"}`,
        {
          system: SYSTEM, timeout_secs: 280,
          schema: interpretationSchema.omit({ sources: true, searched: true, backgroundSources: true, mode: true }).extend({ background: z.string() }),
        },
      );
      const interpretation = { ...ai, sources, searched: sources.length > 0, backgroundSources: bg.sources, mode: args.mode };
      // 旧版解读先归档到 versions，再以 revision 条件更新，避免多窗口并发覆盖。
      const versions = (() => { try { return JSON.parse(row.versions) as unknown[]; } catch { return []; } })();
      if (row.interpretation) versions.push({
        revision: row.revision, kind: "interpret", at: new Date().toISOString(),
        interpretation: JSON.parse(row.interpretation), followUps: JSON.parse(row.followUps),
        outcome: row.outcome, outcomeNote: row.outcomeNote,
      });
      const [updated] = await db.update(schema.readings)
        .set({ interpretation: JSON.stringify(interpretation), versions: JSON.stringify(versions.slice(-20)), revision: row.revision + 1 })
        .where(and(eq(schema.readings.id, args.id), eq(schema.readings.revision, row.revision))).returning();
      if (!updated) throw new Error("这一卦已在另一处更新，请刷新后再解读");
      ctx.invalidateQueries();
      return { reading: toReading(updated) };
    },
  }),

  followUp: defineAction({
    description: "围绕已存档的一卦追问：以原卦盘分析为主回答，追问涉及的新背景只作次要参照简短核实。",
    request: z.object({ id: z.number().int().positive(), question: z.string().trim().min(1).max(200), provider: providerSchema.optional() }),
    response: z.object({ reading: readingSchema }),
    async handler(ctx, args) {
      ctx = withProvider(ctx, args.provider);
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.readings).where(eq(schema.readings.id, args.id));
      if (!row) throw new Error("找不到这一卦");
      const chart = JSON.parse(row.chart) as Chart;
      const prev = row.interpretation ? JSON.parse(row.interpretation) as { conclusion?: string; background?: string } : null;
      const analysis = analyzeChart(chart, row.category);
      // 追问同样先查再答：涉及新人物/新事件先补查背景
      const bg = await researchBackground(ctx, `原问题：${row.question}。追问：${args.question}`, row.category);
      const answer = await ctx.inference.complete(
        `原卦如下：
${chartToText(row.question, row.category, chart)}
用神：${analysis.yongshenDesc}；应期候选：${analysis.yingqi.map((y) => `${y.branch}(${y.rule})`).join("、")}
${prev?.conclusion ? `原结论：${prev.conclusion}
` : ""}${prev?.background ? `原背景参照：${prev.background.slice(0, 1200)}
` : ""}${bg.sources.length ? `追问相关背景资料（仅次要参照，区分事实与传闻，传闻标注未证实，查不到的不要编）：
${bg.refs}
` : "（追问背景未能查到具体公开资料，如实说明，不要编造。）\n"}追问：${args.question}
请只围绕本卦回答追问，权重卦象约七成、背景约三成：先引用具体爻位生克与应期候选、写清哪爻哪象支持你的判断，再用一两句背景参照核对落地；不得因背景已知结局倒推卦义，卦象与背景不一致时以卦象为准并指出。不要另起新卦，不要改盘。`,
        { system: SYSTEM, timeout_secs: 240, schema: z.object({ answer: z.string() }) },
      );
      const answerText = bg.sources.length
        ? `${answer.answer}

背景参考来源：
${bg.sources.map((x) => `- ${x.title} ${x.url}`).join("\n")}`
        : answer.answer;
      const versions = (() => { try { return JSON.parse(row.versions) as unknown[]; } catch { return []; } })();
      versions.push({
        revision: row.revision, kind: "followUp", at: new Date().toISOString(),
        interpretation: row.interpretation ? JSON.parse(row.interpretation) : null,
        followUps: JSON.parse(row.followUps), outcome: row.outcome, outcomeNote: row.outcomeNote,
      });
      const followUps = [...(JSON.parse(row.followUps) as { q: string; a: string }[]), { q: args.question, a: answerText }];
      const [updated] = await db.update(schema.readings)
        .set({ followUps: JSON.stringify(followUps), versions: JSON.stringify(versions.slice(-20)), revision: row.revision + 1 })
        .where(and(eq(schema.readings.id, args.id), eq(schema.readings.revision, row.revision))).returning();
      if (!updated) throw new Error("这一卦已在另一处更新，请刷新后再追问");
      ctx.invalidateQueries();
      return { reading: toReading(updated) };
    },
  }),

  restoreVersion: defineAction({
    description: "Restores one archived version of a saved liuyao reading. The current state is archived first.",
    request: z.object({ id: z.number().int().positive(), revision: z.number().int().nonnegative() }),
    response: z.object({ reading: readingSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.readings).where(eq(schema.readings.id, args.id));
      if (!row) throw new Error("找不到这一卦");
      const versions = (() => { try { return JSON.parse(row.versions) as Array<Record<string, unknown>>; } catch { return []; } })();
      const target = versions.find((item) => item.revision === args.revision);
      if (!target) throw new Error("找不到这个历史版本");
      const next = [...versions, {
        revision: row.revision, kind: "restore", at: new Date().toISOString(),
        interpretation: row.interpretation ? JSON.parse(row.interpretation) : null,
        followUps: JSON.parse(row.followUps), outcome: row.outcome, outcomeNote: row.outcomeNote,
      }];
      const [updated] = await db.update(schema.readings).set({
        interpretation: target.interpretation == null ? null : JSON.stringify(target.interpretation),
        followUps: JSON.stringify(target.followUps ?? []),
        outcome: typeof target.outcome === "string" ? target.outcome : "",
        outcomeNote: typeof target.outcomeNote === "string" ? target.outcomeNote : "",
        versions: JSON.stringify(next.slice(-20)), revision: row.revision + 1,
      }).where(and(eq(schema.readings.id, args.id), eq(schema.readings.revision, row.revision))).returning();
      if (!updated) throw new Error("这一卦已在另一处更新，请刷新后再恢复");
      ctx.invalidateQueries();
      return { reading: toReading(updated) };
    },
  }),

  todayInfo: defineAction({
    description: "返回此刻北京时间干支四柱、月建日辰旬空，供首页今日干支卡展示。",
    request: z.object({}),
    response: z.object({ pillars: chartSchema.shape.pillars }),
    async handler() { return { pillars: pillarsAt(new Date()) }; },
  }),

  setOutcome: defineAction({
    description: "记录一卦的实际结果复盘（应验/部分应验/未应验/待验证 + 备注）。",
    request: z.object({
      id: z.number().int().positive(),
      outcome: z.enum(["", "应验", "部分应验", "未应验", "待验证"]),
      outcomeNote: z.string().trim().max(300),
    }),
    response: z.object({ reading: readingSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [updated] = await db.update(schema.readings)
        .set({ outcome: args.outcome, outcomeNote: args.outcomeNote })
        .where(eq(schema.readings.id, args.id)).returning();
      if (!updated) throw new Error("找不到这一卦");
      ctx.invalidateQueries();
      return { reading: toReading(updated) };
    },
  }),

  deleteReading: defineAction({
    description: "删除一条卦例存档。",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await ctx.db<typeof schema>().delete(schema.readings).where(eq(schema.readings.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;

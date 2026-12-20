import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { count, desc, eq, inArray, or, sql } from "drizzle-orm";
import * as schema from "./schema";
import { dailyCard, verifyDraw } from "../../../../shared/tarot";
import { providerSchema } from "../../../../shared/provider";
import { withProvider } from "../../shared/ai/provider";
import { ALL_CARDS, SPREADS, STYLES, cardById, cardDetail, type SpreadKey } from "./cards";

const cardIds = new Set(ALL_CARDS.map(card => card.id));
const drawnCard = z.object({
  cardId: z.string().refine(id => cardIds.has(id), "无法识别这张塔罗牌"),
  reversed: z.boolean(),
  position: z.string().trim().min(1).max(40),
  // 旧记录无此字段；新抽牌保留原始牌序中的位置，供种子重放。
  pickedIndex: z.number().int().min(0).max(77).optional(),
});
const storedCards = z.array(drawnCard).min(1).max(13).refine(cards =>
  new Set(cards.map(card => card.cardId)).size === cards.length, "重复的牌面");
const customPositions = z.array(z.string().trim().min(1).max(12)).min(1).max(13);
const background = z.object({
  needed: z.boolean(),
  subjects: z.array(z.string()),
  overview: z.string(),
  timeline: z.array(z.object({
    period: z.string(),
    event: z.string(),
    // 已证实=百科/新闻/官方等可核对；公开说法=当事人或媒体公开表述；粉丝传闻=粉丝站/短视频等未经证实说法
    credibility: z.enum(["已证实", "公开说法", "粉丝传闻", "待核实"]),
    basis: z.string(),
  })),
  gaps: z.array(z.string()),
});
const interpretation = z.object({
  // 新解读：conclusion 为先给出的结论；overview 仅兼容旧记录（旧版整体解读）
  conclusion: z.string().optional(),
  overview: z.string().optional(),
  perCard: z.array(z.object({ position: z.string(), cardName: z.string(), text: z.string() })),
  advice: z.string(),
  tags: z.array(z.string()),
  background: background.optional(),
});
const sourceItem = z.object({
  title: z.string(),
  url: z.string(),
  cardName: z.string(),
  channel: z.string().optional(),
  domain: z.string().optional(),
  kind: z.enum(["牌义", "背景"]).optional(),
  subject: z.string().optional(),
});
export const readingOut = z.object({
  id: z.number(),
  question: z.string(),
  direction: z.string(),
  spread: z.string(),
  cards: storedCards,
  interpretation,
  sources: z.array(sourceItem),
  style: z.string(),
  spreadName: z.string(),
  shuffleSeed: z.string(),
  source: z.string(),
  createdAt: z.string(),
  followups: z.array(z.object({
    id: z.number(), question: z.string(), answer: z.string(), createdAt: z.string(),
    sources: z.array(sourceItem),
  })),
});

function readJson<T extends z.ZodType>(raw: string, structure: T): z.output<T> {
  try { return structure.parse(JSON.parse(raw)); }
  catch { throw new Error("记录读取失败，请从备份中恢复这一条记录"); }
}
const storedSources = z.array(sourceItem);
const cachedSnippets = z.array(z.object({ channel: z.string(), domain: z.string(), text: z.string() }));

type ReadingRow = typeof schema.readings.$inferSelect;

function toReading(row: ReadingRow, followups: Array<typeof schema.followups.$inferSelect> = []) {
  return {
    id: row.id,
    question: row.question,
    direction: row.direction,
    spread: row.spread,
    cards: readJson(row.cardsJson, storedCards),
    interpretation: readJson(row.interpretationJson, interpretation),
    sources: readJson(row.sourcesJson, storedSources),
    style: row.style ?? "全盘合成",
    spreadName: row.spreadName ?? "",
    shuffleSeed: row.shuffleSeed ?? "",
    source: row.source ?? "抽牌",
    createdAt: row.createdAt.toISOString(),
    followups: followups.map((f) => ({
      id: f.id, question: f.question, answer: f.answer, createdAt: f.createdAt.toISOString(),
      sources: readJson(f.sourcesJson || "[]", storedSources),
    })),
  };
}

const SYSTEM = `你是一位温柔、专业的中文塔罗解读师。解读是自我反思与娱乐参考，不是命运预言。
权重铁律（最重要）：牌面为主、背景为次，约七三分。解读的主体永远是抽到的牌——先只看牌（牌义、正逆位、牌位、牌与牌的组合）得出结论与逐张分析；背景查证只是次要参照，用来核对、补充语境，绝不能主导结论，更不能因为背景里已有已知结局，就倒过来把牌义往结局上套。结论里复述背景经历、拿背景当论据的写法一律禁止；背景内容只出现在简短的背景核实小节里。牌面与背景不一致时以牌面为准，并把差异明确指出来。
要求：
- 先读取全部抽出的牌，只凭牌面给出直接回答问题的结论；结论每一句核心判断都要能指回具体牌，句中或句末点明是哪张牌支持的（如「……（方向牌·星星正位）」），不要堆砌标注。结论之后再逐张讲每张牌在对应牌位的含义，不要把逐张分析写进结论里重复。
- 紧扣用户的问题、解读方向、每个牌位与正逆位，综合多个渠道的联网牌义摘录与内置牌义：各渠道一致的观点合并采用，出现分歧时以更贴合牌位与解读方向的说法为准；不逐字复制摘录，不编造未提供的来源说法。
- 问题涉及具体人物/团体/事件/作品时，背景只作次要核实：依据提供的多渠道背景摘录（百科、新闻、公众号、短视频平台公开内容、微博公开帖、粉丝站整理、节目采访等）简短整理核实小节，篇幅明显小于牌面分析；背景事实只能来自摘录，摘录里没有的经历、原话、时间点绝不凭记忆补写，查不到的部分如实列入 gaps。区分已证实事实、公开说法与粉丝传闻并标注可信度，传闻不得写成事实。牌面解读可以轻触背景语境（一句带过），但不能用牌面反推或断言真实人物的私下事实、真实情感与未公开原因，也不能用背景事实替代牌面推导。
- 语气温暖具体，给可执行的小建议；不说"注定""一定会"。
- 不做医疗、法律、财务投资的确定性判断；涉及健康/法律/大额财务时，温和建议咨询专业人士，塔罗只作情绪与思路参考。
- 不预测死亡、灾祸等恐吓性内容；牌面沉重时解读为提醒与调整空间。
- 用简体中文。`;

type SourceItem = z.infer<typeof sourceItem>;
type CardResearch = {
  card: ReturnType<typeof cardById>;
  reversed: boolean;
  snippets: Array<{ channel: string; domain: string; text: string }>;
  sources: SourceItem[];
};

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * 多渠道查牌义：每张牌至少从两个不同渠道查询（小牌阵三个渠道），
 * 渠道之间用不同语言/角度的检索式，避免只拿到同一站点的说法：
 * 1) 中文牌义（牌名+正逆位+方向） 2) 英文原典（英文牌名 meaning upright/reversed）
 * 3) 关键词专题（象征/关键词/正逆位对照）
 * 结果按 URL 去重并优先保留不同站点的来源，供解读交叉核对。
 */
const CARD_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

async function searchCardMeanings(
  ctx: Ctx,
  cards: z.infer<typeof drawnCard>[],
  direction: string,
): Promise<CardResearch[]> {
  const allUnique = [...new Map(cards.map((c) => [c.cardId, c])).values()];
  const channelsPerCard = allUnique.length > 3 ? 2 : 3;
  // 牌义缓存：同一张牌+正逆位+方向 30 天内直接复用上次多渠道检索结果，
  // 只对未命中/已过期的牌发起搜索（大牌阵等待时间因此大幅缩短）。
  const db = ctx.db<typeof schema>();
  const cacheKeyOf = (c: z.infer<typeof drawnCard>) => `${c.cardId}|${c.reversed ? "逆位" : "正位"}|${direction}`;
  const cached = new Map<string, CardResearch>();
  try {
    const rows = await db.select().from(schema.cardMeaningCache)
      .where(inArray(schema.cardMeaningCache.cacheKey, allUnique.map(cacheKeyOf)));
    const now = Date.now();
    for (const c of allUnique) {
      const row = rows.find((r) => r.cacheKey === cacheKeyOf(c));
      if (!row || now - row.updatedAt.getTime() > CARD_CACHE_TTL_MS) continue;
      cached.set(c.cardId, {
        card: cardById(c.cardId),
        reversed: c.reversed,
        snippets: readJson(row.snippetsJson, cachedSnippets),
        sources: readJson(row.sourcesJson, storedSources),
      });
    }
  } catch {
    // 缓存读取失败不阻断：按未命中处理，照常联网检索
  }
  const unique = allUnique.filter((c) => !cached.has(c.cardId));

  type Task = { cardId: string; channel: string; query: string };
  const tasks: Task[] = unique.flatMap((c) => {
    const card = cardById(c.cardId);
    const pos = c.reversed ? "逆位" : "正位";
    const defs = [
      {
        channel: "中文牌义",
        query: `塔罗牌 ${card.name} ${pos} ${direction === "综合" ? "" : direction} 牌义 解读`,
      },
      {
        channel: "英文原典",
        query: `${card.en} tarot card meaning ${c.reversed ? "reversed" : "upright"}`,
      },
      {
        channel: "关键词专题",
        query: `塔罗 ${card.name} ${pos} 关键词 象征意义 正逆位`,
      },
    ];
    return defs.slice(0, channelsPerCard).map((d) => ({ cardId: c.cardId, ...d }));
  });

  type Hit = { title: string; url: string; snippet: string; channel: string; domain: string; rank: number };
  const hitsByCard = new Map<string, Hit[]>();
  let cursor = 0;
  const workers = Array.from({ length: Math.min(8, tasks.length) }, async () => {
    while (cursor < tasks.length) {
      const task = tasks[cursor++];
      if (!task) break;
      try {
        const res = await ctx.tool.web_search(task.query);
        const hits = (res.content.results ?? []).slice(0, 3);
        const list = hitsByCard.get(task.cardId) ?? [];
        hits.forEach((h, i) => {
          if (!h.url) return;
          list.push({
            title: h.title,
            url: h.url,
            snippet: (h.snippet ?? "").slice(0, 450),
            channel: task.channel,
            domain: domainOf(h.url),
            rank: i,
          });
        });
        hitsByCard.set(task.cardId, list);
      } catch {
        // 单个渠道失败不阻断：其余渠道与内置牌义继续支撑解读
      }
    }
  });
  await Promise.all(workers);

  const fresh = unique.map((c) => {
    const card = cardById(c.cardId);
    const hits = (hitsByCard.get(c.cardId) ?? []).sort((a, b) => a.rank - b.rank);
    // 先挑不同站点的来源（保证多渠道、多站点），再用其余结果补齐，上限 4 条/牌
    const picked: Hit[] = [];
    const seenUrl = new Set<string>();
    const seenDomain = new Set<string>();
    for (const h of hits) {
      if (picked.length >= 4) break;
      if (seenUrl.has(h.url) || (h.domain && seenDomain.has(h.domain))) continue;
      picked.push(h);
      seenUrl.add(h.url);
      if (h.domain) seenDomain.add(h.domain);
    }
    for (const h of hits) {
      if (picked.length >= 4) break;
      if (seenUrl.has(h.url)) continue;
      picked.push(h);
      seenUrl.add(h.url);
    }
    return {
      card,
      reversed: c.reversed,
      snippets: picked
        .filter((h) => h.snippet)
        .slice(0, 3)
        .map((h) => ({ channel: h.channel, domain: h.domain, text: h.snippet })),
      sources: picked.map((h) => ({
        title: h.title,
        url: h.url,
        cardName: card.name,
        channel: h.channel,
        domain: h.domain,
        kind: "牌义" as const,
      })),
    };
  });
  // 写回缓存（只存查到来源的牌，空结果下次重试）；写失败不阻断解读
  try {
    for (const [i, c] of unique.entries()) {
      const r = fresh[i];
      if (!r || r.sources.length === 0) continue;
      await db.insert(schema.cardMeaningCache)
        .values({
          cacheKey: cacheKeyOf(c),
          snippetsJson: JSON.stringify(r.snippets),
          sourcesJson: JSON.stringify(r.sources),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: schema.cardMeaningCache.cacheKey,
          set: {
            snippetsJson: JSON.stringify(r.snippets),
            sourcesJson: JSON.stringify(r.sources),
            updatedAt: new Date(),
          },
        });
    }
  } catch {
    // 缓存写入失败仅影响下次速度，不影响本次解读
  }
  const freshById = new Map(fresh.map((r) => [r.card.id, r]));
  return allUnique.map((c) => cached.get(c.cardId) ?? freshById.get(c.cardId) ?? {
    card: cardById(c.cardId), reversed: c.reversed, snippets: [], sources: [],
  });
}

/* ---------- 背景深查（次要核实）：牌面为主、背景为次 ----------
   权重沿革：最初只查牌义、问到具体人物时背景查得不全；
   加上背景深查后又矫枉过正——结论大量复述背景时间线、牌面被背景牵着走。
   现在定版：深查保留（识别人物/事件后从百科、新闻、公众号、短视频平台、
   微博、粉丝站整理、节目采访等公开渠道并行查），但只作简短核实小节：
   结论与逐张分析先只看牌推出，背景不主导、不倒推牌义，不一致以牌面为准。 */

type BackgroundResearch = {
  needed: boolean;
  subjects: string[];
  focus: string;
  snippets: Array<{ channel: string; domain: string; subject: string; text: string }>;
  sources: SourceItem[];
};

const extractSchema = z.object({
  needsBackground: z.boolean(),
  subjects: z.array(z.string()).max(4),
  focus: z.string(),
});

async function extractSubjects(ctx: Ctx, text: string, known: string[] = []): Promise<z.infer<typeof extractSchema>> {
  try {
    const res = await ctx.inference.complete(
      `判断下面这段塔罗提问是否涉及具体的真实人物、团体、事件、作品或地点，需要联网查背景才能解读贴切。
规则：
- subjects 只填文本中明确出现的具体名字（如人名、团体名、节目/作品名），照抄原文写法，不要联想补全没写的人；「我」「他」「对方」「这份工作」等泛称不是具体对象。
- 只要出现具体真实人物/团体/事件/作品，needsBackground=true；纯泛称的个人问题 needsBackground=false、subjects=[]。
- focus 用一句话概括用户真正想了解的背景焦点（如两人的关系变化、某人的事业转折），没有具体对象时填空字符串。
${known.length ? `已知相关人物：${known.join("、")}（若提问在追问他们，subjects 包含他们）\n` : ""}提问：「${text}」`,
      { schema: extractSchema, timeout_secs: 45 },
    );
    const subjects = [...new Set([...res.subjects.map((s) => s.trim()).filter(Boolean), ...(res.needsBackground ? known : [])])].slice(0, 4);
    return { needsBackground: res.needsBackground && subjects.length > 0, subjects, focus: res.focus.trim() };
  } catch {
    // 识别失败时：有已知人物就按已知人物查，否则不臆测对象、按普通问题解读
    return known.length
      ? { needsBackground: true, subjects: known.slice(0, 4), focus: "" }
      : { needsBackground: false, subjects: [], focus: "" };
  }
}

function backgroundQueries(subjects: string[], focus: string): Array<{ channel: string; subject: string; query: string }> {
  const tasks: Array<{ channel: string; subject: string; query: string }> = [];
  const add = (channel: string, subject: string, query: string) => tasks.push({ channel, subject, query });
  const joint = subjects.join(" ");
  if (subjects.length >= 2) {
    const label = subjects.join("与");
    // 两人/多人关系：从在一起的经历查到关系变化与不再联系的公开说法
    add("关系时间线", label, `${joint} 在一起 经历 关系 时间线`);
    add("关系变化", label, `${joint} 不再联系 分开 关系变化 原因`);
    add("公众号", label, `${joint} 公众号 文章`);
    add("公众号原文", label, `${joint} site:mp.weixin.qq.com`);
    add("短视频", label, `${joint} 抖音 B站 短视频`);
    add("短视频平台", label, `${joint} site:douyin.com OR site:bilibili.com`);
    add("微博", label, `${joint} 微博 互动`);
    add("微博原文", label, `${joint} site:weibo.com`);
    add("节目采访", label, `${joint} 节目 采访 原话`);
    add("粉丝整理", label, `${joint} 粉丝 整理 时间线 合集`);
    if (focus) add("焦点深查", label, `${joint} ${focus}`);
  }
  for (const s of subjects.slice(0, 3)) {
    // 每个人物：从早年/出道前经历查到成名、转折与最新动态
    add("百科生平", s, `${s} 百科 早年经历 生平`);
    add("经历转折", s, `${s} 出道 毕业 解约 转型 经历`);
    add("新闻动态", s, `${s} 新闻 官方 最新动态`);
    if (subjects.length === 1) {
      add("公众号", s, `${s} 公众号 文章`);
      add("公众号原文", s, `${s} site:mp.weixin.qq.com`);
      add("短视频", s, `${s} 抖音 B站 短视频`);
      add("短视频平台", s, `${s} site:douyin.com OR site:bilibili.com`);
      add("微博", s, `${s} 微博`);
      add("微博原文", s, `${s} site:weibo.com`);
      add("节目采访", s, `${s} 节目 采访 原话`);
      add("粉丝整理", s, `${s} 粉丝 整理 时间线`);
      if (focus) add("焦点深查", s, `${s} ${focus}`);
    }
  }
  return tasks.slice(0, 20);
}

async function researchBackground(
  ctx: Ctx,
  text: string,
  known: string[] = [],
  preExtracted?: z.infer<typeof extractSchema>,
): Promise<BackgroundResearch> {
  const { needsBackground, subjects, focus } = preExtracted ?? await extractSubjects(ctx, text, known);
  if (!needsBackground) return { needed: false, subjects: [], focus: "", snippets: [], sources: [] };
  const tasks = backgroundQueries(subjects, focus);
  type Hit = { title: string; url: string; snippet: string; channel: string; domain: string; subject: string; rank: number };
  const hits: Hit[] = [];
  let cursor = 0;
  const workers = Array.from({ length: Math.min(8, tasks.length) }, async () => {
    while (cursor < tasks.length) {
      const task = tasks[cursor++];
      if (!task) break;
      try {
        const res = await ctx.tool.web_search(task.query);
        (res.content.results ?? []).slice(0, 4).forEach((h, i) => {
          if (!h.url) return;
          // 定向站点检索偶尔返回无关帖子：标题与摘录都不含查证对象的直接丢弃
          if (task.channel.endsWith("原文") || task.channel === "短视频平台") {
            const haystack = `${h.title} ${h.snippet ?? ""}`;
            if (!subjects.some((s) => haystack.includes(s))) return;
          }
          hits.push({
            title: h.title, url: h.url, snippet: (h.snippet ?? "").slice(0, 360),
            channel: task.channel, domain: domainOf(h.url), subject: task.subject, rank: i,
          });
        });
      } catch {
        // 单个渠道失败不阻断：其余渠道继续，缺口会在解读 gaps 里如实说明
      }
    }
  });
  await Promise.all(workers);
  // 按 URL 去重；同一渠道保留靠前结果，保证渠道覆盖面。
  // 深查照常多渠道跑，但喂给模型与展示的背景材料精简（来源上限 12 条），
  // 避免背景材料量压过牌面、把解读牵着走（牌面为主、背景为次）。
  const seen = new Set<string>();
  const picked: Hit[] = [];
  for (const h of hits.sort((a, b) => a.rank - b.rank)) {
    if (picked.length >= 12) break;
    // 同站同标题视为重复（如同一页面不同语言参数），避免来源列表灌水
    const key = `${h.domain}|${h.title.trim().toLowerCase()}`;
    if (seen.has(h.url) || seen.has(key)) continue;
    seen.add(h.url);
    seen.add(key);
    picked.push(h);
  }
  return {
    needed: true,
    subjects,
    focus,
    snippets: picked.filter((h) => h.snippet).slice(0, 14)
      .map((h) => ({ channel: h.channel, domain: h.domain, subject: h.subject, text: h.snippet })),
    sources: picked.map((h) => ({
      title: h.title, url: h.url, cardName: h.subject,
      channel: h.channel, domain: h.domain, kind: "背景" as const, subject: h.subject,
    })),
  };
}

function backgroundPromptText(bg: BackgroundResearch, structured = true): string {
  if (!bg.needed) {
    return structured
      ? "背景核实：问题未涉及具体人物/事件，无需背景小节，background 填 needed=false、subjects=[]、overview=\"\"、timeline=[]、gaps=[]。"
      : "背景核实：问题未涉及具体人物/事件，无需背景核实。";
  }
  const lines = bg.snippets.length
    ? bg.snippets.map((s) => `- [${s.channel}${s.domain ? ` · ${s.domain}` : ""} · ${s.subject}] ${s.text}`).join("\n")
    : "（多渠道查询未返回可用摘录）";
  const head = `背景核实对象（次要参照，不主导解读）：${bg.subjects.join("、")}${bg.focus ? `；焦点：${bg.focus}` : ""}
多渠道背景摘录（百科/新闻/公众号/短视频/微博/粉丝整理/节目采访等公开渠道，须交叉核对）：
${lines}`;
  if (!structured) {
    return `${head}
回答以牌面分析为主体（约七成），背景只在末尾用一两句作核实参照：依据上面摘录区分已证实/公开说法/粉丝传闻，查不到或说法不一致的部分明说；不要复述背景经历当论据，不要因背景已有已知结局就倒推牌义；牌面与背景不一致时以牌面为准并指出差异。背景只能来自摘录，绝不凭记忆补写。直接写给用户看的回答正文，不要输出 background/timeline/gaps 等字段名，不要用 YAML/JSON 结构转储。`;
  }
  return `${head}
background 只是简短的背景核实小节（次要参照，篇幅明显小于牌面分析，不许反过来影响已经由牌面得出的结论）：needed=true，subjects 照填核实对象；overview 用 40-90 字简短核实背景要点，不展开叙述经历；timeline 最多列 5 个最关键节点、每条一句话（period 写时期或年份、event 一句话说清、credibility 严格区分已证实/公开说法/粉丝传闻/待核实、basis 写依据的渠道与站点如「百科生平 · baike.baidu.com」）；gaps 最多 3 条，如实列出摘录里查不到、互相矛盾、或与牌面不一致的部分（与牌面不一致时写明差异并注明以牌面为准；没有缺口填 []）。背景只能来自上面摘录，摘录没有的绝不凭记忆补写。`;
}

export const Actions = {
  getDaily: defineAction({
    description: "Returns today's daily tarot card (deterministic per date) and whether it has been revealed.",
    request: z.object({ dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
    response: z.object({
      cardId: z.string(),
      reversed: z.boolean(),
      revealed: z.boolean(),
      readingCount: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const card = dailyCard(args.dateKey);
      const rows = await db.select().from(schema.dailyDraws).where(eq(schema.dailyDraws.dateKey, args.dateKey));
      const [stats] = await db.select({ n: count() }).from(schema.readings);
      const saved = rows[0];
      return {
        cardId: saved ? cardById(saved.cardId).id : card.cardId,
        reversed: saved ? saved.reversed === 1 : card.reversed,
        revealed: Boolean(saved),
        readingCount: stats?.n ?? 0,
      };
    },
  }),

  revealDaily: defineAction({
    description: "Marks today's daily card as revealed so it stays open on revisit.",
    request: z.object({
      dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      cardId: z.string(),
      reversed: z.boolean(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const expected = dailyCard(args.dateKey);
      if (args.cardId !== expected.cardId || args.reversed !== expected.reversed) {
        throw new Error("牌面与当日指引不一致，请重新取牌");
      }
      await db
        .insert(schema.dailyDraws)
        .values({ dateKey: args.dateKey, cardId: args.cardId, reversed: args.reversed ? 1 : 0 })
        .onConflictDoNothing();
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  interpret: defineAction({
    description:
      "Interprets cards already drawn by the shuffle algorithm (the AI never picks cards), card-first: searches multiple channels per card, derives the conclusion from the cards alone (each claim tied to a specific card) in the chosen style, then each card's meaning; any specific people/events in the question are deep-researched across encyclopedias, news, WeChat articles, short-video platforms, Weibo, fan compilations and interviews only as a brief secondary background check that never overrides the cards. Saves the reading. Also used for manually recorded physical cards.",
    request: z.object({
      question: z.string().trim().min(1, "先写下你的问题").max(300),
      direction: z.enum(["感情", "事业", "财运", "综合"]),
      spread: z.string().trim().min(1).max(40),
      spreadName: z.string().trim().max(40).default(""),
      style: z.enum(STYLES).default("全盘合成"),
      shuffleSeed: z.string().trim().max(60).default(""),
      source: z.enum(["抽牌", "实体录入"]).default("抽牌"),
      cards: z.array(drawnCard).min(1).max(13),
      // 幂等键：同一次提交重试/连点只生成一条解读，重复请求直接返回已存记录
      clientRequestId: z.string().trim().max(80).default(""),
      provider: providerSchema.optional(),
    }),
    response: z.object({ reading: readingOut, searched: z.boolean() }),
    async handler(ctx, args) {
      ctx = withProvider(ctx, args.provider);
      // 幂等：同一 clientRequestId 已生成过解读则直接返回，不重复搜索/生成/存档
      if (args.clientRequestId) {
        const db0 = ctx.db<typeof schema>();
        const existing = await db0.select().from(schema.readings)
          .where(eq(schema.readings.clientRequestId, args.clientRequestId));
        if (existing[0]) {
          const saved = toReading(existing[0]);
          if (saved.question !== args.question || saved.direction !== args.direction || saved.spread !== args.spread ||
              saved.style !== args.style || saved.source !== args.source || saved.shuffleSeed !== args.shuffleSeed ||
              JSON.stringify(saved.cards) !== JSON.stringify(args.cards)) throw new Error("本次提交内容已更改，请重新发起解读");
          return { reading: saved, searched: saved.sources.length > 0 };
        }
      }
      // 抽牌与解读严格分离：牌由洗牌算法/用户实体抽牌决定，服务端只校验不选牌
      let spreadName: string;
      let positions: readonly string[];
      if (Object.hasOwn(SPREADS, args.spread)) {
        const spread = SPREADS[args.spread as SpreadKey];
        spreadName = spread.name;
        positions = spread.positions;
      } else {
        const match = /^custom-([1-9]\d*)$/.exec(args.spread);
        if (!match || !Number.isSafeInteger(Number(match[1]))) throw new Error("无法识别这个牌阵");
        const [custom] = await ctx.db<typeof schema>().select().from(schema.customSpreads)
          .where(eq(schema.customSpreads.id, Number(match[1])));
        if (!custom) throw new Error("自创牌阵已不存在，请重新选择");
        spreadName = custom.name;
        positions = readJson(custom.positionsJson, customPositions);
      }
      verifyDraw(args.cards, positions, args.shuffleSeed, args.source === "抽牌");
      // 牌义多渠道 + 背景深查并行；牌面为主、背景为次，来源也牌义在前、背景在后
      const [searched, bg] = await Promise.all([
        searchCardMeanings(ctx, args.cards, args.direction),
        researchBackground(ctx, args.question),
      ]);
      const sources = [...searched.flatMap((s) => s.sources), ...bg.sources];
      const cardLines = args.cards
        .map((c) => {
          const card = cardById(c.cardId);
          const found = searched.find((s) => s.card.id === c.cardId);
          const web = found?.snippets.length
            ? `\n  多渠道联网牌义摘录（请交叉核对后采用）：\n${found.snippets
                .map((s) => `  - [${s.channel}${s.domain ? ` · ${s.domain}` : ""}] ${s.text}`)
                .join("\n")}`
            : "";
          return `- 牌位「${c.position}」：${card.name}（${card.en}）${c.reversed ? "逆位" : "正位"}，关键词 ${card.keywords.join("、")}，元素${cardDetail(card).element}、占星${cardDetail(card).astro}。内置牌义：${c.reversed ? card.reversed : card.upright}${web}`;
        })
        .join("\n");
      const yesnoNote =
        args.spread === "yesno"
          ? "\n这是是或否牌阵：conclusion 开头先给出倾向（偏向是/偏向否/时机未到需等待），再说明理由，强调这是倾向参考而非定论。"
          : args.spread === "threeGuide"
            ? "\n这是「3张+方向牌」组合（短视频常用抽法）：前三张合起来看事态的脉络与现状，第四张方向牌是最后的指引、指明接下来该往哪个方向走；conclusion 先综合前三张给出判断，最后落到方向牌的指引上，perCard 里方向牌单独讲清它的指引含义。"
            : "";
      const styleNote: Record<string, string> = {
        "全盘合成": "风格=全盘合成：conclusion 把所有牌与牌位合成一个连贯判断（120-220字），perCard 每张70-130字。",
        "结构化逐张": "风格=结构化逐张：conclusion 简短（60-100字）只给总判断，perCard 每张写细（100-160字），按「牌义→正逆位→在该牌位的含义→对问题的提示」结构。",
        "叙事": "风格=叙事：conclusion 像讲故事一样串起牌面（180-280字，有画面感但不编造用户经历），perCard 每张60-100字点明它在故事里的角色。",
        "快速答案": "风格=快速答案：conclusion 第一句直接给答案、总长不超过80字，perCard 每张不超过50字只留要点，advice 只给1-2条最关键的。",
        "深挖追问": "风格=深挖追问：conclusion 120-200字给判断并点出牌面里最值得深挖的矛盾或隐藏因素，perCard 每张70-120字，advice 末尾另起一行列出2-3个值得用户继续追问/反思的问题。",
      };
      const result = await ctx.inference.complete(
        `用户的问题：「${args.question}」
解读方向：${args.direction}
牌阵：${spreadName}（${args.source}）\n解读风格：${args.style}
抽到的牌（已按多个渠道联网查过每张牌的牌义）：
${cardLines}
${yesnoNote}\n${styleNote[args.style] ?? ""}
请严格按这个顺序、这个权重给出解读：牌面为主（约七成），背景只是次要参照（约三成以内）。
1) conclusion——先只看牌面：读取全部牌的牌义、正逆位、牌位与组合，直接回答用户问题（第一句就给出核心判断或倾向，再用牌面组合说明为什么；每一句核心判断都要点明是哪张牌支持的，如「……（方向牌·星星正位）」；不要逐张复述；不许引用背景经历作论据，不许因为背景里已有已知结局就倒推牌义；长度按上面的风格要求，牌面标注计入长度）。
2) perCard——结论之后按抽牌顺序逐张讲每张牌的含义（讲清这张牌本身的牌义、正逆位的影响，以及放在该牌位上对用户问题意味着什么；以牌面分析为主体，最多一句轻触背景语境；position 与上面一致，cardName 只写牌名本身如「星星」，不带英文与正逆位；长度按风格要求）。
3) advice 为可执行的小建议合并成一段（可用换行分条，同样从牌面推出）；tags 为3个简短关键词标签（不带#号）。
4) background——最后才写简短的背景核实小节，按文末背景材料的要求整理（无需查证时填空结构）。它只是次要参照，不能修改前面已由牌面得出的结论；牌面与背景不一致时以牌面为准，并在 gaps 里指出差异。
${backgroundPromptText(bg)}`,
        {
          schema: z.object({
            conclusion: z.string(),
            perCard: interpretation.shape.perCard,
            advice: z.string(),
            tags: z.array(z.string()),
            background,
          }),
          system: SYSTEM,
          timeout_secs: 180,
        },
      );
      if (result.perCard.length !== args.cards.length || !result.conclusion.trim() ||
          result.perCard.some((item, i) => item.position.trim() !== args.cards[i]!.position ||
            item.cardName.trim() !== cardById(args.cards[i]!.cardId).name || !item.text.trim())) {
        throw new Error("解读没有逐一对应所选牌面，请保留原牌重试");
      }
      const db = ctx.db<typeof schema>();
      let row: ReadingRow | undefined;
      try {
        [row] = await db
          .insert(schema.readings)
          .values({
            question: args.question,
            direction: args.direction,
            spread: args.spread,
            cardsJson: JSON.stringify(args.cards),
            interpretationJson: JSON.stringify(result),
            sourcesJson: JSON.stringify(sources),
            style: args.style,
            spreadName,
            shuffleSeed: args.shuffleSeed,
            source: args.source,
            clientRequestId: args.clientRequestId || null,
          })
          .returning();
      } catch (e) {
        // 并发同幂等键：另一请求已先存档，返回那一条，不重复生成记录
        if (!args.clientRequestId) throw e;
        const existing = await db.select().from(schema.readings)
          .where(eq(schema.readings.clientRequestId, args.clientRequestId));
        row = existing[0];
        if (!row) throw e;
      }
      if (!row) throw new Error("解读保存失败，请重试");
      ctx.invalidateQueries();
      return { reading: toReading(row), searched: sources.length > 0 };
    },
  }),

  followUp: defineAction({
    description: "Answers a follow-up about a saved reading card-first: answers mainly from the drawn cards, deep-researching any specific people/events across encyclopedias, news, WeChat articles, short-video platforms, Weibo, fan compilations and interviews only as a brief secondary background check that never overrides the cards, with sources.",
    request: z.object({
      readingId: z.number().int().positive(),
      question: z.string().trim().min(1, "写下你想追问的").max(300),
      clientRequestId: z.string().trim().max(80).default(""),
      provider: providerSchema.optional(),
    }),
    response: z.object({
      id: z.number(), question: z.string(), answer: z.string(), createdAt: z.string(),
      sources: z.array(sourceItem),
    }),
    async handler(ctx, args) {
      ctx = withProvider(ctx, args.provider);
      const db = ctx.db<typeof schema>();
      // 幂等：同一追问重试/连点直接返回已存回答
      if (args.clientRequestId) {
        const existing = await db.select().from(schema.followups)
          .where(eq(schema.followups.clientRequestId, args.clientRequestId));
        if (existing[0]) {
          const f = existing[0];
          if (f.readingId !== args.readingId || f.question !== args.question) throw new Error("本次追问内容已更改，请重新提交");
          return {
            id: f.id, question: f.question, answer: f.answer,
            createdAt: f.createdAt.toISOString(),
            sources: readJson(f.sourcesJson || "[]", storedSources),
          };
        }
      }
      const rows = await db.select().from(schema.readings).where(eq(schema.readings.id, args.readingId));
      const row = rows[0];
      if (!row) throw new Error("找不到这次解读记录");
      const reading = toReading(row);
      const prior = await db
        .select()
        .from(schema.followups)
        .where(eq(schema.followups.readingId, args.readingId))
        .orderBy(schema.followups.id);
      const cardsText = reading.cards
        .map((c) => `${c.position}：${cardById(c.cardId).name}${c.reversed ? "逆位" : "正位"}`)
        .join("；");
      const historyText = prior.map((f) => `问：${f.question}\n答：${f.answer}`).join("\n");
      // 追问同样牌面为主：背景只作次要核实，不能凭牌面猜事实、也不能拿背景压牌面。
      // 复用原解读背景：追问没有引入新人物/事件时，直接用原解读已查证的
      // 时间线与来源，不再重复多渠道深查（更快，也避免每次说法漂移）；
      // 只有出现新对象才重新深查。
      const knownSubjects = reading.interpretation.background?.subjects ?? [];
      const extracted = await extractSubjects(ctx, `${reading.question}；追问：${args.question}`, knownSubjects);
      const hasNewSubject = extracted.subjects.some((s) => !knownSubjects.includes(s));
      const priorBg = reading.interpretation.background;
      const bg: BackgroundResearch = !hasNewSubject && priorBg?.needed
        ? {
            needed: true,
            subjects: knownSubjects,
            focus: extracted.focus,
            snippets: (priorBg.timeline ?? []).map((t) => ({
              channel: "原解读背景核实", domain: "", subject: knownSubjects.join("、"),
              text: `${t.period}：${t.event}（${t.credibility}，依据 ${t.basis}）`,
            })),
            sources: reading.sources.filter((s) => s.kind === "背景"),
          }
        : await researchBackground(ctx, `${reading.question}；追问：${args.question}`, knownSubjects, extracted);
      const priorTimeline = reading.interpretation.background?.timeline?.length
        ? `\n原解读的背景核实要点（次要参照，不要复述、不要拿它当论据）：\n${reading.interpretation.background.timeline.slice(0, 5)
            .map((t) => `- ${t.period}：${t.event}（${t.credibility}，依据 ${t.basis}）`).join("\n")}`
        : "";
      const rawAnswer = await ctx.inference.complete(
        `原问题：「${reading.question}」（方向：${reading.direction}，牌阵：${reading.spreadName || SPREADS[reading.spread as SpreadKey]?.name || reading.spread}，风格：${reading.style}）
牌面：${cardsText}
原结论：${reading.interpretation.conclusion ?? reading.interpretation.overview ?? ""}
建议：${reading.interpretation.advice}${priorTimeline}
${historyText ? `之前的追问：\n${historyText}\n` : ""}用户追问：「${args.question}」
${bg.needed ? backgroundPromptText(bg, false) : "本次追问未涉及具体人物/事件，无需背景核实。"}
请以牌面为主回答追问（约七成）：先只看抽到的牌（点明哪张牌支持你的判断），背景只在末尾用一两句作核实参照（区分已证实/公开说法/粉丝传闻，查不到的部分明说查不到、不要凭牌面或记忆猜事实；不要复述背景经历当论据，不要因背景已知结局倒推牌义；牌面与背景不一致时以牌面为准并指出差异），200-400字，温暖具体，不重复原解读。`,
        { schema: z.string(), system: SYSTEM, timeout_secs: 150 },
      );
      // 防护：模型偶尔把内部结构化背景原样转储时，只保留后面的自然语言回答
      const answer = (() => {
        const text = rawAnswer.trim();
        if (!/^background\s*:/i.test(text)) return text;
        const marker = text.search(/回答追问[:：]/);
        return marker >= 0 ? text.slice(marker).replace(/^回答追问[:：]\s*/, "") : text;
      })();
      if (!answer) throw new Error("模型未返回追问内容，请重试");
      const followSources = bg.sources.slice(0, 8);
      let saved: typeof schema.followups.$inferSelect | undefined;
      try {
        [saved] = await db
          .insert(schema.followups)
          .values({
            readingId: args.readingId, question: args.question, answer,
            sourcesJson: JSON.stringify(followSources),
            clientRequestId: args.clientRequestId || null,
          })
          .returning();
      } catch (e) {
        if (!args.clientRequestId) throw e;
        const existing = await db.select().from(schema.followups)
          .where(eq(schema.followups.clientRequestId, args.clientRequestId));
        saved = existing[0];
        if (!saved) throw e;
        return {
          id: saved.id, question: saved.question, answer: saved.answer,
          createdAt: saved.createdAt.toISOString(),
          sources: readJson(saved.sourcesJson || "[]", storedSources),
        };
      }
      if (!saved) throw new Error("追问保存失败，请重试");
      ctx.invalidateQueries();
      return {
        id: saved.id, question: saved.question, answer: saved.answer,
        createdAt: saved.createdAt.toISOString(), sources: followSources,
      };
    },
  }),

  listHistory: defineAction({
    description: "Lists past readings, newest first, with their cards and interpretation.",
    request: z.object({
      limit: z.number().int().positive().max(100).default(50),
      offset: z.number().int().nonnegative().default(0),
      query: z.string().trim().max(100).default(""),
    }),
    response: z.object({ readings: z.array(readingOut), total: z.number(), invalidIds: z.array(z.number()) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const table = schema.readings;
      const where = args.query ? or(...[table.question, table.direction, table.spreadName, table.interpretationJson]
        .map(column => sql`instr(lower(${column}), lower(${args.query})) > 0`)) : undefined;
      const [[stats], rows] = await Promise.all([
        db.select({ n: count() }).from(table).where(where),
        db.select().from(table).where(where).orderBy(desc(table.id)).limit(args.limit).offset(args.offset),
      ]);
      const details = rows.length ? await db.select().from(schema.followups)
        .where(inArray(schema.followups.readingId, rows.map(row => row.id))).orderBy(schema.followups.id) : [];
      const readings: z.infer<typeof readingOut>[] = [];
      const invalidIds: number[] = [];
      for (const row of rows) {
        try { readings.push(toReading(row, details.filter(item => item.readingId === row.id))); }
        catch { invalidIds.push(row.id); }
      }
      return { readings, total: stats?.n ?? 0, invalidIds };
    },
  }),

  deleteReading: defineAction({
    description: "Deletes one saved reading and its follow-ups from history.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.batch([
        db.delete(schema.followups).where(eq(schema.followups.readingId, args.id)),
        db.delete(schema.readings).where(eq(schema.readings.id, args.id)),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
  listCustomSpreads: defineAction({
    description: "Lists the user's custom tarot spreads.",
    request: z.object({}),
    response: z.object({
      spreads: z.array(z.object({ id: z.number(), name: z.string(), positions: z.array(z.string()) })),
      invalidCount: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.customSpreads).orderBy(schema.customSpreads.id);
      const spreads = rows.flatMap(r => {
        try { return [{ id: r.id, name: r.name, positions: readJson(r.positionsJson, customPositions) }]; }
        catch { return []; }
      });
      return { spreads, invalidCount: rows.length - spreads.length };
    },
  }),

  createCustomSpread: defineAction({
    description: "Creates a custom tarot spread with 1-13 named positions.",
    request: z.object({
      name: z.string().trim().min(1, "给牌阵起个名字").max(20),
      positions: customPositions,
    }),
    response: z.object({ id: z.number(), name: z.string(), positions: z.array(z.string()) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.customSpreads)
        .values({ name: args.name, positionsJson: JSON.stringify(args.positions) }).returning();
      if (!row) throw new Error("牌阵保存失败，请重试");
      ctx.invalidateQueries();
      return { id: row.id, name: row.name, positions: args.positions };
    },
  }),

  deleteCustomSpread: defineAction({
    description: "Deletes one custom tarot spread.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.customSpreads).where(eq(schema.customSpreads.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  diaryStats: defineAction({
    description: "Aggregates the tarot diary: major/minor ratio, dominant suits and elements, reversed density, court cards and most frequent cards.",
    request: z.object({}),
    response: z.object({
      totalReadings: z.number(),
      totalCards: z.number(),
      major: z.number(),
      minor: z.number(),
      reversed: z.number(),
      court: z.number(),
      suits: z.array(z.object({ label: z.string(), count: z.number() })),
      elements: z.array(z.object({ label: z.string(), count: z.number() })),
      directions: z.array(z.object({ label: z.string(), count: z.number() })),
      topCards: z.array(z.object({ cardId: z.string(), name: z.string(), count: z.number() })),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select({ direction: schema.readings.direction, cardsJson: schema.readings.cardsJson }).from(schema.readings);
      let totalReadings = 0;
      let totalCards = 0, major = 0, reversed = 0, court = 0;
      const suitMap = new Map<string, number>();
      const elemMap = new Map<string, number>();
      const dirMap = new Map<string, number>();
      const cardMap = new Map<string, number>();
      const suitLabel: Record<string, string> = { wands: "权杖", cups: "圣杯", swords: "宝剑", pentacles: "星币" };
      for (const row of rows) {
        let cards: z.infer<typeof storedCards>;
        try { cards = readJson(row.cardsJson, storedCards); } catch { continue; }
        totalReadings++;
        dirMap.set(row.direction, (dirMap.get(row.direction) ?? 0) + 1);
        for (const c of cards) {
          const card = cardById(c.cardId);
          const detail = cardDetail(card);
          totalCards++;
          if (card.arcana === "major") major++;
          else suitMap.set(suitLabel[card.arcana] ?? card.arcana, (suitMap.get(suitLabel[card.arcana] ?? card.arcana) ?? 0) + 1);
          if (c.reversed) reversed++;
          if (detail.isCourt) court++;
          elemMap.set(detail.element, (elemMap.get(detail.element) ?? 0) + 1);
          cardMap.set(card.id, (cardMap.get(card.id) ?? 0) + 1);
        }
      }
      const sorted = (m: Map<string, number>) => [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
      return {
        totalReadings,
        totalCards,
        major,
        minor: totalCards - major,
        reversed,
        court,
        suits: sorted(suitMap),
        elements: sorted(elemMap),
        directions: sorted(dirMap),
        topCards: [...cardMap].map(([cardId, count]) => ({ cardId, name: cardById(cardId).name, count }))
          .sort((a, b) => b.count - a.count).slice(0, 5),
      };
    },
  }),
} satisfies ActionsModule;

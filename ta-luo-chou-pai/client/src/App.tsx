import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
ALL_CARDS, MAJORS, SPREADS, STYLES, STYLE_DESC, cardById, cardDetail,
type SpreadKey, type ReadingStyle, type TarotCard,
} from "../../server/src/cards";

const FIELDS = actionFields<typeof Actions>();

type Tab = "home" | "draw" | "reading" | "library" | "mine";
type Direction = "感情" | "事业" | "财运" | "综合";
type Reading = ApiResponse<typeof api, "listHistory">["readings"][number];
type Drawn = { cardId: string; reversed: boolean; position: string };

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const todayLabel = () => {
  const d = new Date();
  const week = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"][d.getDay()];
  return `${d.getMonth() + 1}月${d.getDate()}日 ${week}`;
};
const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
const domainOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
};
/** 幂等键：同一次解读提交重试/连点共用同一键，服务端只生成一条记录。 */
const newRequestId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/* ---------- 解读分阶段进度：按已等待时长推进阶段说明 ---------- */
function InterpretProgress(props: { compact?: boolean }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const stages = props.compact
    ? ["以牌面为主梳理判断", "核实背景（复用原解读查证）", "整理回答"]
    : [
        "多渠道交叉查找每张牌的牌义（中文牌义 / 英文原典 / 关键词专题）",
        "如涉及具体人物/事件，深查背景作简短核实（百科 / 新闻 / 公众号 / 短视频 / 微博）",
        "以牌面为主生成结论（每句标注支持它的牌）",
        "逐张解读牌义与建议，保存记录",
      ];
  const thresholds = props.compact ? [0, 6, 14] : [0, 8, 22, 38];
  const current = thresholds.reduce((acc, th, i) => (elapsed >= th ? i : acc), 0);
  return (
    <div className="soft-card mt-3 rounded-[22px] px-4 py-3.5" role="status" aria-label="解读进度">
      <p className="text-[13px] font-bold text-[#b0528f]">
        ✦ 正在解读…已等待 {elapsed} 秒
        <span className="ml-1.5 font-medium text-[#b79cc9]">请勿重复点击，同一提交只生成一条记录</span>
      </p>
      <ol className="mt-2 space-y-1.5">
        {stages.map((s, i) => (
          <li key={s} className={`flex items-start gap-2 text-[12.5px] leading-relaxed ${
            i === current ? "font-semibold text-[#5b2a72]" : "text-[#b79cc9]"}`}>
            <span aria-hidden className="mt-px shrink-0">{i + 1}.</span>
            <span>{s}{i === current ? "…" : ""}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[11.5px] text-[#b79cc9]">以上为解读的先后步骤，高亮按通常耗时推进；实际以结果返回为准。</p>
    </div>
  );
}

/* ---------- 图标（内联 SVG，贴合设计图的线条风） ---------- */
const I = {
  home: (c: string) => (
    <svg viewBox="0 0 24 24" className={c} fill="currentColor"><path d="M12 3l9 8h-3v9a1 1 0 0 1-1 1h-4v-6h-2v6H7a1 1 0 0 1-1-1v-9H3z" /></svg>
  ),
  cards: (c: string) => (
    <svg viewBox="0 0 24 24" className={c} fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="7" y="4" width="11" height="16" rx="2" transform="rotate(8 12 12)" /><rect x="4" y="5" width="11" height="16" rx="2" transform="rotate(-8 9 13)" fill="white" /></svg>
  ),
  book: (c: string) => (
    <svg viewBox="0 0 24 24" className={c} fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2zm0 0v14" /></svg>
  ),
  user: (c: string) => (
    <svg viewBox="0 0 24 24" className={c} fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
  ),
  bell: (c: string) => (
    <svg viewBox="0 0 24 24" className={c} fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 3h-15zM10 21a2.2 2.2 0 0 0 4 0" /></svg>
  ),
  heart: (c: string) => (
    <svg viewBox="0 0 24 24" className={c} fill="currentColor"><path d="M12 21s-8-5.3-10.3-10C.2 7.6 2.3 4 6 4c2.2 0 3.9 1.2 6 3.4C14.1 5.2 15.8 4 18 4c3.7 0 5.8 3.6 4.3 7C20 15.7 12 21 12 21z" /></svg>
  ),
  briefcase: (c: string) => (
    <svg viewBox="0 0 24 24" className={c} fill="currentColor"><path d="M9 6V5a3 3 0 0 1 3-3h0a3 3 0 0 1 3 3v1h4a2 2 0 0 1 2 2v3H3V8a2 2 0 0 1 2-2zm2 0h2V5a1 1 0 0 0-2 0zM3 13h18v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
  ),
  coin: (c: string) => (
    <svg viewBox="0 0 24 24" className={c} fill="currentColor"><circle cx="12" cy="12" r="10" opacity="0.35" /><path d="M12 6l1.8 3.9 4.2.5-3.1 2.9.8 4.2L12 15.4l-3.7 2.1.8-4.2L6 10.4l4.2-.5z" /></svg>
  ),
  sparkle: (c: string) => (
    <svg viewBox="0 0 24 24" className={c} fill="currentColor"><path d="M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z" /></svg>
  ),
  moon: (c: string) => (
    <svg viewBox="0 0 24 24" className={c} fill="currentColor"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 1 0 10.5 10.5z" /></svg>
  ),
};

/* ---------- 真洗牌模拟：Gilbert–Shannon–Reeds 模型 ----------
   抽牌与解读严格分离：牌序只由洗牌算法决定（约10次 riffle + 切牌），
   AI 只读抽到的牌、绝不选牌。种子可复现同一副牌序。 */
function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gsrShuffle(seedStr: string): Drawn[] {
  const rand = mulberry32(hashSeed(seedStr));
  let deck: TarotCard[] = [...ALL_CARDS];
  for (let riffle = 0; riffle < 10; riffle++) {
    // GSR：按二项分布切成两叠，再按剩余张数比例随机落牌合并
    let cut = 0;
    for (let i = 0; i < deck.length; i++) if (rand() < 0.5) cut++;
    let left = deck.slice(0, cut);
    let right = deck.slice(cut);
    const merged: TarotCard[] = [];
    while (left.length > 0 || right.length > 0) {
      const takeLeft = right.length === 0 || (left.length > 0 && rand() < left.length / (left.length + right.length));
      const next = takeLeft ? left.shift() : right.shift();
      if (next) merged.push(next);
    }
    deck = merged;
  }
  // 切牌
  const cutAt = Math.floor(rand() * deck.length);
  deck = [...deck.slice(cutAt), ...deck.slice(0, cutAt)];
  // 正逆位同样由种子决定，可复现
  return deck.map((c) => ({ cardId: c.id, reversed: rand() < 0.3, position: "" }));
}
const newSeed = () => Math.random().toString(36).slice(2, 8).toUpperCase();

const DetailCtx = createContext<(card: TarotCard, reversed?: boolean) => void>(() => {});

function CardDetailSheet({ card, reversed, close }: { card: TarotCard; reversed?: boolean; close: () => void }) {
  const d = cardDetail(card);
  const rows: Array<[string, string]> = [
    ["所属", d.suitLabel + (d.isCourt ? " · 宫廷牌" : "")],
    ["元素", `${d.element}元素`],
    ["占星对应", d.astro],
    ["数字学", d.numerology],
    ["象征故事", d.symbolism],
  ];
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#4a2b5c]/40 backdrop-blur-[2px]" role="dialog" aria-label={`${card.name}详情`}>
      <button type="button" aria-label="关闭牌面详情" className="absolute inset-0" onClick={close} />
      <div className="rise-in relative max-h-[88vh] w-full max-w-[520px] overflow-y-auto rounded-t-[28px] bg-[#fdf4fb] px-5 pb-safe pt-4">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[#e9c8e2]" aria-hidden />
        <div className="flex items-start gap-4">
          <CardFace card={card} reversed={reversed} w={104} />
          <div className="min-w-0 flex-1 pt-1">
            <h2 className="text-[22px] font-extrabold text-[#5b2a72]">{card.name}</h2>
            <p className="text-[11px] uppercase tracking-[0.25em] text-[#b07cc6]">{card.en}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {card.keywords.map((k) => (
                <span key={k} className="rounded-full bg-[#fdf0f7] px-2.5 py-1 text-[11.5px] font-medium text-[#b0528f]"># {k}</span>
              ))}
            </div>
          </div>
          <button type="button" aria-label="关闭" onClick={close}
            className="soft-card flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#8a6a9e]">✕</button>
        </div>
        <dl className="soft-card mt-4 space-y-2.5 rounded-[22px] p-4">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-3 text-[13.5px] leading-relaxed">
              <dt className="w-[72px] shrink-0 font-bold text-[#d14d8a]">{k}</dt>
              <dd className="text-[#5b4370]">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 space-y-3 pb-6">
          <div className="rounded-2xl bg-[#fdf0f7]/90 px-4 py-3.5">
            <div className="text-[13px] font-bold text-[#d14d8a]">正位含义</div>
            <p className="mt-1 text-[14px] leading-relaxed text-[#5b4370]">{card.upright}</p>
          </div>
          <div className="rounded-2xl bg-[#f1eaff]/90 px-4 py-3.5">
            <div className="text-[13px] font-bold text-[#7c4dff]">逆位含义</div>
            <p className="mt-1 text-[14px] leading-relaxed text-[#5b4370]">{card.reversed}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Sparkles() {
  const items = [
    { l: "6%", t: "12%", s: 14, d: "0s", c: "#f2b8d0" }, { l: "88%", t: "9%", s: 18, d: "0.6s", c: "#e9c46a" },
    { l: "14%", t: "38%", s: 11, d: "1.1s", c: "#c4b5fd" }, { l: "92%", t: "34%", s: 12, d: "0.3s", c: "#f78fb8" },
    { l: "4%", t: "62%", s: 13, d: "1.5s", c: "#e9c46a" }, { l: "90%", t: "66%", s: 15, d: "0.9s", c: "#f2b8d0" },
    { l: "78%", t: "52%", s: 10, d: "1.8s", c: "#c4b5fd" }, { l: "22%", t: "80%", s: 11, d: "0.4s", c: "#f78fb8" },
  ];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {items.map((it, i) => (
        <span key={i} className="twinkle absolute block" style={{ left: it.l, top: it.t, animationDelay: it.d, color: it.c, width: it.s, height: it.s }}>
          <svg viewBox="0 0 24 24" width={it.s} height={it.s} fill="currentColor"><path d="M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z" /></svg>
        </span>
      ))}
    </div>
  );
}

/* ---------- 塔罗牌面 / 牌背 ---------- */
const SUIT_GRAD: Record<TarotCard["arcana"], string> = {
  major: "linear-gradient(165deg,#fdf0f7,#e9d5ff 55%,#fbcfe8)",
  wands: "linear-gradient(165deg,#fff7ed,#fed7aa 55%,#fbcfe8)",
  cups: "linear-gradient(165deg,#fdf2f8,#fbcfe8 55%,#ddd6fe)",
  swords: "linear-gradient(165deg,#eef2ff,#c7d2fe 55%,#fbcfe8)",
  pentacles: "linear-gradient(165deg,#fefce8,#fde68a 55%,#fbcfe8)",
};

export function CardBack({ w = 190, small = false }: { w?: number; small?: boolean }) {
  return (
    <div
      className="card-back relative flex shrink-0 flex-col items-center justify-center rounded-[14px] text-[#ffe9b8]"
      style={{ width: w, height: w * 1.62 }}
      aria-hidden
    >
      <span className="absolute left-2 top-2 text-[10px]">✦</span>
      <span className="absolute right-2 top-2 text-[10px]">✦</span>
      <span className="absolute bottom-2 left-2 text-[10px]">✦</span>
      <span className="absolute bottom-2 right-2 text-[10px]">✦</span>
      <div className="relative flex items-center justify-center" style={{ width: w * 0.52, height: w * 0.52 }}>
        <span className="absolute inset-0 rounded-full border border-[#ffe9b8]/60" />
        <span className="absolute inset-[6px] rounded-full border border-dashed border-[#ffe9b8]/50" />
        <span style={{ fontSize: w * 0.34, lineHeight: 1 }} className="text-[#ffd98a] drop-shadow">☾</span>
        <span style={{ fontSize: w * 0.17 }} className="absolute text-[#fff3d6]">♥</span>
      </div>
      {!small && (
        <>
          <div className="mt-2 flex items-center gap-2 text-[#ffe9b8]/90">
            <span className="h-px w-6 bg-[#ffe9b8]/70" /><span className="text-[9px]">♥</span><span className="h-px w-6 bg-[#ffe9b8]/70" />
          </div>
          <div className="mt-1 font-serif tracking-[0.35em] text-[#fff3d6]" style={{ fontSize: Math.max(11, w * 0.09) }}>
            TAROT
          </div>
          <div className="text-[9px] text-[#ffe9b8]">♥</div>
        </>
      )}
    </div>
  );
}

export function CardFace({ card, reversed, w = 190 }: { card: TarotCard; reversed?: boolean; w?: number }) {
  const openDetail = useContext(DetailCtx);
  return (
    <button type="button" onClick={() => openDetail(card, reversed)}
      className="card-face relative flex shrink-0 flex-col items-center justify-between rounded-[14px] px-2 py-3 text-center transition active:scale-[0.97]"
      style={{ width: w, height: w * 1.62, background: SUIT_GRAD[card.arcana] }}
      aria-label={`${card.name}${reversed ? "逆位" : "正位"}，查看牌面详情`}
    >
      <div className="font-serif text-[#8b5cf6]" style={{ fontSize: Math.max(10, w * 0.085) }}>{card.numeral}</div>
      <div className={reversed ? "rotate-180" : ""} style={{ transition: "transform .4s" }}>
        <div style={{ fontSize: w * 0.34, lineHeight: 1.15 }} className="drop-shadow-sm">{card.symbol}</div>
        <div className="mt-1 flex justify-center gap-1 text-[#e5639e]" style={{ fontSize: Math.max(8, w * 0.06) }}>
          <span>✦</span><span>♥</span><span>✦</span>
        </div>
      </div>
      <div>
        <div className="font-bold text-[#4a2b5c]" style={{ fontSize: Math.max(12, w * 0.11) }}>{card.name}</div>
        <div className="uppercase tracking-widest text-[#9a7fae]" style={{ fontSize: Math.max(7, w * 0.045) }}>{card.en}</div>
        {reversed !== undefined && (
          <div
            className={`mx-auto mt-1 w-fit rounded-full px-2 py-px font-medium ${
              reversed ? "bg-[#8b5cf6]/15 text-[#7c4dff]" : "bg-[#e5639e]/15 text-[#d14d8a]"
            }`}
            style={{ fontSize: Math.max(9, w * 0.065) }}
          >
            {reversed ? "逆位" : "正位"}
          </div>
        )}
      </div>
    </button>
  );
}

/* ---------- 首页：直接提问 → 抽卡 → 结论（今日一牌收为下方小卡） ---------- */
function Home(props: {
  direction: Direction;
  setDirection: (d: Direction) => void;
  goHistory: () => void;
  onDone: (r: Reading) => void;
}) {
  const queryClient = useQueryClient();
  const dateKey = todayKey();
  const daily = useQuery({ queryKey: ["daily", dateKey], queryFn: () => api.getDaily({ dateKey }) });
  const [flipped, setFlipped] = useState(false);
  const [drawStage, setDrawStage] = useState<DrawStage>("setup");
  const reveal = useMutation({
    mutationFn: () =>
      api.revealDaily({ dateKey, cardId: daily.data?.cardId ?? "star", reversed: daily.data?.reversed ?? false }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["daily", dateKey] }),
    onError: () => {},
  });
  const revealed = flipped || Boolean(daily.data?.revealed);
  const card = cardById(daily.data?.cardId ?? "star");

  return (
    <div className="rise-in px-5">
      {/* 顶栏：星语塔罗 */}
      <header className="flex items-center justify-between pt-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full text-white shadow-lg shadow-purple-300/50"
            style={{ background: "linear-gradient(145deg,#f78fb8,#a78bfa)" }}>
            {I.moon("h-6 w-6")}
          </div>
          <div>
            <div className="text-[21px] font-bold leading-tight tracking-wide text-[#5b2a72]">星语塔罗</div>
            <div className="text-[10px] tracking-[0.42em] text-[#b07cc6]">AI TAROT</div>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" aria-label="历史记录" onClick={props.goHistory}
            className="soft-card relative flex h-10 w-10 items-center justify-center rounded-full text-[#7c4dff]">
            {I.bell("h-5 w-5")}
            {(daily.data?.readingCount ?? 0) > 0 && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#f0568f]" />
            )}
          </button>
          <div aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white text-lg shadow-md shadow-pink-200"
            style={{ background: "linear-gradient(145deg,#e9d5ff,#fbcfe8)" }}>🌙</div>
        </div>
      </header>

      {/* 直接提问 */}
      <div className="mt-5">
        <div className="flex items-center gap-1 text-[13px] font-semibold tracking-wider text-[#d14d8a]">
          {I.sparkle("h-3.5 w-3.5")} 直接提问 · 抽卡解读
        </div>
        <h1 className="mt-1 flex items-center gap-2 text-[34px] font-extrabold leading-tight text-[#5b2a72]">
          你想问什么？ <span className="text-[#f78fb8]">{I.heart("h-5 w-5")}</span>
          <span className="text-[#e9c46a]">{I.sparkle("h-4 w-4")}</span>
        </h1>
        <p className="text-[13px] leading-relaxed text-[#8a6a9e]">
          {todayLabel()} · 默认「3张+方向牌」抽法，亲手抽卡；解读以牌面为主，先给你结论、逐张讲含义，问到具体人物/事件时再多渠道深查背景作简短核实。
        </p>
      </div>

      {/* 提问 → 洗牌 → 选牌 → 揭晓，全在首页完成 */}
      <Draw embedded direction={props.direction} setDirection={props.setDirection}
        onDone={props.onDone} onStageChange={setDrawStage} />

      {/* 今日一牌（小卡） */}
      {drawStage === "setup" && (
        <section className="soft-card mt-6 flex items-center gap-4 rounded-[26px] p-4" aria-label="今日一牌">
          {revealed ? (
            <div className="flip-in shrink-0"><CardFace card={card} reversed={daily.data?.reversed} w={72} /></div>
          ) : (
            <button type="button" aria-label="翻开今日一牌" className="shrink-0 transition active:scale-95"
              onClick={() => { setFlipped(true); reveal.mutate(); }}>
              <CardBack w={72} small />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold tracking-wider text-[#d14d8a]">
              {I.sparkle("h-3 w-3")} DAILY TAROT · 今日一牌
            </div>
            <div className="mt-1 text-[16px] font-bold text-[#5b2a72]">
              {revealed ? `${card.name}${daily.data?.reversed ? " · 逆位" : " · 正位"}` : "点击翻开今日指引"}
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-[#8a6a9e]">
              {revealed
                ? `${card.keywords.join(" · ")} — ${daily.data?.reversed ? card.reversed : card.upright}`
                : "抽牌前，也可以先看看今天的能量。"}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

/* ---------- 抽牌流程 ---------- */
type DrawStage = "setup" | "shuffle" | "pick" | "reveal";

function Draw(props: {
  direction: Direction;
  setDirection: (d: Direction) => void;
  onDone: (r: Reading) => void;
  /** 首页内嵌时去掉自己的标题与左右边距，提问框直接置顶 */
  embedded?: boolean;
  onStageChange?: (stage: DrawStage) => void;
}) {
  const queryClient = useQueryClient();
  const [stage, setStage] = useState<DrawStage>("setup");
  const [question, setQuestion] = useState("");
  const [spread, setSpread] = useState<string>("threeGuide");
  const [style, setStyle] = useState<ReadingStyle>("全盘合成");
  const [seedInput, setSeedInput] = useState("");
  const [seed, setSeed] = useState("");
  const [deck, setDeck] = useState<Drawn[]>([]);
  const [pickedIdx, setPickedIdx] = useState<number[]>([]);
  const [error, setError] = useState("");
  // 高级选项（方向/牌阵/风格/洗牌种子）默认折叠：首页只露提问 + 洗牌 + 今日一牌
  const [showAdvanced, setShowAdvanced] = useState(false);
  const requestIdRef = useRef("");
  const [showCustom, setShowCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPositions, setCustomPositions] = useState("");
  const customSpreads = useQuery({ queryKey: ["customSpreads"], queryFn: () => api.listCustomSpreads({}) });
  const customList = customSpreads.data?.spreads ?? [];
  const knownSpread = (SPREADS as Record<string, { name: string; desc: string; positions: readonly string[] }>)[spread];
  const activeCustom = customList.find((c) => `custom-${c.id}` === spread);
  const positions: readonly string[] = knownSpread?.positions ?? activeCustom?.positions ?? SPREADS.threeGuide.positions;
  const spreadName = knownSpread?.name ?? activeCustom?.name ?? "自创牌阵";
  const need = positions.length;
  const createCustom = useMutation({
    mutationFn: () => api.createCustomSpread({
      name: customName.trim(),
      positions: customPositions.split(/[,，、\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 13),
    }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["customSpreads"] });
      setSpread(`custom-${res.id}`);
      setShowCustom(false); setCustomName(""); setCustomPositions(""); setError("");
    },
    onError: (e) => setError(e instanceof Error ? e.message : "牌阵保存失败"),
  });
  const deleteCustom = useMutation({
    mutationFn: (id: number) => api.deleteCustomSpread({ id }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["customSpreads"] }); setSpread("threeGuide"); },
    onError: () => {},
  });
  const { onStageChange } = props;
  useEffect(() => { onStageChange?.(stage); }, [stage, onStageChange]);

  const interpret = useMutation({
    mutationFn: (cards: Drawn[]) => {
      // 幂等键同步生成：连点/重试共用同一键，服务端只存一条
      if (!requestIdRef.current) requestIdRef.current = newRequestId();
      return api.interpret({
        question: question.trim(), direction: props.direction, spread, spreadName, style,
        shuffleSeed: seed, source: "抽牌", cards, clientRequestId: requestIdRef.current,
      });
    },
    onSuccess: (res) => { requestIdRef.current = ""; props.onDone(res.reading); },
    onError: (e) => setError(e instanceof Error ? e.message : "解读失败，请重试"),
  });

  const startShuffle = () => {
    if (!question.trim()) { setError("先写下你想问的问题，再开始抽牌"); return; }
    setError("");
    requestIdRef.current = "";
    const useSeed = seedInput.trim() || newSeed();
    setSeed(useSeed);
    setDeck(gsrShuffle(useSeed));
    setPickedIdx([]);
    setStage("shuffle");
    setTimeout(() => setStage("pick"), 1900);
  };

  const pick = (idx: number) => {
    if (pickedIdx.includes(idx) || pickedIdx.length >= need) return;
    const next = [...pickedIdx, idx];
    setPickedIdx(next);
    if (next.length === need) setTimeout(() => setStage("reveal"), 450);
  };

  const pickedCards: Drawn[] = pickedIdx.map((idx, i) => ({
    cardId: deck[idx]?.cardId ?? "star",
    reversed: deck[idx]?.reversed ?? false,
    position: positions[i] ?? "",
  }));

  return (
    <div className={props.embedded ? "" : "rise-in px-5"}>
      {!props.embedded && (
        <h1 className="pt-4 text-[26px] font-extrabold text-[#5b2a72]">抽牌 <span className="grad-text text-[15px] font-semibold">✦ 直接提问，然后抽卡</span></h1>
      )}

      {stage === "setup" && (
        <div className="mt-4 space-y-5">
          <section className="soft-card rounded-[26px] p-4">
            <label htmlFor="tarot-question" className="text-[16px] font-bold text-[#5b2a72]">✦ 写下你的问题</label>
            <p className="mt-0.5 text-[12px] leading-relaxed text-[#9a7fae]">问题越具体，结论越贴合。解读以抽到的牌为主；问到具体人物/事件时，会多渠道深查背景作次要核实，不会拿背景压过牌面。</p>
            <textarea id="tarot-question" {...FIELDS.interpret.question} value={question} rows={3}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="例如：我和他接下来会怎样？或问具体人物：某某和某某为什么不再联系了？"
              className="mt-2.5 w-full resize-none rounded-2xl border border-[#f0dcf2] bg-white/90 px-4 py-3 text-[15px] text-[#4a2b5c] outline-none placeholder:text-[#c4a8d4] focus:border-[#f78fb8]" />
            <div className="mt-2 flex flex-wrap gap-2">
              {["我和他接下来会怎样？", "这份工作适合我吗？", "最近财运如何？", "我该做这个决定吗？"].map((q) => (
                <button key={q} type="button" onClick={() => setQuestion(q)}
                  className="rounded-full bg-[#fdf0f7] px-3 py-1.5 text-[12px] font-medium text-[#b0528f]">{q}</button>
              ))}
            </div>
          </section>

          <button type="button" aria-expanded={showAdvanced} onClick={() => setShowAdvanced((v) => !v)}
            className="soft-card flex w-full items-center justify-between rounded-full px-5 py-3 text-left">
            <span className="text-[13.5px] font-semibold text-[#b0528f]">
              高级选项
              <span className="ml-2 font-medium text-[#9a7fae]">
                {spreadName} · {props.direction} · {style}{seedInput.trim() ? " · 自定义种子" : ""}
              </span>
            </span>
            <span aria-hidden className="text-[13px] text-[#b07cc6]">{showAdvanced ? "收起 ▴" : "展开 ▾"}</span>
          </button>

          {showAdvanced && (<>
          <section>
            <h2 className="text-[15px] font-bold text-[#5b2a72]">解读方向 <span className="text-[12px] font-medium text-[#b07cc6]">可选 · 不选就是综合，直接看牌意</span></h2>
            <div className="mt-2.5 flex gap-2">
              {(["感情", "事业", "财运", "综合"] as Direction[]).map((d) => (
                <button key={d} type="button" aria-pressed={props.direction === d}
                  onClick={() => props.setDirection(d)}
                  className={`flex-1 rounded-full py-2.5 text-[14px] font-semibold transition ${
                    props.direction === d ? "grad-btn text-white" : "soft-card text-[#8a6a9e]"
                  }`}>{d}</button>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-[15px] font-bold text-[#5b2a72]">选择牌阵 <span className="text-[12px] font-medium text-[#b07cc6]">默认 3张+方向牌 · 共 15 种 + 自创</span></h2>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              {(Object.keys(SPREADS) as SpreadKey[]).map((k) => {
                const sp = SPREADS[k];
                const active = spread === k;
                return (
                  <button key={k} type="button" aria-pressed={active} onClick={() => setSpread(k)}
                    className={`rounded-[20px] px-3.5 py-3 text-left transition ${
                      active ? "border-2 border-[#f78fb8] bg-[linear-gradient(165deg,#fff0f7,#f1eaff)] shadow-lg shadow-pink-200/60"
                        : "soft-card border-2 border-transparent"
                    }`}>
                    <span className="block text-[14px] font-bold text-[#5b2a72]">{sp.name} <span className="text-[11px] font-semibold text-[#d14d8a]">{sp.positions.length}张</span>
                      {k === "threeGuide" && <span className="ml-1.5 whitespace-nowrap rounded-full bg-[#f0568f] px-2 py-px text-[10px] font-bold text-white">★ 常用</span>}
                    </span>
                    <span className="mt-0.5 block text-[11.5px] leading-relaxed text-[#9a7fae]">{sp.desc}</span>
                  </button>
                );
              })}
              {customList.map((c) => {
                const key = `custom-${c.id}`;
                const active = spread === key;
                return (
                  <div key={key} className={`relative rounded-[20px] px-3.5 py-3 ${
                    active ? "border-2 border-[#f78fb8] bg-[linear-gradient(165deg,#fff0f7,#f1eaff)] shadow-lg shadow-pink-200/60"
                      : "soft-card border-2 border-transparent"}`}>
                    <button type="button" aria-pressed={active} onClick={() => setSpread(key)} className="block w-full text-left">
                      <span className="block text-[14px] font-bold text-[#5b2a72]">{c.name} <span className="text-[11px] font-semibold text-[#d14d8a]">{c.positions.length}张 · 自创</span></span>
                      <span className="mt-0.5 block text-[11.5px] leading-relaxed text-[#9a7fae]">{c.positions.join(" / ")}</span>
                    </button>
                    <button type="button" aria-label={`删除自创牌阵${c.name}`} onClick={() => deleteCustom.mutate(c.id)}
                      className="absolute right-2 top-2 text-[12px] text-[#c4a8d4]">✕</button>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-[#9a7fae]">牌位：{positions.join(" · ")}</p>
            {showCustom ? (
              <div className="soft-card mt-3 space-y-2.5 rounded-[22px] p-4">
                <label htmlFor="custom-spread-name" className="text-[13.5px] font-bold text-[#5b2a72]">自创牌阵</label>
                <input id="custom-spread-name" value={customName} onChange={(e) => setCustomName(e.target.value)}
                  placeholder="牌阵名字，如：我的月运" {...FIELDS.createCustomSpread.name}
                  className="w-full rounded-2xl border border-[#f0dcf2] bg-white/90 px-4 py-2.5 text-[14px] text-[#4a2b5c] outline-none placeholder:text-[#c4a8d4] focus:border-[#f78fb8]" />
                <label htmlFor="custom-spread-positions" className="sr-only">牌位名称</label>
                <textarea id="custom-spread-positions" value={customPositions} rows={2}
                  onChange={(e) => setCustomPositions(e.target.value)}
                  placeholder="牌位用逗号分隔，如：现状，阻碍，建议，结果（最多13个）"
                  className="w-full resize-none rounded-2xl border border-[#f0dcf2] bg-white/90 px-4 py-2.5 text-[14px] text-[#4a2b5c] outline-none placeholder:text-[#c4a8d4] focus:border-[#f78fb8]" />
                <div className="flex gap-2">
                  <button type="button" disabled={createCustom.isPending}
                    onClick={() => {
                      if (!customName.trim()) { setError("先给自创牌阵起个名字"); return; }
                      if (!customPositions.split(/[,，、]/).map((x) => x.trim()).filter(Boolean).length) { setError("至少写一个牌位"); return; }
                      setError(""); createCustom.mutate();
                    }}
                    className="grad-btn flex-1 rounded-full py-2.5 text-[14px] font-bold text-white disabled:opacity-70">保存牌阵</button>
                  <button type="button" onClick={() => setShowCustom(false)}
                    className="rounded-full bg-[#f6f0fb] px-5 text-[14px] font-medium text-[#8a6a9e]">取消</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setShowCustom(true)}
                className="soft-card mt-3 w-full rounded-full py-2.5 text-[13.5px] font-semibold text-[#b0528f]">＋ 自创牌阵</button>
            )}
          </section>

          <section>
            <h2 className="text-[15px] font-bold text-[#5b2a72]">解读风格</h2>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {STYLES.map((st) => (
                <button key={st} type="button" aria-pressed={style === st} onClick={() => setStyle(st)}
                  className={`rounded-full px-4 py-2.5 text-[13.5px] font-semibold transition ${
                    style === st ? "grad-btn text-white" : "soft-card text-[#8a6a9e]"}`}>{st}</button>
              ))}
            </div>
            <p className="mt-1.5 text-[12px] text-[#9a7fae]">{STYLE_DESC[style]} · 先结论、后逐张含义</p>
          </section>

          <section className="soft-card rounded-[22px] px-4 py-3.5">
            <label htmlFor="shuffle-seed" className="text-[13.5px] font-bold text-[#5b2a72]">真洗牌模拟</label>
            <p className="mt-0.5 text-[12px] leading-relaxed text-[#9a7fae]">
              Gilbert–Shannon–Reeds 模型约 10 次 riffle + 切牌，牌只由洗牌决定、AI 不选牌。填入种子可复现同一副牌序，留空随机生成。
            </p>
            <input id="shuffle-seed" value={seedInput} onChange={(e) => setSeedInput(e.target.value)}
              placeholder="洗牌种子（可选）" {...FIELDS.interpret.shuffleSeed}
              className="mt-2 w-full rounded-2xl border border-[#f0dcf2] bg-white/90 px-4 py-2.5 text-[14px] text-[#4a2b5c] outline-none placeholder:text-[#c4a8d4] focus:border-[#f78fb8]" />
          </section>
          </>)}

          {error && <p role="alert" className="rounded-2xl bg-[#ffe4ef] px-4 py-3 text-[13px] font-medium text-[#c2437f]">{error}</p>}
          <button type="button" onClick={startShuffle}
            className="grad-btn w-full rounded-full py-4 text-[17px] font-bold text-white">
            ✦ 洗牌 · 开始抽卡 ✦
          </button>
          <p className="pb-2 text-center text-[12px] leading-relaxed text-[#9a7fae]">
            解读为自我反思与娱乐参考，不替代医疗、法律、财务等专业意见。
          </p>
        </div>
      )}

      {stage === "shuffle" && (
        <div className="flex flex-col items-center py-16" role="status" aria-label="正在洗牌">
          <div className="relative flex items-end justify-center">
            <div className="shuffle-l"><CardBack w={104} small /></div>
            <div className="shuffle-c z-10 -mx-8"><CardBack w={118} /></div>
            <div className="shuffle-r"><CardBack w={104} small /></div>
          </div>
          <p className="mt-8 text-[16px] font-semibold text-[#b0528f]">正在真洗牌…约 10 次 riffle + 切牌</p>
          <p className="mt-1 text-[13px] text-[#9a7fae]">默念你的问题：「{question.trim()}」</p>
          <p className="mt-1 text-[12px] text-[#b79cc9]">洗牌种子 {seed} · 同一种子可复现同一副牌序</p>
        </div>
      )}

      {stage === "pick" && (
        <div className="mt-4">
          <p className="text-center text-[15px] font-semibold text-[#5b2a72]" role="status">
            滑动牌带，凭直觉点选 {need} 张牌
            <span className="ml-2 rounded-full bg-[#fdf0f7] px-2.5 py-0.5 text-[12px] text-[#d14d8a]">
              已选 {pickedIdx.length} / {need}
              {pickedIdx.length < need && ` · 下一张：${positions[pickedIdx.length]}`}
            </span>
          </p>
          {/* 牌位槽：选中的牌飞入对应牌位 */}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {positions.map((pos, i) => (
              <div key={i} className="flex w-[52px] flex-col items-center">
                {pickedIdx[i] !== undefined ? (
                  <div className="flip-in rounded-[10px] ring-[3px] ring-[#f0568f] ring-offset-2 ring-offset-[#fdeef6]">
                    <CardBack w={44} small />
                  </div>
                ) : (
                  <div className={`flex h-[71px] w-[44px] items-center justify-center rounded-[10px] border-2 border-dashed text-[13px] font-bold ${
                    i === pickedIdx.length ? "border-[#f78fb8] bg-[#fdf0f7] text-[#d14d8a]" : "border-[#e9c8e2] text-[#c4a8d4]"}`}>
                    {i + 1}
                  </div>
                )}
                <span className="mt-1 max-w-full truncate text-[10.5px] font-medium text-[#9a7fae]">{pos}</span>
              </div>
            ))}
          </div>
          {/* 滑动牌带：78 张盖牌横向滑动亲手点选 */}
          <div className="mt-5 overflow-x-auto pb-3 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="牌带，左右滑动选牌">
            <div className="flex w-max px-2">
              {deck.map((_, idx) => {
                const picked = pickedIdx.includes(idx);
                const order = pickedIdx.indexOf(idx);
                return (
                  <button key={idx} type="button" disabled={picked}
                    aria-label={picked ? `已选第 ${order + 1} 张` : `选择第 ${idx + 1} 张盖牌`}
                    onClick={() => pick(idx)}
                    className={`relative shrink-0 transition ${idx > 0 ? "-ml-4" : ""} ${picked ? "-translate-y-3" : "hover:-translate-y-2 active:scale-95"}`}
                    style={{ zIndex: picked ? 30 : idx }}>
                    <div className={picked ? "rounded-[10px] ring-[3px] ring-[#f0568f] ring-offset-2 ring-offset-[#fdeef6]" : ""}>
                      <CardBack w={54} small />
                    </div>
                    {picked && (
                      <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#f0568f] text-[11px] font-bold text-white shadow">
                        {order + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-center text-[12px] text-[#b79cc9]">← 左右滑动牌带，点哪张抽哪张 · 种子 {seed} →</p>
          <button type="button" onClick={() => { setPickedIdx([]); setStage("setup"); }}
            className="soft-card mx-auto mt-5 block rounded-full px-5 py-2.5 text-[13px] font-medium text-[#8a6a9e]">
            重新洗牌 / 改问题
          </button>
        </div>
      )}

      {stage === "reveal" && (
        <div className="mt-4">
          <p className="text-center text-[15px] font-semibold text-[#5b2a72]">你的牌面揭晓 ✦</p>
          <p className="mt-1 text-center text-[12px] text-[#b79cc9]">{spreadName} · {style} · 洗牌种子 {seed} · 点任意牌看详情，逆位已旋转 180°</p>
          {spread === "threeGuide" && pickedCards.length === 4 ? (
            <div className="mt-4">
              <div className="flex justify-center gap-3">
                {pickedCards.slice(0, 3).map((c, i) => (
                  <div key={i} className="flip-in text-center" style={{ animationDelay: `${i * 0.22}s` }}>
                    <CardFace card={cardById(c.cardId)} reversed={c.reversed} w={104} />
                    <div className="mt-1.5 text-[12px] font-semibold text-[#b0528f]">{c.position}</div>
                  </div>
                ))}
              </div>
              <div className="flip-in mt-4 text-center" style={{ animationDelay: "0.7s" }}>
                <div className="mx-auto w-fit rounded-[18px] ring-[3px] ring-[#e9c46a] ring-offset-2 ring-offset-[#fdeef6]">
                  <CardFace card={cardById(pickedCards[3]?.cardId ?? "star")} reversed={pickedCards[3]?.reversed} w={104} />
                </div>
                <div className="mt-1.5 text-[12.5px] font-extrabold text-[#b8860b]">✦ 方向牌 · 最后指引</div>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              {pickedCards.map((c, i) => (
                <div key={i} className="flip-in text-center" style={{ animationDelay: `${i * 0.22}s` }}>
                  <CardFace card={cardById(c.cardId)} reversed={c.reversed} w={pickedCards.length > 6 ? 76 : pickedCards.length > 3 ? 96 : 118} />
                  <div className="mt-1.5 text-[12px] font-semibold text-[#b0528f]">{c.position}</div>
                </div>
              ))}
            </div>
          )}
          {error && <p role="alert" className="mt-4 rounded-2xl bg-[#ffe4ef] px-4 py-3 text-[13px] font-medium text-[#c2437f]">{error}</p>}
          <button type="button" disabled={interpret.isPending}
            onClick={() => { setError(""); interpret.mutate(pickedCards); }}
            className="grad-btn mt-6 w-full rounded-full py-4 text-[17px] font-bold text-white disabled:opacity-70">
            {interpret.isPending ? "✦ 正在读牌解读…" : "✦ 读牌解读 · 给出结论 ✦"}
          </button>
          {interpret.isPending && <InterpretProgress />}
          <button type="button" disabled={interpret.isPending} onClick={() => { setPickedIdx([]); setStage("setup"); }}
            className="soft-card mx-auto mt-4 block rounded-full px-5 py-2.5 text-[13px] font-medium text-[#8a6a9e]">
            重新抽牌
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- 生成分享长图：问题 + 答案 + 逐张解释，落款青棠 · 仅供娱乐 ----------
   纯前端 Canvas 绘制（1080px 宽高清长图），不依赖截图库：
   先量一遍总高度再正式绘制，保证文字不截断、牌面与页面同款浅紫粉样式。 */
const ARCANA_STOPS: Record<TarotCard["arcana"], [string, string, string]> = {
  major: ["#fdf0f7", "#e9d5ff", "#fbcfe8"],
  wands: ["#fff7ed", "#fed7aa", "#fbcfe8"],
  cups: ["#fdf2f8", "#fbcfe8", "#ddd6fe"],
  swords: ["#eef2ff", "#c7d2fe", "#fbcfe8"],
  pentacles: ["#fefce8", "#fde68a", "#fbcfe8"],
};
const IMG_FONT = `"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif`;
const IMG_SERIF = `Georgia, "Songti SC", "STSong", serif`;

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    if (!para) { lines.push(""); continue; }
    let line = "";
    for (const ch of para) {
      if (line && ctx.measureText(line + ch).width > maxW) {
        // 行首避头尾：闭合标点不单独起行，贴回上一行
        if ("，。、；：！？）】》」』·…".includes(ch)) { line += ch; continue; }
        lines.push(line);
        line = ch;
      } else {
        line += ch;
      }
    }
    if (line) lines.push(line);
  }
  return lines.length ? lines : [""];
}

/** 在 (x,y) 左上起绘制多行文本，返回占用高度；draw=false 时只量高 */
function textBlock(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  maxW: number, lineH: number, draw: boolean,
): number {
  const lines = wrapLines(ctx, text, maxW);
  if (draw) {
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * lineH));
  }
  return lines.length * lineH;
}

function pillWidth(ctx: CanvasRenderingContext2D, text: string, font: string, padX: number): number {
  ctx.font = font;
  return ctx.measureText(text).width + padX * 2;
}

function drawPill(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  opts: { bg: string; fg: string; font: string; padX?: number; h?: number },
): number {
  const padX = opts.padX ?? 22;
  const h = opts.h ?? 48;
  const w = pillWidth(ctx, text, opts.font, padX);
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = opts.bg;
  ctx.fill();
  ctx.font = opts.font;
  ctx.fillStyle = opts.fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + w / 2, y + h / 2 + 1);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  return w;
}

/** 一排可换行的标签，返回占用高度 */
function pillRow(
  ctx: CanvasRenderingContext2D,
  items: Array<{ text: string; bg: string; fg: string }>,
  x: number, y: number, maxW: number, draw: boolean,
): number {
  const font = `600 27px ${IMG_FONT}`;
  const h = 48;
  const gap = 14;
  let cx = x;
  let cy = y;
  let rows = 1;
  for (const it of items) {
    const w = pillWidth(ctx, it.text, font, 22);
    if (cx > x && cx + w > x + maxW) { cx = x; cy += h + gap; rows++; }
    if (draw) drawPill(ctx, it.text, cx, cy, { bg: it.bg, fg: it.fg, font, h });
    cx += w + gap;
  }
  return items.length ? rows * h + (rows - 1) * gap : 0;
}

function drawMiniCard(
  ctx: CanvasRenderingContext2D, card: TarotCard, reversed: boolean,
  x: number, y: number, w: number, goldRing: boolean,
) {
  const h = w * 1.62;
  const stops = ARCANA_STOPS[card.arcana];
  const grad = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  grad.addColorStop(0, stops[0]);
  grad.addColorStop(0.55, stops[1]);
  grad.addColorStop(1, stops[2]);
  ctx.save();
  ctx.shadowColor = "rgba(150,100,190,0.28)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 22);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 22);
  ctx.strokeStyle = goldRing ? "#d9a441" : "#f6d9a8";
  ctx.lineWidth = goldRing ? 7 : 4;
  ctx.stroke();
  rr(ctx, x + 9, y + 9, w - 18, h - 18, 16);
  ctx.strokeStyle = "rgba(217,164,65,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = `${Math.max(20, w * 0.11)}px ${IMG_SERIF}`;
  ctx.fillStyle = "#8b5cf6";
  ctx.fillText(card.numeral, x + w / 2, y + h * 0.055);
  // 符号（逆位旋转 180°，与页面一致）
  ctx.save();
  ctx.translate(x + w / 2, y + h * 0.42);
  if (reversed) ctx.rotate(Math.PI);
  ctx.font = `${w * 0.36}px ${IMG_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(card.symbol, 0, 0);
  ctx.restore();
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = `${Math.max(16, w * 0.075)}px ${IMG_FONT}`;
  ctx.fillStyle = "#e5639e";
  ctx.fillText("✦ ♥ ✦", x + w / 2, y + h * 0.575);
  ctx.font = `700 ${Math.max(26, w * 0.135)}px ${IMG_FONT}`;
  ctx.fillStyle = "#4a2b5c";
  ctx.fillText(card.name, x + w / 2, y + h * 0.665);
  ctx.font = `${Math.max(14, w * 0.058)}px ${IMG_FONT}`;
  ctx.fillStyle = "#9a7fae";
  ctx.fillText(card.en.toUpperCase(), x + w / 2, y + h * 0.775);
  const label = reversed ? "逆位" : "正位";
  const pw = pillWidth(ctx, label, `600 ${Math.max(20, w * 0.085)}px ${IMG_FONT}`, 18);
  drawPill(ctx, label, x + (w - pw) / 2, y + h * 0.845, {
    bg: reversed ? "rgba(139,92,246,0.16)" : "rgba(229,99,158,0.16)",
    fg: reversed ? "#7c4dff" : "#d14d8a",
    font: `600 ${Math.max(20, w * 0.085)}px ${IMG_FONT}`,
    padX: 18,
    h: Math.max(36, w * 0.14),
  });
  ctx.textAlign = "left";
}

async function generateReadingImage(reading: Reading, followups: Reading["followups"]): Promise<Blob> {
  const W = 1080;
  const PAD = 72;
  const CW = W - PAD * 2;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = 16;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("当前浏览器不支持生成图片");
  const spreadName = reading.spreadName || SPREADS[reading.spread as SpreadKey]?.name || reading.spread;
  const conclusion = reading.interpretation.conclusion ?? reading.interpretation.overview ?? "";
  const background = reading.interpretation.background;
  const dateText = new Date(reading.createdAt).toLocaleString("zh-CN", {
    year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
  const credColors: Record<string, { bg: string; fg: string }> = {
    "已证实": { bg: "#e6f7ee", fg: "#2e8b57" },
    "公开说法": { bg: "#e8f0fe", fg: "#3b6fd4" },
    "粉丝传闻": { bg: "#fff3d6", fg: "#b8860b" },
    "待核实": { bg: "#f1eaff", fg: "#7c4dff" },
  };

  const layout = (draw: boolean): number => {
    let y = 64;
    /* 头部：星语塔罗 + 日期 */
    if (draw) {
      const g = ctx.createLinearGradient(PAD, y, PAD + 92, y + 92);
      g.addColorStop(0, "#f78fb8");
      g.addColorStop(1, "#a78bfa");
      ctx.beginPath();
      ctx.arc(PAD + 46, y + 46, 46, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.font = `52px ${IMG_FONT}`;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("☾", PAD + 46, y + 50);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = `800 52px ${IMG_FONT}`;
      ctx.fillStyle = "#5b2a72";
      ctx.fillText("星语塔罗", PAD + 116, y + 2);
      ctx.font = `600 24px ${IMG_FONT}`;
      ctx.fillStyle = "#b07cc6";
      ctx.fillText("A I   T A R O T", PAD + 118, y + 66);
      ctx.font = `500 27px ${IMG_FONT}`;
      ctx.fillStyle = "#9a7fae";
      ctx.textAlign = "right";
      ctx.fillText(dateText, W - PAD, y + 30);
      ctx.textAlign = "left";
    }
    y += 92 + 34;
    y += pillRow(ctx, [
      { text: reading.direction, bg: "#fdf0f7", fg: "#d14d8a" },
      { text: spreadName, bg: "#f1eaff", fg: "#7c4dff" },
      { text: reading.style, bg: "#fff3d6", fg: "#b8860b" },
    ], PAD, y, CW, draw);
    y += 36;

    /* 问题卡 */
    {
      const innerX = PAD + 40;
      const innerW = CW - 80;
      ctx.font = `800 46px ${IMG_FONT}`;
      const qH = textBlock(ctx, `「${reading.question}」`, innerX, 0, innerW, 64, false);
      const cardH = 34 + 40 + 14 + qH + 36;
      if (draw) {
        ctx.save();
        ctx.shadowColor = "rgba(190,130,200,0.20)";
        ctx.shadowBlur = 26;
        ctx.shadowOffsetY = 8;
        rr(ctx, PAD, y, CW, cardH, 36);
        const g = ctx.createLinearGradient(PAD, y, PAD + CW, y + cardH);
        g.addColorStop(0, "#fff0f7");
        g.addColorStop(1, "#f1eaff");
        ctx.fillStyle = g;
        ctx.fill();
        ctx.restore();
        ctx.font = `700 30px ${IMG_FONT}`;
        ctx.fillStyle = "#d14d8a";
        ctx.fillText("✦ 我的问题", innerX, y + 34);
        ctx.font = `800 46px ${IMG_FONT}`;
        ctx.fillStyle = "#5b2a72";
        textBlock(ctx, `「${reading.question}」`, innerX, y + 88, innerW, 64, true);
      }
      y += cardH + 36;
    }

    /* 牌面 */
    {
      const n = reading.cards.length;
      const cols = n <= 4 ? Math.max(1, n) : n <= 6 ? 3 : 4;
      const gap = 28;
      const cardW = Math.min(n === 1 ? 250 : 216, (CW - 80 - gap * (cols - 1)) / cols);
      const cardH = cardW * 1.62;
      const labelH = 44;
      const rows = Math.ceil(n / cols);
      const gridH = rows * (cardH + labelH) + (rows - 1) * 22;
      const cardBoxH = 34 + 42 + 20 + gridH + 34;
      if (draw) {
        ctx.save();
        ctx.shadowColor = "rgba(190,130,200,0.16)";
        ctx.shadowBlur = 26;
        ctx.shadowOffsetY = 8;
        rr(ctx, PAD, y, CW, cardBoxH, 36);
        ctx.fillStyle = "rgba(255,255,255,0.88)";
        ctx.fill();
        ctx.restore();
        ctx.font = `800 34px ${IMG_FONT}`;
        ctx.fillStyle = "#5b2a72";
        ctx.fillText("✦ 抽到的牌", PAD + 40, y + 34);
        reading.cards.forEach((c, i) => {
          const row = Math.floor(i / cols);
          const inRow = Math.min(cols, n - row * cols);
          const rowW = inRow * cardW + (inRow - 1) * gap;
          const x = PAD + (CW - rowW) / 2 + (i % cols) * (cardW + gap);
          const cy = y + 96 + row * (cardH + labelH + 22);
          drawMiniCard(ctx, cardById(c.cardId), c.reversed, x, cy, cardW,
            reading.spread === "threeGuide" && i === 3);
          ctx.font = `700 28px ${IMG_FONT}`;
          ctx.fillStyle = reading.spread === "threeGuide" && i === 3 ? "#b8860b" : "#b0528f";
          ctx.textAlign = "center";
          ctx.fillText(c.position, x + cardW / 2, cy + cardH + 10);
          ctx.textAlign = "left";
        });
      }
      y += cardBoxH + 36;
    }

    /* 通用文字卡：标题 + 正文（+ 可选标签行） */
    const textCard = (
      title: string, titleColor: string, body: string,
      opts: { bg?: [string, string]; bodyColor?: string; tags?: string[] } = {},
    ) => {
      const innerX = PAD + 40;
      const innerW = CW - 80;
      ctx.font = `500 35px ${IMG_FONT}`;
      const bodyH = textBlock(ctx, body, innerX, 0, innerW, 54, false);
      const tagsH = opts.tags?.length
        ? pillRow(ctx, opts.tags.map((t) => ({ text: `# ${t}`, bg: "rgba(255,255,255,0.85)", fg: "#b0528f" })), innerX, 0, innerW, false) + 20
        : 0;
      const cardH = 34 + 44 + 16 + bodyH + tagsH + 36;
      if (draw) {
        ctx.save();
        ctx.shadowColor = "rgba(190,130,200,0.16)";
        ctx.shadowBlur = 26;
        ctx.shadowOffsetY = 8;
        rr(ctx, PAD, y, CW, cardH, 36);
        if (opts.bg) {
          const g = ctx.createLinearGradient(PAD, y, PAD + CW, y + cardH);
          g.addColorStop(0, opts.bg[0]);
          g.addColorStop(1, opts.bg[1]);
          ctx.fillStyle = g;
        } else {
          ctx.fillStyle = "rgba(255,255,255,0.88)";
        }
        ctx.fill();
        ctx.restore();
        ctx.font = `800 36px ${IMG_FONT}`;
        ctx.fillStyle = titleColor;
        ctx.fillText(title, innerX, y + 34);
        ctx.font = `500 35px ${IMG_FONT}`;
        ctx.fillStyle = opts.bodyColor ?? "#4a2b5c";
        textBlock(ctx, body, innerX, y + 94, innerW, 54, true);
        if (opts.tags?.length) {
          pillRow(ctx, opts.tags.map((t) => ({ text: `# ${t}`, bg: "rgba(255,255,255,0.85)", fg: "#b0528f" })),
            innerX, y + 94 + bodyH + 20, innerW, true);
        }
      }
      y += cardH + 36;
    };

    /* 结论 */
    textCard("✦ 结论 · 由牌面推出", "#d14d8a", conclusion, {
      bg: ["#fdf0f7", "#f1eaff"],
      tags: reading.interpretation.tags,
    });

    /* 每张牌的含义 */
    if (draw) {
      ctx.font = `800 38px ${IMG_FONT}`;
      ctx.fillStyle = "#5b2a72";
      ctx.fillText("✦ 每张牌的含义", PAD + 4, y);
    }
    y += 58;
    reading.interpretation.perCard.forEach((pc, i) => {
      const drawn = reading.cards[i];
      const innerX = PAD + 40;
      const innerW = CW - 80;
      ctx.font = `500 34px ${IMG_FONT}`;
      const bodyH = textBlock(ctx, pc.text, innerX, 0, innerW, 52, false);
      const cardH = 30 + 44 + 12 + bodyH + 32;
      if (draw) {
        ctx.save();
        ctx.shadowColor = "rgba(190,130,200,0.14)";
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 6;
        rr(ctx, PAD, y, CW, cardH, 32);
        ctx.fillStyle = "rgba(255,255,255,0.88)";
        ctx.fill();
        ctx.restore();
        ctx.font = `800 33px ${IMG_FONT}`;
        ctx.fillStyle = "#d14d8a";
        const title = `${pc.position} · ${pc.cardName}`;
        ctx.fillText(title, innerX, y + 30);
        if (drawn) {
          const tw = ctx.measureText(title).width;
          drawPill(ctx, drawn.reversed ? "逆位" : "正位", innerX + tw + 18, y + 26, {
            bg: drawn.reversed ? "rgba(139,92,246,0.16)" : "rgba(229,99,158,0.16)",
            fg: drawn.reversed ? "#7c4dff" : "#d14d8a",
            font: `700 25px ${IMG_FONT}`, padX: 18, h: 42,
          });
        }
        ctx.font = `500 34px ${IMG_FONT}`;
        ctx.fillStyle = "#5b4370";
        textBlock(ctx, pc.text, innerX, y + 86, innerW, 52, true);
      }
      y += cardH + 24;
    });
    y += 12;

    /* 小建议 */
    textCard("✦ 给你的小建议", "#b8860b", reading.interpretation.advice, {
      bg: ["#fffaf0", "#fff3d6"], bodyColor: "#6d5636",
    });

    /* 背景核实（次要参照，排在牌面分析之后并精简：最多 5 个节点、3 条缺口） */
    if (background?.needed) {
      const timelineItems = background.timeline.slice(0, 5);
      const gapItems = background.gaps.slice(0, 3);
      const innerX = PAD + 40;
      const innerW = CW - 80;
      const textX = innerX + 46;
      const textW = innerW - 46;
      let inner = 34 + 44 + 16;
      const measure = (text: string, font: string, maxW: number, lineH: number) => {
        ctx.font = font;
        return textBlock(ctx, text, 0, 0, maxW, lineH, false);
      };
      if (background.overview) inner += measure(background.overview, `500 33px ${IMG_FONT}`, innerW, 50) + 24;
      const itemHeights = timelineItems.map((t) => {
        let h = 46; // 时期 + 可信度行
        h += measure(t.event, `500 33px ${IMG_FONT}`, textW, 50);
        if (t.basis) h += 6 + measure(`依据：${t.basis}`, `400 25px ${IMG_FONT}`, textW, 36);
        return h + 26;
      });
      inner += itemHeights.reduce((a, b) => a + b, 0);
      let gapsH = 0;
      if (gapItems.length) {
        gapsH = 24 + 40 + gapItems.reduce(
          (a, g) => a + measure(`· ${g}`, `400 29px ${IMG_FONT}`, innerW - 40, 44), 0) + 24;
        inner += gapsH + 8;
      }
      const cardH = inner + 28;
      if (draw) {
        ctx.save();
        ctx.shadowColor = "rgba(190,130,200,0.16)";
        ctx.shadowBlur = 26;
        ctx.shadowOffsetY = 8;
        rr(ctx, PAD, y, CW, cardH, 36);
        ctx.fillStyle = "rgba(255,255,255,0.88)";
        ctx.fill();
        ctx.restore();
        let cy = y + 34;
        ctx.font = `800 36px ${IMG_FONT}`;
        ctx.fillStyle = "#5b2a72";
        ctx.fillText(`✦ 背景核实（次要参照）· ${background.subjects.join("与")}`, innerX, cy);
        cy += 60;
        if (background.overview) {
          ctx.font = `500 33px ${IMG_FONT}`;
          ctx.fillStyle = "#5b4370";
          cy += textBlock(ctx, background.overview, innerX, cy, innerW, 50, true) + 24;
        }
        timelineItems.forEach((t, i) => {
          const itemH = itemHeights[i] ?? 0;
          // 时间轴圆点与竖线
          ctx.beginPath();
          ctx.arc(innerX + 10, cy + 16, 9, 0, Math.PI * 2);
          ctx.fillStyle = "#f0568f";
          ctx.fill();
          if (i < timelineItems.length - 1) {
            ctx.strokeStyle = "#f0c9e0";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(innerX + 10, cy + 32);
            ctx.lineTo(innerX + 10, cy + itemH);
            ctx.stroke();
          }
          ctx.font = `800 32px ${IMG_FONT}`;
          ctx.fillStyle = "#5b2a72";
          ctx.fillText(t.period, textX, cy);
          const periodW = ctx.measureText(t.period).width;
          const cc = credColors[t.credibility] ?? credColors["待核实"] ?? { bg: "#f1eaff", fg: "#7c4dff" };
          drawPill(ctx, t.credibility, textX + periodW + 18, cy - 2, {
            bg: cc.bg, fg: cc.fg, font: `700 24px ${IMG_FONT}`, padX: 16, h: 40,
          });
          let ty = cy + 46;
          ctx.font = `500 33px ${IMG_FONT}`;
          ctx.fillStyle = "#5b4370";
          ty += textBlock(ctx, t.event, textX, ty, textW, 50, true);
          if (t.basis) {
            ty += 6;
            ctx.font = `400 25px ${IMG_FONT}`;
            ctx.fillStyle = "#b79cc9";
            textBlock(ctx, `依据：${t.basis}`, textX, ty, textW, 36, true);
          }
          cy += itemH;
        });
        if (gapItems.length) {
          cy += 8;
          rr(ctx, innerX, cy, innerW, gapsH, 24);
          ctx.fillStyle = "rgba(253,244,251,0.9)";
          ctx.fill();
          ctx.setLineDash([8, 7]);
          ctx.strokeStyle = "#e9c8e2";
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.setLineDash([]);
          let gy = cy + 24;
          ctx.font = `700 29px ${IMG_FONT}`;
          ctx.fillStyle = "#b0528f";
          ctx.fillText("没查到 / 与牌面不一致的部分", innerX + 24, gy);
          gy += 40;
          ctx.font = `400 29px ${IMG_FONT}`;
          ctx.fillStyle = "#8a6a9e";
          for (const g of gapItems) {
            gy += textBlock(ctx, `· ${g}`, innerX + 24, gy, innerW - 48, 44, true);
          }
        }
      }
      y += cardH + 36;
    }

    /* 追问 */
    if (followups.length) {
      if (draw) {
        ctx.font = `800 38px ${IMG_FONT}`;
        ctx.fillStyle = "#5b2a72";
        ctx.fillText("✦ 追问与回答", PAD + 4, y);
      }
      y += 58;
      for (const f of followups) {
        const innerX = PAD + 40;
        const innerW = CW - 80;
        ctx.font = `700 34px ${IMG_FONT}`;
        const qH = textBlock(ctx, `问：${f.question}`, innerX, 0, innerW, 52, false);
        ctx.font = `500 34px ${IMG_FONT}`;
        const aH = textBlock(ctx, f.answer, innerX, 0, innerW, 52, false);
        const cardH = 32 + qH + 14 + aH + 32;
        if (draw) {
          ctx.save();
          ctx.shadowColor = "rgba(190,130,200,0.14)";
          ctx.shadowBlur = 22;
          ctx.shadowOffsetY = 6;
          rr(ctx, PAD, y, CW, cardH, 32);
          ctx.fillStyle = "rgba(255,255,255,0.88)";
          ctx.fill();
          ctx.restore();
          ctx.font = `700 34px ${IMG_FONT}`;
          ctx.fillStyle = "#b0528f";
          textBlock(ctx, `问：${f.question}`, innerX, y + 32, innerW, 52, true);
          ctx.font = `500 34px ${IMG_FONT}`;
          ctx.fillStyle = "#5b4370";
          textBlock(ctx, f.answer, innerX, y + 32 + qH + 14, innerW, 52, true);
        }
        y += cardH + 24;
      }
      y += 12;
    }

    /* 来源摘要（链接在空间内解读里，图里只记条数与站点数） */
    if (reading.sources.length) {
      const domains = new Set(reading.sources.map((s) => s.domain || domainOf(s.url)).filter(Boolean));
      const bgCount = reading.sources.filter((s) => s.kind === "背景").length;
      const line = `牌义来源 ${reading.sources.length - bgCount} 条${bgCount ? ` · 背景核实 ${bgCount} 条` : ""} · ${domains.size} 个站点（链接见空间内解读）`;
      if (draw) {
        ctx.font = `400 26px ${IMG_FONT}`;
        ctx.fillStyle = "#b79cc9";
        ctx.textAlign = "center";
        ctx.fillText(line, W / 2, y);
        ctx.textAlign = "left";
      }
      y += 40 + 28;
    }

    /* 落款：青棠 · 仅供娱乐 */
    if (draw) {
      ctx.strokeStyle = "#f0c9e0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(PAD + 60, y + 14);
      ctx.lineTo(W / 2 - 44, y + 14);
      ctx.moveTo(W / 2 + 44, y + 14);
      ctx.lineTo(W - PAD - 60, y + 14);
      ctx.stroke();
      ctx.font = `34px ${IMG_FONT}`;
      ctx.fillStyle = "#f0568f";
      ctx.textAlign = "center";
      ctx.fillText("♥", W / 2, y);
      ctx.textAlign = "left";
    }
    y += 56;
    if (draw) {
      ctx.font = `800 58px ${IMG_FONT}`;
      const g = ctx.createLinearGradient(W / 2 - 90, y, W / 2 + 90, y);
      g.addColorStop(0, "#e5639e");
      g.addColorStop(1, "#8b5cf6");
      ctx.fillStyle = g;
      ctx.textAlign = "center";
      ctx.fillText("青 棠", W / 2, y);
      ctx.textAlign = "left";
    }
    y += 58 + 30;
    if (draw) {
      const font = `800 34px ${IMG_FONT}`;
      const w = pillWidth(ctx, "仅 供 娱 乐", font, 44);
      const g = ctx.createLinearGradient(W / 2 - w / 2, y, W / 2 + w / 2, y);
      g.addColorStop(0, "#f78fb8");
      g.addColorStop(0.5, "#e879c6");
      g.addColorStop(1, "#a78bfa");
      rr(ctx, W / 2 - w / 2, y, w, 66, 33);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.font = font;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("仅 供 娱 乐", W / 2, y + 34);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
    }
    y += 66 + 30;
    ctx.font = `400 25px ${IMG_FONT}`;
    const disclaimer = "解读为自我反思与娱乐参考，不替代医疗、法律、财务等专业意见。";
    if (draw) {
      ctx.fillStyle = "#b79cc9";
      ctx.textAlign = "center";
      ctx.fillText(disclaimer, W / 2, y);
      ctx.textAlign = "left";
    }
    y += 38 + 64;
    return y;
  };

  const totalH = Math.ceil(layout(false));
  canvas.height = totalH;
  // 背景：与页面同款浅紫粉渐变 + 柔光
  const bg = ctx.createLinearGradient(0, 0, 0, totalH);
  bg.addColorStop(0, "#fdf4fb");
  bg.addColorStop(0.45, "#f6ecfc");
  bg.addColorStop(1, "#fdeef6");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, totalH);
  const blob = (cx: number, cy: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  blob(W * 0.92, 60, 520, "rgba(255,199,226,0.55)");
  blob(40, totalH * 0.35, 560, "rgba(216,196,255,0.45)");
  blob(W * 0.95, totalH * 0.78, 480, "rgba(255,214,236,0.5)");
  // 散落小星星
  ctx.fillStyle = "rgba(242,184,208,0.8)";
  const stars: Array<[number, number, number]> = [
    [52, 300, 26], [1010, 420, 30], [44, totalH * 0.55, 24], [1024, totalH * 0.62, 26],
    [60, totalH - 320, 24], [1006, totalH - 460, 28],
  ];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [sx, sy, size] of stars) {
    ctx.font = `${size}px ${IMG_FONT}`;
    ctx.fillText("✦", sx, sy);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  layout(true);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("图片生成失败，请重试"))),
      "image/png",
    );
  });
}

/* ---------- 解读详情 + 追问 ---------- */
function ReadingView(props: { reading: Reading | null; goDraw: () => void; goHistory: () => void }) {
  const queryClient = useQueryClient();
  const [followQ, setFollowQ] = useState("");
  const [localFollowups, setLocalFollowups] = useState<Reading["followups"]>([]);
  const [error, setError] = useState("");
  const [shareImg, setShareImg] = useState<{ url: string; blob: Blob; filename: string } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [shareError, setShareError] = useState("");
  const reading = props.reading;

  const followRequestIdRef = useRef("");
  const follow = useMutation({
    mutationFn: () => {
      if (!followRequestIdRef.current) followRequestIdRef.current = newRequestId();
      return api.followUp({
        readingId: reading?.id ?? 0, question: followQ.trim(),
        clientRequestId: followRequestIdRef.current,
      });
    },
    onSuccess: (res) => {
      followRequestIdRef.current = "";
      setLocalFollowups((prev) => (prev.some((f) => f.id === res.id) ? prev : [...prev, res]));
      setFollowQ("");
      queryClient.invalidateQueries({ queryKey: ["history"] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "追问失败，请重试"),
  });

  if (!reading) {
    return (
      <div className="rise-in flex flex-col items-center px-5 py-20 text-center">
        <div className="floaty"><CardBack w={130} /></div>
        <h1 className="mt-6 text-[20px] font-bold text-[#5b2a72]">还没有解读</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[#9a7fae]">在首页直接提问、亲手抽卡（默认 3张+方向牌），<br />我以牌面为主解读，先给你结论。</p>
        <button type="button" onClick={props.goDraw} className="grad-btn mt-6 rounded-full px-8 py-3.5 text-[16px] font-bold text-white">
          开始抽牌
        </button>
        <button type="button" onClick={props.goHistory} className="mt-3 text-[13px] font-medium text-[#b0528f]">查看历史记录 ›</button>
      </div>
    );
  }

  const allFollowups = [...reading.followups, ...localFollowups.filter((f) => !reading.followups.some((r) => r.id === f.id))];

  /* 生成分享长图：问题 + 答案 + 逐张解释，落款青棠 · 仅供娱乐 */
  const makeShareImage = async () => {
    setGenerating(true);
    setShareError("");
    try {
      const blob = await generateReadingImage(reading, allFollowups);
      const d = new Date();
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
      setShareImg({ url: URL.createObjectURL(blob), blob, filename: `塔罗解读-青棠-${stamp}.png` });
    } catch (e) {
      setShareError(e instanceof Error ? e.message : "图片生成失败，请重试");
    } finally {
      setGenerating(false);
    }
  };
  const closeShareImage = () => {
    if (shareImg) URL.revokeObjectURL(shareImg.url);
    setShareImg(null);
  };
  const saveShareImage = () => {
    if (!shareImg) return;
    const a = document.createElement("a");
    a.href = shareImg.url;
    a.download = shareImg.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  const shareShareImage = async () => {
    if (!shareImg) return;
    const file = new File([shareImg.blob], shareImg.filename, { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "塔罗解读 · 青棠" });
      } catch {
        // 用户取消分享时不报错
      }
    } else {
      saveShareImage();
    }
  };
  const spreadName = reading.spreadName || SPREADS[reading.spread as SpreadKey]?.name || reading.spread;
  const conclusion = reading.interpretation.conclusion ?? reading.interpretation.overview ?? "";
  const background = reading.interpretation.background;
  const bgSources = reading.sources.filter((s) => s.kind === "背景");
  const cardSources = reading.sources.filter((s) => s.kind !== "背景");
  const sourceDomains = [...new Set(reading.sources.map((s) => s.domain || domainOf(s.url)).filter(Boolean))];
  const groupSources = (items: Reading["sources"], keyOf: (s: Reading["sources"][number]) => string) =>
    [...items.reduce((map, s) => {
      const key = keyOf(s);
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
      return map;
    }, new Map<string, Reading["sources"]>())];
  const sourcesByCard = groupSources(cardSources, (s) => s.cardName);
  const bgSourcesBySubject = groupSources(bgSources, (s) => s.subject || s.cardName);
  const credibilityStyle: Record<string, string> = {
    "已证实": "bg-[#e6f7ee] text-[#2e8b57]",
    "公开说法": "bg-[#e8f0fe] text-[#3b6fd4]",
    "粉丝传闻": "bg-[#fff3d6] text-[#b8860b]",
    "待核实": "bg-[#f1eaff] text-[#7c4dff]",
  };
  const sourceGroups = (groups: Array<[string, Reading["sources"]]>, openFirst: boolean) => (
    <div className="mt-2 space-y-2">
      {groups.map(([name, items], gi) => (
        <details key={name} open={openFirst && gi === 0}
          className="rounded-2xl bg-white/60 px-3.5 py-2.5">
          <summary className="cursor-pointer text-[13px] font-bold text-[#6d4a86]">
            {name}（{items.length} 条来源）
          </summary>
          <ul className="mt-2 space-y-1.5">
            {items.map((s, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                {s.channel && (
                  <span className="shrink-0 rounded-full bg-[#f1eaff] px-2 py-px text-[10.5px] font-semibold text-[#7c4dff]">
                    {s.channel}
                  </span>
                )}
                <a href={s.url} target="_blank" rel="noreferrer"
                  className="min-w-0 text-[12.5px] leading-relaxed text-[#7c4dff] underline decoration-[#d6c8ff] underline-offset-2">
                  {s.title}
                </a>
                {(s.domain || domainOf(s.url)) && (
                  <span className="text-[11px] text-[#b79cc9]">{s.domain || domainOf(s.url)}</span>
                )}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );

  const bgTimeline = background?.timeline ?? [];
  const timelineItem = (t: (typeof bgTimeline)[number], i: number, total: number) => (
    <li key={i} className="relative flex gap-3 pb-3 last:pb-0">
      <div className="flex flex-col items-center" aria-hidden>
        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#d9a8c9] ring-4 ring-[#fdf0f7]" />
        {i < total - 1 && <span className="w-px flex-1 bg-[#f0c9e0]" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12.5px] font-extrabold text-[#6d4a86]">{t.period}</span>
          <span className={`rounded-full px-2 py-px text-[10.5px] font-bold ${credibilityStyle[t.credibility] ?? credibilityStyle["待核实"]}`}>
            {t.credibility}
          </span>
        </div>
        <p className="mt-0.5 text-[13px] leading-relaxed text-[#6d557f]">{t.event}</p>
        {t.basis && <p className="mt-0.5 text-[10.5px] text-[#b79cc9]">依据：{t.basis}</p>}
      </div>
    </li>
  );

  return (
    <div className="rise-in px-5">
      <div className="pt-4">
        <div className="flex items-center gap-2 text-[12px] font-semibold text-[#d14d8a]">
          <span className="rounded-full bg-[#fdf0f7] px-2.5 py-1">{reading.direction}</span>
          <span className="rounded-full bg-[#f1eaff] px-2.5 py-1 text-[#7c4dff]">{spreadName}</span>
          <span className="rounded-full bg-[#fff3d6] px-2.5 py-1 text-[#b8860b]">{reading.style}</span>
          <span className="text-[#b79cc9]">{fmtTime(reading.createdAt)}</span>
        </div>
        <h1 className="mt-2.5 text-[22px] font-extrabold leading-snug text-[#5b2a72]">「{reading.question}」</h1>
      </div>

      {(reading.shuffleSeed || reading.source === "实体录入") && (
        <p className="mt-2 text-[12px] text-[#b79cc9]">
          {reading.source === "实体录入" ? "实体牌录入" : `真洗牌种子 ${reading.shuffleSeed}（可复现同一副牌序）`} · 点任意牌看元素/占星/数字学详情
        </p>
      )}
      {reading.spread === "threeGuide" && reading.cards.length === 4 ? (
        <div className="mt-4">
          <div className="flex justify-center gap-3">
            {reading.cards.slice(0, 3).map((c, i) => (
              <div key={i} className="text-center">
                <CardFace card={cardById(c.cardId)} reversed={c.reversed} w={104} />
                <div className="mt-1.5 text-[12px] font-semibold text-[#b0528f]">{c.position}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 text-center">
            <div className="mx-auto w-fit rounded-[18px] ring-[3px] ring-[#e9c46a] ring-offset-2 ring-offset-[#fdeef6]">
              <CardFace card={cardById(reading.cards[3]?.cardId ?? "star")} reversed={reading.cards[3]?.reversed} w={104} />
            </div>
            <div className="mt-1.5 text-[12.5px] font-extrabold text-[#b8860b]">✦ 方向牌 · 最后指引</div>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {reading.cards.map((c, i) => (
            <div key={i} className="text-center">
              <CardFace card={cardById(c.cardId)} reversed={c.reversed} w={reading.cards.length > 6 ? 76 : reading.cards.length > 3 ? 96 : 118} />
              <div className="mt-1.5 text-[12px] font-semibold text-[#b0528f]">{c.position}</div>
            </div>
          ))}
        </div>
      )}

      <section className="soft-card mt-5 rounded-[26px] p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full text-white"
            style={{ background: "linear-gradient(145deg,#c4b5fd,#f78fb8)" }}>{I.sparkle("h-5 w-5")}</span>
          <span className="shrink-0 whitespace-nowrap text-[17px] font-bold text-[#5b2a72]">AI 解读</span>
          <span className="rounded-md bg-[#f3e8ff] px-1.5 py-0.5 text-[10px] font-bold text-[#8b5cf6]">AI</span>
          {reading.sources.length > 0 && (
            <span className="ml-auto rounded-full bg-[#fdf0f7] px-2.5 py-1 text-[11px] font-semibold text-[#d14d8a]">
              牌面为主 · 多渠道查证 · {sourceDomains.length} 个站点
            </span>
          )}
        </div>

        {/* 1) 结论先行 */}
        <div className="mt-3 rounded-2xl rounded-tl-md bg-[linear-gradient(120deg,#fdf0f7,#f1eaff)] px-4 py-3.5">
          <div className="flex items-center gap-1.5 text-[13px] font-extrabold tracking-wider text-[#d14d8a]">
            {I.sparkle("h-3.5 w-3.5")} 结论 · 由牌面推出
          </div>
          <p className="mt-1.5 whitespace-pre-line text-[15px] font-medium leading-relaxed text-[#4a2b5c]">{conclusion}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {reading.interpretation.tags.map((t) => (
              <span key={t} className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-medium text-[#b0528f]"># {t}</span>
            ))}
          </div>
        </div>

        {/* 2) 结论之后：每张牌的含义 */}
        <h2 className="mt-5 flex items-center gap-1.5 text-[15px] font-extrabold text-[#5b2a72]">
          <span className="text-[#e9c46a]">✦</span> 每张牌的含义
        </h2>
        <div className="mt-2.5 space-y-3">
          {reading.interpretation.perCard.map((pc, i) => {
            const drawn = reading.cards[i];
            return (
              <div key={i} className="rounded-2xl bg-white/70 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-bold text-[#d14d8a]">{pc.position} · {pc.cardName}</span>
                  {drawn && (
                    <span className={`rounded-full px-2 py-px text-[11px] font-semibold ${
                      drawn.reversed ? "bg-[#8b5cf6]/15 text-[#7c4dff]" : "bg-[#e5639e]/15 text-[#d14d8a]"
                    }`}>
                      {drawn.reversed ? "逆位" : "正位"}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[14px] leading-relaxed text-[#5b4370]">{pc.text}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-4 rounded-2xl border border-[#f6d9a8]/70 bg-[#fffaf0]/80 px-4 py-3.5">
          <div className="text-[13px] font-bold text-[#b8860b]">✦ 给你的小建议</div>
          <p className="mt-1 whitespace-pre-line text-[14px] leading-relaxed text-[#6d5636]">{reading.interpretation.advice}</p>
        </div>

        {/* 背景核实（次要参照）：牌面分析之后才看，精简展示，深查来源在下方折叠 */}
        {background?.needed && (
          <section className="mt-5 rounded-2xl bg-white/50 px-4 py-3.5" aria-label="背景核实">
            <h2 className="flex items-center gap-1.5 text-[13.5px] font-extrabold text-[#8a6a9e]">
              <span className="text-[#e9c46a]">✦</span> 背景核实（次要参照）· {background.subjects.join("与")}
            </h2>
            <p className="mt-1 text-[12px] leading-relaxed text-[#9a7fae]">
              解读以牌面为主；下面是百科、新闻、公众号、短视频、微博等渠道深查后的简短核实，
              区分已证实、公开说法与粉丝传闻，与牌面不一致时以牌面为准。
            </p>
            {background.overview && (
              <p className="mt-2.5 rounded-2xl bg-white/60 px-3.5 py-2.5 text-[13px] leading-relaxed text-[#6d557f]">
                {background.overview}
              </p>
            )}
            {bgTimeline.length > 0 && (
              <ol className="mt-3 space-y-0">
                {bgTimeline.slice(0, 4).map((t, i) => timelineItem(t, i, Math.min(4, bgTimeline.length)))}
              </ol>
            )}
            {bgTimeline.length > 4 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-[12px] font-bold text-[#b0528f]">
                  展开其余 {bgTimeline.length - 4} 个背景节点
                </summary>
                <ol className="mt-3 space-y-0">
                  {bgTimeline.slice(4).map((t, i) => timelineItem(t, i, bgTimeline.length - 4))}
                </ol>
              </details>
            )}
            {background.gaps.length > 0 && (
              <div className="mt-3 rounded-2xl border border-dashed border-[#e9c8e2] bg-[#fdf4fb]/80 px-3.5 py-2.5">
                <div className="text-[12px] font-bold text-[#b0528f]">没查到 / 与牌面不一致的部分</div>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[12px] leading-relaxed text-[#8a6a9e]">
                  {background.gaps.slice(0, 5).map((g, i) => <li key={i}>{g}</li>)}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* 参考来源：牌义在前、背景在后，默认折叠精简展示 */}
        {reading.sources.length > 0 ? (
          <div className="mt-4">
            <div className="text-[12.5px] font-semibold leading-relaxed text-[#9a7fae]">
              参考来源：牌义 {cardSources.length} 条
              {bgSources.length > 0 && <> · 背景 {bgSources.length} 条</>}，
              共 {sourceDomains.length} 个站点，解读时已交叉核对（背景只作核实参照）。
            </div>
            {cardSources.length > 0 && (
              <>
                <div className="mt-3 text-[13px] font-extrabold text-[#5b2a72]">牌义来源</div>
                {sourceGroups(sourcesByCard, false)}
              </>
            )}
            {bgSources.length > 0 && (
              <>
                <div className="mt-3 text-[13px] font-extrabold text-[#8a6a9e]">背景来源（次要核实）</div>
                {sourceGroups(bgSourcesBySubject, false)}
              </>
            )}
          </div>
        ) : (
          <p className="mt-4 text-[12px] leading-relaxed text-[#b79cc9]">
            本次多渠道联网查询未返回可用来源，解读已改用内置 78 张牌义库完成。
          </p>
        )}
        <p className="mt-4 text-[11.5px] leading-relaxed text-[#b79cc9]">
          解读为自我反思与娱乐参考，不替代医疗、法律、财务等专业意见。
        </p>
      </section>

      {/* 生成分享长图 */}
      <section className="mt-5" aria-label="生成分享长图">
        <button type="button" disabled={generating} onClick={makeShareImage}
          className="grad-btn w-full rounded-full py-4 text-[16px] font-bold text-white disabled:opacity-70">
          {generating ? "✦ 正在生成长图…" : "✦ 生成问题答案长图 ✦"}
        </button>
        <p className="mt-2 text-center text-[12px] leading-relaxed text-[#9a7fae]">
          把问题、牌面、结论和下面的逐张解释排成一张高清长图，落款「青棠 · 仅供娱乐」，可保存或分享。
        </p>
        {shareError && (
          <p role="alert" className="mt-2 rounded-2xl bg-[#ffe4ef] px-4 py-3 text-[13px] font-medium text-[#c2437f]">{shareError}</p>
        )}
      </section>

      {/* 追问 */}
      <section className="mt-5">
        <h2 className="text-[16px] font-bold text-[#5b2a72]">追问星语 AI</h2>
        <div className="mt-3 space-y-3">
          {allFollowups.map((f) => (
            <div key={f.id} className="space-y-2">
              <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-[14px] text-white grad-btn">{f.question}</div>
              <div className="w-fit max-w-[92%] rounded-2xl rounded-tl-md bg-[linear-gradient(120deg,#fdf0f7,#f1eaff)] px-4 py-3 text-[14px] leading-relaxed text-[#5b4370]">
                <p className="whitespace-pre-line">{f.answer}</p>
                {f.sources.length > 0 && (
                  <details className="mt-2.5 border-t border-white/70 pt-2">
                    <summary className="cursor-pointer text-[12px] font-bold text-[#b0528f]">
                      本次追问背景核实来源（{f.sources.length} 条）
                    </summary>
                    <ul className="mt-1.5 space-y-1">
                      {f.sources.map((s, i) => (
                        <li key={i} className="flex flex-wrap items-baseline gap-x-2">
                          {s.channel && (
                            <span className="shrink-0 rounded-full bg-white/80 px-2 py-px text-[10.5px] font-semibold text-[#7c4dff]">{s.channel}</span>
                          )}
                          <a href={s.url} target="_blank" rel="noreferrer"
                            className="min-w-0 text-[12px] leading-relaxed text-[#7c4dff] underline decoration-[#d6c8ff] underline-offset-2">
                            {s.title}
                          </a>
                          {(s.domain || domainOf(s.url)) && (
                            <span className="text-[11px] text-[#b79cc9]">{s.domain || domainOf(s.url)}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </div>
          ))}
          {follow.isPending && <InterpretProgress compact />}
        </div>
        {error && <p role="alert" className="mt-3 rounded-2xl bg-[#ffe4ef] px-4 py-3 text-[13px] font-medium text-[#c2437f]">{error}</p>}
        <form className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!followQ.trim()) { setError("先写下你想追问的"); return; }
            setError("");
            follow.mutate();
          }}>
          <label htmlFor="followup-input" className="sr-only">追问内容</label>
          <input id="followup-input" {...FIELDS.followUp.question} value={followQ}
            onChange={(e) => { setFollowQ(e.target.value); followRequestIdRef.current = ""; }}
            placeholder="例如：那我接下来该怎么做？"
            className="min-w-0 flex-1 rounded-full border border-[#f0dcf2] bg-white/90 px-4 py-3 text-[14px] text-[#4a2b5c] outline-none placeholder:text-[#c4a8d4] focus:border-[#f78fb8]" />
          <button type="submit" disabled={follow.isPending}
            className="grad-btn shrink-0 rounded-full px-5 text-[14px] font-bold text-white disabled:opacity-70">
            追问
          </button>
        </form>
        <button type="button" onClick={props.goDraw}
          className="soft-card mx-auto mt-5 block rounded-full px-6 py-3 text-[14px] font-semibold text-[#b0528f]">
          ✦ 再抽一次
        </button>
      </section>

      {/* 长图预览：保存 / 分享 / 长按存相册（Portal 到 body，避免入场动画 transform 困住 fixed 定位） */}
      {shareImg && createPortal(
        <div className="fixed inset-0 z-50 flex flex-col bg-[#4a2b5c]/60 backdrop-blur-[2px]"
          role="dialog" aria-label="塔罗解读长图预览">
          <div className="flex items-center justify-between px-5 pb-2 pt-4">
            <span className="text-[15px] font-bold text-white">问题答案长图 · 青棠</span>
            <button type="button" aria-label="关闭长图预览" onClick={closeShareImage}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#8a6a9e]">✕</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5">
            <img src={shareImg.url} alt={`塔罗解读长图：${reading.question}，落款青棠，仅供娱乐`}
              className="mx-auto w-full max-w-[520px] rounded-[18px] shadow-2xl" />
            <p className="py-3 text-center text-[12px] text-white/85">长按图片也可保存到相册</p>
          </div>
          <div className="flex gap-3 px-5 pb-safe pt-2">
            <button type="button" onClick={saveShareImage}
              className="grad-btn flex-1 rounded-full py-3.5 text-[15px] font-bold text-white">
              保存图片
            </button>
            <button type="button" onClick={shareShareImage}
              className="flex-1 rounded-full bg-white/95 py-3.5 text-[15px] font-bold text-[#b0528f]">
              分享图片
            </button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

/* ---------- 78 张牌义库 ---------- */
function Library() {
  const [filter, setFilter] = useState<"all" | TarotCard["arcana"]>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<TarotCard | null>(null);
  const list = useMemo(
    () =>
      ALL_CARDS.filter(
        (c) =>
          (filter === "all" || c.arcana === filter) &&
          (!query.trim() || c.name.includes(query.trim()) || c.en.toLowerCase().includes(query.trim().toLowerCase())),
      ),
    [filter, query],
  );
  const filters: Array<{ k: "all" | TarotCard["arcana"]; label: string }> = [
    { k: "all", label: "全部78" }, { k: "major", label: "大阿卡纳" }, { k: "wands", label: "权杖" },
    { k: "cups", label: "圣杯" }, { k: "swords", label: "宝剑" }, { k: "pentacles", label: "星币" },
  ];

  if (selected) {
    return (
      <div className="rise-in px-5">
        <button type="button" onClick={() => setSelected(null)} className="pt-4 text-[14px] font-semibold text-[#b0528f]">
          ‹ 返回牌义库
        </button>
        <div className="mt-4 flex flex-col items-center">
          <CardFace card={selected} w={180} />
          <h1 className="mt-4 text-[24px] font-extrabold text-[#5b2a72]">{selected.name}</h1>
          <p className="text-[12px] uppercase tracking-[0.25em] text-[#b07cc6]">{selected.en}</p>
          <div className="mt-2.5 flex gap-2">
            {selected.keywords.map((k) => (
              <span key={k} className="rounded-full bg-[#fdf0f7] px-3 py-1 text-[12px] font-medium text-[#b0528f]"># {k}</span>
            ))}
          </div>
        </div>
        <section className="soft-card mt-5 space-y-3 rounded-[26px] p-4">
          <dl className="space-y-2">
            {([["所属", cardDetail(selected).suitLabel + (cardDetail(selected).isCourt ? " · 宫廷牌" : "")],
               ["元素", `${cardDetail(selected).element}元素`],
               ["占星对应", cardDetail(selected).astro],
               ["数字学", cardDetail(selected).numerology],
               ["象征故事", cardDetail(selected).symbolism]] as Array<[string, string]>).map(([k, v]) => (
              <div key={k} className="flex gap-3 text-[13.5px] leading-relaxed">
                <dt className="w-[72px] shrink-0 font-bold text-[#d14d8a]">{k}</dt>
                <dd className="text-[#5b4370]">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="rounded-2xl bg-[#fdf0f7]/80 px-4 py-3.5">
            <div className="text-[13px] font-bold text-[#d14d8a]">正位</div>
            <p className="mt-1 text-[14px] leading-relaxed text-[#5b4370]">{selected.upright}</p>
          </div>
          <div className="rounded-2xl bg-[#f1eaff]/80 px-4 py-3.5">
            <div className="text-[13px] font-bold text-[#7c4dff]">逆位</div>
            <p className="mt-1 text-[14px] leading-relaxed text-[#5b4370]">{selected.reversed}</p>
          </div>
          <p className="text-[11.5px] text-[#b79cc9]">抽卡解读时会从多个渠道联网查找该牌在你问题方向上的详细牌义并交叉核对。</p>
        </section>
      </div>
    );
  }

  return (
    <div className="rise-in px-5">
      <h1 className="pt-4 text-[26px] font-extrabold text-[#5b2a72]">牌义库 <span className="grad-text text-[15px] font-semibold">✦ 78 张全收录</span></h1>
      <label htmlFor="library-search" className="sr-only">搜索牌名</label>
      <input id="library-search" value={query} onChange={(e) => setQuery(e.target.value)}
        placeholder="搜索牌名，如：星星 / 圣杯"
        className="mt-3 w-full rounded-full border border-[#f0dcf2] bg-white/90 px-4 py-3 text-[14px] text-[#4a2b5c] outline-none placeholder:text-[#c4a8d4] focus:border-[#f78fb8]" />
      <div className="mt-3 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button key={f.k} type="button" aria-pressed={filter === f.k} onClick={() => setFilter(f.k)}
            className={`rounded-full px-3.5 py-2 text-[13px] font-semibold transition ${
              filter === f.k ? "grad-btn text-white" : "soft-card text-[#8a6a9e]"
            }`}>{f.label}</button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="py-14 text-center text-[14px] text-[#9a7fae]">没有找到这张牌，换个名字试试。</p>
      ) : (
        <div className="mt-4 grid grid-cols-4 gap-3">
          {list.map((c) => (
            <div key={c.id} className="flex flex-col items-center">
              <CardFace card={c} w={72} />
            </div>
          ))}
        </div>
      )}
      <p className="mt-4 text-center text-[12px] text-[#b79cc9]">大阿卡纳 {MAJORS.length} 张 · 小阿卡纳 56 张 · 点任意牌看元素/占星/数字学/象征详情</p>
    </div>
  );
}

/* ---------- 日记复盘分析 ---------- */
function DiaryStats() {
  const stats = useQuery({ queryKey: ["diaryStats"], queryFn: () => api.diaryStats({}) });
  const d = stats.data;
  if (!d || d.totalReadings === 0) return null;
  const pct = (n: number) => (d.totalCards ? Math.round((n / d.totalCards) * 100) : 0);
  const bar = (label: string, count: number, max: number, color: string) => (
    <div key={label} className="flex items-center gap-2 text-[12.5px]">
      <span className="w-[52px] shrink-0 font-medium text-[#6d4a86]">{label}</span>
      <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#f6e3f2]">
        <span className="block h-full rounded-full" style={{ width: `${max ? Math.max(6, (count / max) * 100) : 0}%`, background: color }} />
      </span>
      <span className="w-[64px] shrink-0 text-right text-[#9a7fae]">{count} 张 · {pct(count)}%</span>
    </div>
  );
  const maxSuit = Math.max(1, ...d.suits.map((x) => x.count));
  const maxElem = Math.max(1, ...d.elements.map((x) => x.count));
  return (
    <section className="soft-card mt-5 rounded-[26px] p-4" aria-label="日记复盘分析">
      <h2 className="text-[16px] font-bold text-[#5b2a72]">✦ 日记复盘</h2>
      <p className="mt-1 text-[12.5px] leading-relaxed text-[#9a7fae]">
        共 {d.totalReadings} 次解读、{d.totalCards} 张牌。大阿卡纳 {d.major} 张（{pct(d.major)}%）· 小阿卡纳 {d.minor} 张（{pct(d.minor)}%）；
        逆位 {d.reversed} 张（逆位密度 {pct(d.reversed)}%）；宫廷牌 {d.court} 张（{pct(d.court)}%）。
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {([["大牌比例", `${pct(d.major)}%`], ["逆位密度", `${pct(d.reversed)}%`], ["宫廷牌", `${d.court} 张`]] as Array<[string, string]>).map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-[linear-gradient(150deg,#fdf0f7,#f1eaff)] px-2 py-3">
            <div className="text-[18px] font-extrabold text-[#d14d8a]">{v}</div>
            <div className="mt-0.5 text-[11px] font-medium text-[#9a7fae]">{k}</div>
          </div>
        ))}
      </div>
      {d.suits.length > 0 && (
        <div className="mt-4 space-y-1.5">
          <div className="text-[13px] font-bold text-[#5b2a72]">主导花色</div>
          {d.suits.map((x) => bar(x.label, x.count, maxSuit, "linear-gradient(90deg,#f78fb8,#e879c6)"))}
        </div>
      )}
      {d.elements.length > 0 && (
        <div className="mt-4 space-y-1.5">
          <div className="text-[13px] font-bold text-[#5b2a72]">主导元素</div>
          {d.elements.map((x) => bar(`${x.label}元素`, x.count, maxElem, "linear-gradient(90deg,#c4b5fd,#8b5cf6)"))}
        </div>
      )}
      {d.topCards.length > 0 && (
        <p className="mt-4 text-[12.5px] leading-relaxed text-[#8a6a9e]">
          最常出现的牌：{d.topCards.map((t) => `${t.name}×${t.count}`).join(" · ")}
          {d.directions.length > 0 && <>；方向分布：{d.directions.map((x) => `${x.label} ${x.count} 次`).join(" · ")}</>}
        </p>
      )}
    </section>
  );
}

/* ---------- 实体牌录入 ---------- */
function PhysicalEntry(props: { onDone: (r: Reading) => void }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [direction, setDirection] = useState<Direction>("综合");
  const [style, setStyle] = useState<ReadingStyle>("全盘合成");
  const [spread, setSpread] = useState<SpreadKey>("threeGuide");
  const [picks, setPicks] = useState<Array<{ cardId: string; reversed: boolean }>>([]);
  const [error, setError] = useState("");
  const positions = SPREADS[spread].positions;
  const requestIdRef = useRef("");
  const interpret = useMutation({
    mutationFn: () => {
      if (!requestIdRef.current) requestIdRef.current = newRequestId();
      return api.interpret({
        question: question.trim(), direction, spread, spreadName: SPREADS[spread].name,
        style, shuffleSeed: "", source: "实体录入", clientRequestId: requestIdRef.current,
        cards: positions.map((pos, i) => ({ cardId: picks[i]?.cardId ?? "", reversed: picks[i]?.reversed ?? false, position: pos })),
      });
    },
    onSuccess: (res) => { requestIdRef.current = ""; props.onDone(res.reading); },
    onError: (e) => setError(e instanceof Error ? e.message : "解读失败，请重试"),
  });
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="soft-card mt-4 w-full rounded-full py-3 text-[14px] font-semibold text-[#b0528f]">
        🃏 录入实体牌 · 用线下抽到的牌解读
      </button>
    );
  }
  const setPick = (i: number, patch: Partial<{ cardId: string; reversed: boolean }>) =>
    setPicks((prev) => positions.map((_, j) => (j === i ? { cardId: prev[j]?.cardId ?? "", reversed: prev[j]?.reversed ?? false, ...patch } : prev[j] ?? { cardId: "", reversed: false })));
  return (
    <section className="soft-card mt-4 space-y-3 rounded-[26px] p-4" aria-label="录入实体牌">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-bold text-[#5b2a72]">录入实体牌</h2>
        <button type="button" onClick={() => setOpen(false)} className="text-[13px] font-medium text-[#9a7fae]">收起</button>
      </div>
      <label htmlFor="physical-question" className="sr-only">实体牌的问题</label>
      <input id="physical-question" value={question} onChange={(e) => setQuestion(e.target.value)} {...FIELDS.interpret.question}
        placeholder="你线下问的问题"
        className="w-full rounded-2xl border border-[#f0dcf2] bg-white/90 px-4 py-2.5 text-[14px] text-[#4a2b5c] outline-none placeholder:text-[#c4a8d4] focus:border-[#f78fb8]" />
      <div className="flex gap-2">
        <label className="flex-1 text-[12px] font-medium text-[#9a7fae]">方向
          <select aria-label="实体牌解读方向" value={direction} onChange={(e) => setDirection(e.target.value as Direction)}
            className="mt-1 w-full rounded-2xl border border-[#f0dcf2] bg-white/90 px-3 py-2.5 text-[14px] text-[#4a2b5c]">
            {(["感情", "事业", "财运", "综合"] as Direction[]).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label className="flex-1 text-[12px] font-medium text-[#9a7fae]">牌阵
          <select aria-label="实体牌牌阵" value={spread}
            onChange={(e) => { setSpread(e.target.value as SpreadKey); setPicks([]); }}
            className="mt-1 w-full rounded-2xl border border-[#f0dcf2] bg-white/90 px-3 py-2.5 text-[14px] text-[#4a2b5c]">
            {(Object.keys(SPREADS) as SpreadKey[]).map((k) => <option key={k} value={k}>{SPREADS[k].name}</option>)}
          </select>
        </label>
        <label className="flex-1 text-[12px] font-medium text-[#9a7fae]">风格
          <select aria-label="实体牌解读风格" value={style} onChange={(e) => setStyle(e.target.value as ReadingStyle)}
            className="mt-1 w-full rounded-2xl border border-[#f0dcf2] bg-white/90 px-3 py-2.5 text-[14px] text-[#4a2b5c]">
            {STYLES.map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
        </label>
      </div>
      <div className="space-y-2">
        {positions.map((pos, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="w-[76px] shrink-0 truncate text-[12.5px] font-semibold text-[#d14d8a]">{pos}</span>
            <label className="sr-only" htmlFor={`physical-card-${i}`}>{pos}的牌</label>
            <select id={`physical-card-${i}`} value={picks[i]?.cardId ?? ""}
              onChange={(e) => setPick(i, { cardId: e.target.value })}
              className="min-w-0 flex-1 rounded-2xl border border-[#f0dcf2] bg-white/90 px-3 py-2.5 text-[14px] text-[#4a2b5c]">
              <option value="">选择抽到的牌</option>
              {ALL_CARDS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button type="button" aria-pressed={Boolean(picks[i]?.reversed)}
              aria-label={`${pos}正逆位`}
              onClick={() => setPick(i, { reversed: !picks[i]?.reversed })}
              className={`shrink-0 rounded-full px-3.5 py-2.5 text-[12.5px] font-bold ${
                picks[i]?.reversed ? "bg-[#8b5cf6]/15 text-[#7c4dff]" : "bg-[#e5639e]/15 text-[#d14d8a]"}`}>
              {picks[i]?.reversed ? "逆位" : "正位"}
            </button>
          </div>
        ))}
      </div>
      {error && <p role="alert" className="rounded-2xl bg-[#ffe4ef] px-4 py-3 text-[13px] font-medium text-[#c2437f]">{error}</p>}
      <button type="button" disabled={interpret.isPending}
        onClick={() => {
          if (!question.trim()) { setError("先写下你线下问的问题"); return; }
          const ids = positions.map((_, i) => picks[i]?.cardId ?? "");
          if (ids.some((id) => !id)) { setError("每个牌位都要选一张实体牌"); return; }
          if (new Set(ids).size !== ids.length) { setError("同一张牌不能重复，检查一下录入"); return; }
          setError(""); interpret.mutate();
        }}
        className="grad-btn w-full rounded-full py-3.5 text-[15px] font-bold text-white disabled:opacity-70">
        {interpret.isPending ? "✦ 正在读牌解读…" : "✦ 解读这副实体牌"}
      </button>
      {interpret.isPending && <InterpretProgress />}
    </section>
  );
}

/* ---------- 我的 / 历史记录 ---------- */
function Mine(props: { openReading: (r: Reading) => void; goDraw: () => void }) {
  const queryClient = useQueryClient();
  const history = useQuery({ queryKey: ["history"], queryFn: () => api.listHistory({ limit: 50 }) });
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const del = useMutation({
    mutationFn: (id: number) => api.deleteReading({ id }),
    onSuccess: () => { setConfirmId(null); queryClient.invalidateQueries({ queryKey: ["history"] }); },
    onError: () => {},
  });
  const rows = history.data?.readings ?? [];

  return (
    <div className="rise-in px-5">
      <div className="flex items-center gap-3 pt-4">
        <div aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white text-2xl shadow-md shadow-pink-200"
          style={{ background: "linear-gradient(145deg,#e9d5ff,#fbcfe8)" }}>🌙</div>
        <div>
          <h1 className="text-[22px] font-extrabold text-[#5b2a72]">我的塔罗日记</h1>
          <p className="text-[13px] text-[#9a7fae]">已记录 {rows.length} 次解读 ✦</p>
        </div>
      </div>

      <DiaryStats />
      <PhysicalEntry onDone={props.openReading} />

      {history.isPending ? (
        <p className="py-14 text-center text-[14px] text-[#9a7fae]" role="status">正在翻开你的日记…</p>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center py-14 text-center">
          <div className="floaty"><CardBack w={110} /></div>
          <p className="mt-5 text-[15px] font-semibold text-[#5b2a72]">还没有解读记录</p>
          <p className="mt-1 text-[13px] text-[#9a7fae]">抽第一张牌，把它记在这里。</p>
          <button type="button" onClick={props.goDraw} className="grad-btn mt-5 rounded-full px-7 py-3 text-[15px] font-bold text-white">
            开始抽牌
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {rows.map((r) => (
            <article key={r.id} className="soft-card rounded-[24px] p-4">
              <button type="button" onClick={() => props.openReading(r)} className="block w-full text-left"
                aria-label={`查看解读：${r.question}`}>
                <div className="flex items-center gap-2 text-[11.5px] font-semibold">
                  <span className="rounded-full bg-[#fdf0f7] px-2 py-0.5 text-[#d14d8a]">{r.direction}</span>
                  <span className="rounded-full bg-[#f1eaff] px-2 py-0.5 text-[#7c4dff]">
                    {r.spreadName || SPREADS[r.spread as SpreadKey]?.name || r.spread}
                  </span>
                  <span className="rounded-full bg-[#fff3d6] px-2 py-0.5 text-[#b8860b]">{r.style}</span>
                  {r.source === "实体录入" && <span className="rounded-full bg-[#e6f7ee] px-2 py-0.5 text-[#2e8b57]">实体牌</span>}
                  <span className="text-[#b79cc9]">{fmtTime(r.createdAt)}</span>
                  {r.followups.length > 0 && <span className="text-[#b79cc9]">· 追问 {r.followups.length}</span>}
                </div>
                <div className="mt-2 text-[15.5px] font-bold leading-snug text-[#5b2a72]">「{r.question}」</div>
                <div className="mt-2.5 flex items-center gap-2 overflow-hidden">
                  {r.cards.slice(0, 5).map((c, i) => (
                    <span key={i} className="flex items-center gap-1 rounded-full bg-white/80 py-1 pl-1.5 pr-2.5 text-[11.5px] font-medium text-[#6d4a86]">
                      <span aria-hidden>{cardById(c.cardId).symbol}</span>
                      {cardById(c.cardId).name}{c.reversed ? "·逆" : ""}
                    </span>
                  ))}
                  {r.cards.length > 5 && <span className="text-[11.5px] text-[#b79cc9]">+{r.cards.length - 5}</span>}
                </div>
                <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-[#8a6a9e]">{r.interpretation.conclusion ?? r.interpretation.overview ?? ""}</p>
              </button>
              {confirmId === r.id ? (
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-[12.5px] font-medium text-[#c2437f]">删除这次解读？</span>
                  <button type="button" disabled={del.isPending} onClick={() => del.mutate(r.id)}
                    className="rounded-full bg-[#f0568f] px-4 py-1.5 text-[12.5px] font-bold text-white">确认删除</button>
                  <button type="button" onClick={() => setConfirmId(null)}
                    className="rounded-full bg-[#f6f0fb] px-4 py-1.5 text-[12.5px] font-medium text-[#8a6a9e]">取消</button>
                </div>
              ) : (
                <button type="button" aria-label={`删除解读：${r.question}`} onClick={() => setConfirmId(r.id)}
                  className="mt-2 text-[12px] font-medium text-[#c4a8d4]">删除</button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- 主框架 + 底栏（还原设计图：中间凸起解读） ---------- */
export function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [direction, setDirection] = useState<Direction>("综合");
  const [current, setCurrent] = useState<Reading | null>(null);
  const [detail, setDetail] = useState<{ card: TarotCard; reversed?: boolean } | null>(null);

  const navBtn = (key: Tab, label: string, icon: (c: string) => ReactNode) => {
    const active = tab === key;
    return (
      <button key={key} type="button" aria-label={label} aria-current={active ? "page" : undefined}
        onClick={() => setTab(key)}
        className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium transition ${
          active ? "text-[#f0568f]" : "text-[#9a7fae]"
        }`}>
        {icon("h-6 w-6")}
        <span className="leading-none">{label}</span>
      </button>
    );
  };

  return (
    <DetailCtx.Provider value={(card, reversed) => setDetail({ card, reversed })}>
    <div className="min-h-screen">
      <SafeAreaTopScrim backgroundColor="#fdf4fb" />
      <Sparkles />
      <main className="relative z-10 mx-auto w-full max-w-[520px] pb-32">
        {tab === "home" && (
          <Home direction={direction} setDirection={setDirection}
            goHistory={() => setTab("mine")}
            onDone={(r) => { setCurrent(r); setTab("reading"); }} />
        )}
        {tab === "draw" && (
          <Draw direction={direction} setDirection={setDirection}
            onDone={(r) => { setCurrent(r); setTab("reading"); }} />
        )}
        {tab === "reading" && (
          <ReadingView key={current?.id ?? "none"} reading={current}
            goDraw={() => setTab("draw")} goHistory={() => setTab("mine")} />
        )}
        {tab === "library" && <Library />}
        {tab === "mine" && (
          <Mine goDraw={() => setTab("draw")}
            openReading={(r) => { setCurrent(r); setTab("reading"); }} />
        )}
      </main>

      {/* 底栏 */}
      <nav aria-label="主导航" className="fixed inset-x-0 bottom-0 z-20">
        <div className="mx-auto w-full max-w-[520px] px-3 pb-safe">
          <div className="relative mb-2 grid grid-cols-5 items-end rounded-[28px] border border-white/80 bg-white/90 px-2 pb-2 pt-2 shadow-[0_12px_36px_rgba(190,130,200,0.3)] backdrop-blur-xl">
            {navBtn("home", "首页", I.home)}
            {navBtn("draw", "抽牌", I.cards)}
            <div className="relative flex flex-col items-center">
              <button type="button" aria-label="解读" aria-current={tab === "reading" ? "page" : undefined}
                onClick={() => setTab("reading")}
                className="grad-btn -mt-9 flex h-[58px] w-[58px] items-center justify-center rounded-full border-4 border-white text-white shadow-xl shadow-pink-300/60 transition active:scale-95">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="6" y="3" width="12" height="18" rx="2" />
                  <path d="M12 8l1.2 2.6 2.8.4-2 2 .5 2.8L12 14.4l-2.5 1.4L10 13l-2-2 2.8-.4z" fill="currentColor" stroke="none" />
                </svg>
              </button>
              <span className={`mt-1 text-[11px] font-medium leading-none ${tab === "reading" ? "text-[#f0568f]" : "text-[#9a7fae]"}`}>解读</span>
              <span aria-hidden className="absolute -left-1 top-1 text-[10px] text-[#e9c46a]">✦</span>
              <span aria-hidden className="absolute -right-1 top-3 text-[10px] text-[#f78fb8]">✦</span>
            </div>
            {navBtn("library", "牌义", I.book)}
            {navBtn("mine", "我的", I.user)}
          </div>
        </div>
      </nav>
      {detail && <CardDetailSheet card={detail.card} reversed={detail.reversed} close={() => setDetail(null)} />}
    </div>
    </DetailCtx.Provider>
  );
}

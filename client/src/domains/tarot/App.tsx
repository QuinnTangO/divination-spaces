import { useLayoutEffect, createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../../../server/src/actions";
import {
ALL_CARDS, MAJORS, SPREADS, STYLES, STYLE_DESC, cardById, cardDetail,
type SpreadKey, type ReadingStyle, type TarotCard,
} from "../../../../server/src/domains/tarot/cards";
import { cardsAt, gsrShuffle, type Drawn } from "../../../../shared/tarot";

const FIELDS = actionFields<typeof Actions>();

type Tab = "home" | "draw" | "reading" | "library" | "mine";
type Direction = "感情" | "事业" | "财运" | "综合";
type Reading = ApiResponse<typeof api, "listHistory">["readings"][number];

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
  major: "linear-gradient(165deg,#fffaf0,#f2e3c8 55%,#e8d2ae)",
  wands: "linear-gradient(165deg,#fdf3e6,#ecc9a2 55%,#d9a87c)",
  cups: "linear-gradient(165deg,#f4f3ee,#d8e2e0 55%,#b9ccd0)",
  swords: "linear-gradient(165deg,#f7f5ee,#d9d8d2 55%,#b9bcc6)",
  pentacles: "linear-gradient(165deg,#fbf5e7,#e8d8a8 55%,#cdb474)",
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
type DrawStage = "setup" | "shuffle" | "gather" | "pick" | "deal" | "reveal";

const DRAW_STEPS = ["洗牌", "聚拢", "选牌", "发牌", "揭晓"] as const;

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
  const [showAdvanced, setShowAdvanced] = useState(false);
  const requestIdRef = useRef("");
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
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

  const clearTimers = () => {
    for (const timer of timersRef.current) clearTimeout(timer);
    timersRef.current = [];
  };
  const later = (fn: () => void, ms: number) => {
    const timer = setTimeout(fn, ms);
    timersRef.current.push(timer);
  };
  useEffect(() => () => clearTimers(), []);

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
    clearTimers();
    const useSeed = seedInput.trim() || newSeed();
    setSeed(useSeed);
    setDeck(gsrShuffle(useSeed));
    setPickedIdx([]);
    setStage("shuffle");
    later(() => setStage("gather"), 1600);
    later(() => setStage("pick"), 2450);
  };

  const pick = (idx: number) => {
    if (stage !== "pick" || pickedIdx.includes(idx) || pickedIdx.length >= need) return;
    const next = [...pickedIdx, idx];
    setPickedIdx(next);
    if (next.length === need) {
      later(() => setStage("deal"), 420);
      later(() => setStage("reveal"), 1350);
    }
  };

  const skip = () => {
    if (stage === "shuffle" || stage === "gather") {
      clearTimers();
      setStage("pick");
    } else if (stage === "deal") {
      clearTimers();
      setStage("reveal");
    }
  };

  const reset = () => {
    clearTimers();
    setStage("setup");
    setPickedIdx([]);
    setError("");
    requestIdRef.current = "";
  };

  // 数字抽牌必须带上原始 0–77 选牌位置，服务端据此按同一种子重放校验；
  // 缺牌/索引不一致时直接报错，绝不用示例牌兜底。
  const pickedCards: Drawn[] = cardsAt(deck, pickedIdx, positions);
  const stageIndex = ({ setup: 0, shuffle: 0, gather: 1, pick: 2, deal: 3, reveal: 4 } as const)[stage];
  const ritualTitle = stage === "shuffle" ? "正在洗牌" : stage === "gather" ? "牌背聚拢"
    : stage === "pick" ? `凭直觉选 ${need} 张牌` : stage === "deal" ? "依序发牌" : "翻开牌面";
  const ritualNote = stage === "shuffle" ? "静想你的问题，牌序正在落定。"
    : stage === "gather" ? "牌序已定，准备从 78 张中亲手选牌。"
    : stage === "pick" ? `点选顺序就是牌位顺序${pickedIdx.length < need ? `，下一张是「${positions[pickedIdx.length]}」` : ""}。`
    : stage === "deal" ? "牌已离手，落向属于它们的位置。"
    : "依照你选定的顺序，逐一揭晓。";

  return (
    <div className={props.embedded ? "oracle-draw" : "oracle-draw rise-in px-5"}>
      {!props.embedded && (
        <h1 className="pt-4 text-[26px] font-extrabold text-[#5b2a72]">抽牌 <span className="grad-text text-[15px] font-semibold">✦ 直接提问，然后抽卡</span></h1>
      )}

      {stage === "setup" && (
        <div className="mt-4 space-y-5">
          <section className="soft-card oracle-question-card rounded-[26px] p-4">
            <label htmlFor="tarot-question" className="text-[16px] font-bold text-[#5b2a72]">✦ 写下你的问题</label>
            <p className="mt-0.5 text-[12px] leading-relaxed text-[#9a7fae]">问题越具体，结论越贴合。解读以抽到的牌为主；问到具体人物/事件时，会多渠道深查背景作次要核实，不会拿背景压过牌面。</p>
            <textarea id="tarot-question" {...FIELDS.tarot_interpret.question} value={question} rows={3}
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
                  placeholder="牌阵名字，如：我的月运" {...FIELDS.tarot_createCustomSpread.name}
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
              placeholder="洗牌种子（可选）" {...FIELDS.tarot_interpret.shuffleSeed}
              className="mt-2 w-full rounded-2xl border border-[#f0dcf2] bg-white/90 px-4 py-2.5 text-[14px] text-[#4a2b5c] outline-none placeholder:text-[#c4a8d4] focus:border-[#f78fb8]" />
          </section>
          </>)}

          {error && <p role="alert" className="rounded-2xl bg-[#ffe4ef] px-4 py-3 text-[13px] font-medium text-[#c2437f]">{error}</p>}
          <button type="button" onClick={startShuffle}
            className="grad-btn oracle-cta w-full rounded-full py-4 text-[17px] font-bold text-white">
            ✦ 洗牌 · 开始抽卡 ✦
          </button>
          <p className="pb-2 text-center text-[12px] leading-relaxed text-[#9a7fae]">
            解读为自我反思与娱乐参考，不替代医疗、法律、财务等专业意见。
          </p>
        </div>
      )}

      {stage !== "setup" && (
        <section className="oracle-ritual mt-4" data-stage={stage} aria-label="塔罗抽牌过程">
          <div className="oracle-ritual-head">
            <p className="oracle-kicker">THE RITUAL · {String(stageIndex + 1).padStart(2, "0")} / 05</p>
            <h2>{ritualTitle}</h2>
            <p className="oracle-ritual-note" aria-live="polite">{ritualNote}</p>
            <ol className="oracle-steps" style={{ ["--progress" as string]: `${stageIndex * 25}%` }}>
              {DRAW_STEPS.map((label, index) => (
                <li key={label} aria-current={index === stageIndex ? "step" : undefined}>
                  <span>{label}</span>
                </li>
              ))}
            </ol>
          </div>

          {(stage === "shuffle" || stage === "gather") && (
            <div className="oracle-deck-stage" aria-hidden="true">
              <div className="oracle-orbit"><span/><span/><span/></div>
              {[0, 1, 2, 3, 4].map((index) => (
                <div key={index} className="oracle-shuffle-card" style={{ ["--i" as string]: index }}>
                  <CardBack w={74} small />
                </div>
              ))}
              <div className="oracle-glow" />
            </div>
          )}

          {stage === "pick" && (
            <div className="oracle-pick">
              <div className="oracle-slots" aria-label="牌位槽">
                {positions.map((position, index) => {
                  const chosen = pickedIdx[index];
                  const active = index === pickedIdx.length;
                  return (
                    <div key={`${position}-${index}`} className={`oracle-slot ${active ? "is-next" : ""}`}>
                      <div className="oracle-slot-card">
                        {chosen !== undefined ? <><CardBack w={38} small/><span className="oracle-slot-order">{index + 1}</span></> : <span>{index + 1}</span>}
                      </div>
                      <small>{position}</small>
                    </div>
                  );
                })}
              </div>
              <div className="oracle-fan-scroll" aria-label="78 张盖牌，左右滑动并按直觉点选">
                <div className="oracle-fan" style={{ width: 120 + deck.length * 14 }}>
                  {deck.map((_, index) => {
                    const selected = pickedIdx.includes(index);
                    const order = pickedIdx.indexOf(index);
                    const center = (deck.length - 1) / 2;
                    const angle = (index - center) * 0.92;
                    return (
                      <button key={index} type="button" disabled={selected}
                        aria-label={selected ? `已选第 ${order + 1} 张` : `选择第 ${index + 1} 张盖牌`}
                        onClick={() => pick(index)}
                        className={`oracle-fan-card ${selected ? "is-picked" : ""}`}
                        style={{ left: 20 + index * 14, zIndex: selected ? 90 : deck.length - index,
                          ["--angle" as string]: `${angle}deg` }}>
                        <CardBack w={62} small />
                        {selected && <span className="oracle-pick-badge">{order + 1}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="oracle-pick-footer">
                <span>已选 <b>{pickedIdx.length}</b> / {need}</span>
                <span>种子 {seed}</span>
                <button type="button" onClick={() => { setPickedIdx([]); setStage("setup"); }}>重新洗牌 / 改问题</button>
              </div>
            </div>
          )}

          {(stage === "deal" || stage === "reveal") && (
            <div className={`oracle-table oracle-table-${Math.min(need, 13)} ${spread === "threeGuide" && need === 4 ? "is-three-guide" : ""}`}>
              {pickedCards.map((card, index) => {
                const width = need > 8 ? 58 : need > 5 ? 70 : need === 4 ? 88 : 98;
                return (
                  <div key={`${card.cardId}-${index}`} className="oracle-dealt" style={{ ["--i" as string]: index }}>
                    <div className="oracle-flip" data-open={stage === "reveal" ? "true" : "false"}>
                      <div className="oracle-flip-back"><CardBack w={width} small/></div>
                      <div className="oracle-flip-face"><CardFace card={cardById(card.cardId)} reversed={card.reversed} w={width}/></div>
                    </div>
                    <p>{card.position}</p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="oracle-actions">
            {(stage === "shuffle" || stage === "gather") && <button type="button" className="oracle-skip" onClick={skip}>跳过洗牌，直接选牌</button>}
            {stage === "deal" && <button type="button" className="oracle-skip" onClick={skip}>直接揭晓</button>}
            {stage === "reveal" && (
              <>
                <button type="button" disabled={interpret.isPending}
                  onClick={() => { setError(""); interpret.mutate(pickedCards); }}
                  className="grad-btn oracle-cta w-full rounded-full py-4 text-[17px] font-bold text-white disabled:opacity-70">
                  {interpret.isPending ? "✦ 正在读牌解读…" : "✦ 读牌解读 · 给出结论 ✦"}
                </button>
                {interpret.isPending && <InterpretProgress />}
                <button type="button" className="oracle-skip" disabled={interpret.isPending} onClick={reset}>重新抽牌</button>
              </>
            )}
          </div>
          {error && <p role="alert" className="mt-4 rounded-2xl bg-[#ffe4ef] px-4 py-3 text-[13px] font-medium text-[#c2437f]">{error}</p>}
          {stage === "pick" && <p className="oracle-seed-note">牌序由种子 {seed} 决定 · 同一种子可复现同一副牌序</p>}
        </section>
      )}
    </div>
  );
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
      const { generateReadingImage } = await import("./share");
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
          <input id="followup-input" {...FIELDS.tarot_followUp.question} value={followQ}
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
        // 挂在塔罗面板内部：切到其他术数时随面板一起隐藏，不会盖住全局导航。
        document.querySelector(".panel-tarot") ?? document.body,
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
      <input id="physical-question" value={question} onChange={(e) => setQuestion(e.target.value)} {...FIELDS.tarot_interpret.question}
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
  const PAGE_SIZE = 20;
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(0); }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const history = useQuery({
    queryKey: ["history", page, query],
    queryFn: () => api.listHistory({ limit: PAGE_SIZE, offset: page * PAGE_SIZE, query }),
  });
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const del = useMutation({
    mutationFn: (id: number) => api.deleteReading({ id }),
    onSuccess: () => { setConfirmId(null); queryClient.invalidateQueries({ queryKey: ["history"] }); },
    onError: () => {},
  });
  const rows = history.data?.readings ?? [];
  const total = history.data?.total ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="rise-in px-5">
      <div className="flex items-center gap-3 pt-4">
        <div aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white text-2xl shadow-md shadow-pink-200"
          style={{ background: "linear-gradient(145deg,#e9d5ff,#fbcfe8)" }}>🌙</div>
        <div>
          <h1 className="text-[22px] font-extrabold text-[#5b2a72]">我的塔罗日记</h1>
          <p className="text-[13px] text-[#9a7fae]">已记录 {total} 次解读 ✦</p>
        </div>
      </div>

      <DiaryStats />
      <PhysicalEntry onDone={props.openReading} />

      <div className="oracle-history-tools">
        <label htmlFor="history-search" className="sr-only">搜索解读记录</label>
        <input id="history-search" value={search} onChange={(event) => setSearch(event.target.value)}
          placeholder="搜索问题、方向、牌阵或解读内容" className="field history-search" />
        {query && <button type="button" onClick={() => setSearch("")}>清除</button>}
      </div>
      {history.data && history.data.invalidIds.length > 0 && (
        <p role="status" className="history-invalid">有 {history.data.invalidIds.length} 条旧记录无法读取，已跳过但不影响其他记录。可尝试从备份恢复。</p>
      )}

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
          {total > PAGE_SIZE && (
            <nav className="history-pager" aria-label="历史记录翻页">
              <button type="button" disabled={page <= 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>‹ 上一页</button>
              <span>{page + 1} / {pages} · 共 {total} 条</span>
              <button type="button" disabled={page + 1 >= pages} onClick={() => setPage((value) => Math.min(pages - 1, value + 1))}>下一页 ›</button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- 主框架 + 底栏（还原设计图：中间凸起解读） ---------- */
export function App() {
  const [tab, setTab] = useState<Tab>("home");
  useLayoutEffect(() => {
    const panel = document.querySelector(".panel-tarot");
    if (!panel?.hasAttribute("hidden")) window.scrollTo(0, 0);
  }, [tab]);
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

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { CLASSICS } from "./classics";

const FIELDS = actionFields<typeof Actions>();
type Reading = ApiResponse<typeof api, "listReadings">["readings"][number];
type Chart = Reading["chart"];
type Tab = "home" | "cases" | "hex" | "mine";
type Mode = "shake" | "auto" | "time" | "manual" | "sign";
const CATEGORIES = ["事业", "财运", "感情", "健康", "出行"] as const;
const CAT_ICON: Record<string, string> = { 事业: "💼", 财运: "◎", 感情: "♥", 健康: "❀", 出行: "✈"};
const POS = ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"];
const VALUE_NAME: Record<number, string> = { 6: "老阴 · 动", 7: "少阳", 8: "少阴", 9: "老阳 · 动"};
const SHEN_COLOR: Record<string, string> = {
青龙: "#2e7d5b", 朱雀: "#d9536a", 勾陈: "#b07d2b", 腾蛇: "#8a5cd6", 白虎: "#7a7a8c", 玄武: "#3a6ea5",
};
const EL_STYLE: Record<string, string> = {
金: "bg-[#f4f1e6] text-[#8a7a3a] border-[#d8c98a]", 木: "bg-[#e7f4ec] text-[#2e7d5b] border-[#a8d8bc]",
水: "bg-[#e8f0fa] text-[#3a6ea5] border-[#aecdf0]", 火: "bg-[#fdecec] text-[#c0392b] border-[#f3b8b8]",
土: "bg-[#faf3e0] text-[#9a7420] border-[#e6d29a]",
};
const TAG_EXPLAIN: Record<string, { plain: string; cite: string}> = {
六冲卦: { plain: "卦中爻爻相冲，事情容易冲散、反复，问分离散伙反吉，问合作成事多阻。", cite: "《增删卜易·六冲卦》：六冲之卦，事多冲散。"},
六合卦: { plain: "卦中爻爻相合，事情容易牵绊、粘连，问和合婚姻吉，问脱身散伙难。", cite: "《增删卜易·六合卦》：六合之卦，主和合牵绊。"},
三合局: { plain: "三支合成一局，力量汇聚成势；合局生用神则大吉，克用神则压力成局。", cite: "《卜筮正宗·三合》：三合成局，力专而势大。"},
化进神: { plain: "动爻化进，力量向前推进，事情有进展、扩大之象。", cite: "《增删卜易·进退神》：进神者，事有进益。"},
化退神: { plain: "动爻化退，力量后退消减，事情有退缩、减弱之象。", cite: "《增删卜易·进退神》：退神者，事渐退也。"},
回头生: { plain: "变爻回头生动爻，动爻得助，事情有后援、转机。", cite: "《增删卜易·回头生克》：回头生者，动而得助。"},
回头克: { plain: "变爻回头克动爻，动爻受制，事情先动后阻、易生变故。", cite: "《增删卜易·回头生克》：回头克者，动而受制。"},
化泄: { plain: "动爻生变爻，自身力量被泄出，付出多、消耗大。", cite: "《卜筮正宗》：化泄者，气泄于变爻。"},
化耗: { plain: "动爻克变爻，要费力去制对方，成事耗力。", cite: "《卜筮正宗》：化耗者，力耗于克制。"},
化伏吟: { plain: "动化同支，呻吟不已，事情反复拖延、心里放不下。", cite: "《增删卜易·伏吟》：伏吟者，事多反复。"},
化反吟: { plain: "动化相冲，事情反反复复、来回折腾。", cite: "《增删卜易·反吟》：反吟者，事多反复无常。"},
暗动: { plain: "静爻旺相被日辰冲起，暗中发动，事情在暗处有动静。", cite: "《增删卜易·暗动》：旺相之爻被日冲为暗动。"},
日破: { plain: "静爻休囚又被日冲，破败无力，难当大任。", cite: "《增删卜易·日破》：休囚被冲谓之日破。"},
冲空: { plain: "空亡之爻被日冲，冲空则实，虚事转实、应期常在此处。", cite: "《增删卜易·旬空》：空逢冲而起，冲空则实。"},
月破: { plain: "爻支与月建相冲，本月无力，须待出月或填实。", cite: "《增删卜易·月破》：月破之爻，当月无用。"},
日辰墓: { plain: "爻入日辰之墓，如入仓库被收藏，暂时使不上力。", cite: "《卜筮正宗·入墓》：入墓者，收藏不用。"},
动爻墓: { plain: "爻被动爻之支收入墓中，力量被对方收走。", cite: "《卜筮正宗·入墓》：动爻墓主被制收藏。"},
化墓: { plain: "动爻化入墓支，自己走进仓库，事情先动后收、易停滞。", cite: "《卜筮正宗·入墓》：化墓者，自入墓库。"},
伏神: { plain: "所寻六亲不上卦，伏在飞神之下，须待飞神空破、或值日冲开才能显现。", cite: "《增删卜易·伏神》：伏神得出，须待飞空。"},
世应: { plain: "世为自己、应为对方或外境；生克关系看双方力量对比。", cite: "《卜筮正宗·世应》：世为我，应为彼。"},
月卦身: { plain: "月卦身佐看事体虚实：上卦则事有形、临用神更验。", cite: "《卜筮正宗·卦身》：卦身为事体之象。"},
};

/* ---------- 铜钱 ---------- */
function Coin({ face, size = 92, flipping = false, float = false, rotate = 0}: {
face: "zi" | "bei"; size?: number; flipping?: boolean; float?: boolean; rotate?: number;
}) {
const ch = "absolute serif font-bold text-[#6b4a1f] leading-none";
const fs = size * 0.21;
return (
<div aria-hidden className={`${flipping? "coin-flipping": float? "coin-float": ""} relative shrink-0 rounded-full`}
style={{
width: size, height: size, ["--r" as string]: `${rotate}deg`, transform: `rotate(${rotate}deg)`,
background: "radial-gradient(circle at 35% 28%, #fbe9b8, #eec96e 32%, #d9a94f 55%, #a8762e 80%, #7d5518)",
boxShadow: "0 14px 28px rgba(138,95,34,.42), 0 0 24px rgba(238,201,110,.45), inset 0 2px 6px rgba(255,246,210,.95), inset 0 -6px 10px rgba(90,58,16,.5)",
}}>
<div className="absolute rounded-full border-2 border-[#8a5f22]/60" style={{ inset: size * 0.07}} />
<div className="absolute rounded-full border border-[#fff3cf]/70" style={{ inset: size * 0.13}} />
<div className="absolute border-2 border-[#8a5f22]/80 shadow-[inset_0_2px_5px_rgba(90,58,16,.55)]"
style={{
width: size * 0.24, height: size * 0.24, left: "50%", top: "50%", transform: "translate(-50%,-50%)",
background: "linear-gradient(145deg,#e9d5f7,#f9e3ef)",
}} />
{face === "zi"? (<>
<span className={ch} style={{ fontSize: fs, top: size * 0.09, left: "50%", transform: "translateX(-50%)", textShadow: "0 1px 0 rgba(255,240,200,.8)"}}>乾</span>
<span className={ch} style={{ fontSize: fs, bottom: size * 0.09, left: "50%", transform: "translateX(-50%)"}}>隆</span>
<span className={ch} style={{ fontSize: fs, right: size * 0.09, top: "50%", transform: "translateY(-50%)"}}>通</span>
<span className={ch} style={{ fontSize: fs, left: size * 0.09, top: "50%", transform: "translateY(-50%)"}}>宝</span>
</>): (<>
<span className={ch} style={{ fontSize: fs * 0.85, left: size * 0.15, top: "50%", transform: "translateY(-50%)"}}>ᡪ</span>
<span className={ch} style={{ fontSize: fs * 0.85, right: size * 0.15, top: "50%", transform: "translateY(-50%)"}}>ᡤ</span>
<span className="absolute left-1/2 -translate-x-1/2 text-[#6b4a1f]" style={{ top: size * 0.12, fontSize: size * 0.12}}>✦</span>
</>)}
</div>
);
}

function YaoLine({ yang, moving = false, small = false}: { yang: boolean; moving?: boolean; small?: boolean}) {
const h = small? "h-[5px]": "h-[8px]";
const grad = moving
? "linear-gradient(90deg,#c05a9e,#e5484d)"
: "linear-gradient(90deg,#4a3577,#6d4fc4)";
if (yang) return <div aria-hidden className={`${h} w-full rounded-full shadow-sm`} style={{ background: grad}} />;
return (
<div aria-hidden className="relative flex w-full items-center">
<div className={`${h} flex-1 rounded-full shadow-sm`} style={{ background: grad}} />
<span className="mx-1 grid place-items-center rounded-full bg-white/90 text-[#4a3577] shadow"
style={{ width: small? 13: 18, height: small? 13: 18, fontSize: small? 8: 11}}>☯</span>
<div className={`${h} flex-1 rounded-full shadow-sm`} style={{ background: grad}} />
</div>
);
}

function MiniHex({ lines, size = 44}: { lines: number[]; size?: number}) {
return (
<div aria-hidden className="space-y-[3px]" style={{ width: size}}>
{[...lines].reverse().map((v, i) => (
<YaoLine key={i} small yang={v === 7 || v === 9 || v === 1} moving={v === 6 || v === 9} />
))}
</div>
);
}

/* ---------- 精致卦盘 ---------- */
function ChartTable({ chart, highlight}: { chart: Chart; highlight?: number | null}) {
const rows = [...chart.lines].reverse();
return (
<div>
<div className="grid grid-cols-[40px_76px_1fr_30px_30px] items-center gap-1 border-b border-[#d9c48a]/60 pb-1.5 text-center text-[12px] tracking-widest text-[var(--dim)] sm:grid-cols-[52px_92px_1fr_36px_36px]">
<span>六神</span><span>六亲 · 纳甲</span><span>卦形</span><span>世应</span><span>动</span>
</div>
{rows.map((l) => (
<div key={l.pos} className={`px-1 py-[5px] ${highlight === l.pos? "row-hl": ""}`}>
<div className="grid grid-cols-[40px_76px_1fr_30px_30px] items-center gap-1 sm:grid-cols-[52px_92px_1fr_36px_36px]">
<span className="text-center text-[13px] font-medium" style={{ color: SHEN_COLOR[l.liushen]}}>{l.liushen}</span>
<span className="flex items-center justify-center gap-1 text-[13px]">
<b>{l.liuqin}</b>
<span className={`rounded-md border px-1 py-px text-[12px] font-semibold ${EL_STYLE[l.element]?? ""}`}>{l.najia}{l.element}</span>
</span>
<div className="px-1.5"><YaoLine yang={l.yang} moving={l.moving} /></div>
<span className="grid place-items-center">
{l.shiYing && <span className="grad grid h-7 w-7 place-items-center rounded-full text-[13px] font-bold text-white shadow-md ring-2 ring-white">{l.shiYing}</span>}
</span>
<span className="grid place-items-center">
{l.moving && <span className="grid h-7 w-7 place-items-center rounded-full bg-[#e5484d] text-[13px] font-bold text-white shadow-md ring-2 ring-white">{l.value === 9? "○": "×"}</span>}
</span>
</div>
{(l.states.length > 0 || (l.marks?.length?? 0) > 0 || l.fushen || l.changed) && (
<div className="mt-1 flex flex-wrap items-center gap-1 pl-[44px] text-[11px] sm:pl-[56px]">
<span className="rounded-full bg-[#f3eafd] px-1.5 py-px text-[#6d4fc4]">{POS[l.pos - 1]} · {l.wangShuai}</span>
{l.states.map((s) => <span key={s} className="rounded-full bg-[#fde7f1] px-1.5 py-px font-medium text-[#b03a6e]">{s}</span>)}
{(l.marks?? []).map((m) => <span key={m} className="rounded-full bg-[#fdf3d8] px-1.5 py-px font-medium text-[#8a6a1f]">{m}</span>)}
{l.fushen && <span className="rounded-full border border-dashed border-[#b794e8] px-1.5 py-px text-[#6d4fc4]">伏 {l.fushen}</span>}
{l.changed && <span className="font-medium text-[#c05a9e]">→ {l.changed.liuqin} {l.changed.najia}{l.changed.element}</span>}
</div>
)}
</div>
))}
</div>
);
}

function PillarsBar({ chart}: { chart: Chart}) {
const p = chart.pillars;
const cell = (label: string, v: string) => (
<div className="flex-1 rounded-2xl bg-gradient-to-b from-white/90 to-[#f6efff]/80 px-1 py-2 text-center shadow-inner">
<div className="text-[11px] tracking-[0.3em] text-[var(--dim)]">{label}</div>
<div className="serif text-[16px] font-black leading-6 text-[#43297a]">{v}</div>
</div>
);
return (
<div>
<div className="flex gap-1.5">{cell("年柱", p.year)}{cell("月柱", p.month)}{cell("日柱", p.day)}{cell("时柱", p.hour)}</div>
<div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
<span className="rounded-full bg-[#efe4ff] px-2.5 py-1">月建 <b>{p.monthBranch}</b></span>
<span className="rounded-full bg-[#efe4ff] px-2.5 py-1">日辰 <b>{p.dayBranch}</b></span>
<span className="rounded-full bg-[#fde7f1] px-2.5 py-1 text-[#b03a6e]">旬空 <b>{p.xunKong.join("")}</b></span>
{chart.guaShen && <span className="rounded-full bg-[#fdf3d8] px-2.5 py-1 text-[#8a6a1f]">月卦身 <b>{chart.guaShen.branch}{chart.guaShen.element}</b>（{chart.guaShen.liuqin}）</span>}
<span className="ml-auto text-[var(--dim)]">{p.dateLabel}</span>
</div>
{(chart.shenSha?.length?? 0) > 0 && (
<div className="mt-2 flex flex-wrap gap-1.5 text-[12px]">
{chart.shenSha!.map((s) => (
<span key={s.name} title={s.note} className="rounded-full border border-[#e6d29a] bg-[#fffaf0]/90 px-2 py-0.5 text-[#8a6a1f]">
{s.name} <b>{s.branch}</b>
</span>
))}
</div>
)}
</div>
);
}

function PatternTags({ chart}: { chart: Chart}) {
const [open, setOpen] = useState<number | null>(null);
const patterns = chart.patterns?? [];
if (!patterns.length) return null;
return (
<div className="mt-3">
<div className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold text-[#6d4fc4]">
<span aria-hidden>✦</span>盘面规则标签<span className="font-normal text-[var(--dim)]">点标签看本盘触发事实与古籍出处</span>
</div>
<div className="flex flex-wrap gap-1.5">
{patterns.map((pt, i) => (
<button key={i} type="button" aria-expanded={open === i} onClick={() => setOpen(open === i? null: i)}
className={`rounded-full px-3 py-1.5 text-[13px] font-medium shadow-sm transition ${open === i? "grad text-white": "bg-white/85 text-[#6d4fc4] ring-1 ring-[#d9c8f5]"}`}>
{pt.tag}
</button>
))}
</div>
{open!== null && patterns[open] && (
<div className="fade-up mt-2 rounded-2xl bg-gradient-to-br from-[#f6efff] to-[#fdf0f6] p-3.5 text-[13px] leading-6">
<p><b>本盘：</b>{patterns[open].detail}</p>
{TAG_EXPLAIN[patterns[open].tag] && (<>
<p className="mt-1"><b>白话：</b>{TAG_EXPLAIN[patterns[open].tag]!.plain}</p>
<p className="mt-1 text-[var(--dim)]">{TAG_EXPLAIN[patterns[open].tag]!.cite}</p>
</>)}
</div>
)}
</div>
);
}

function ClassicsCard({ reading}: { reading: Reading}) {
const bin = reading.lines.map((v) => (v === 7 || v === 9? "1": "0")).join("");
const classic = CLASSICS[bin];
const bianBin = reading.lines.map((v) => (v === 9? "0": v === 6? "1": v === 7? "1": "0")).join("");
const bian = reading.chart.bianName? CLASSICS[bianBin]: null;
if (!classic) return null;
const moving = reading.lines.map((v, i) => ({ v, i})).filter(({ v}) => v === 6 || v === 9);
return (
<section className="card card-gold corner fade-up p-3.5">
<div className="flex gap-4">
<div aria-hidden className="vtext serif shrink-0 text-[13px] font-bold text-[#b08a3a]">周易经文</div>
<div className="min-w-0 flex-1">
<h3 className="serif text-[16px] font-black text-[#43297a]">{reading.chart.benName} · 卦辞</h3>
<p className="serif mt-1.5 text-[13px] leading-7">{classic.judgment}</p>
{moving.length > 0 && (
<div className="mt-3 space-y-2">
<div className="gold-line" />
<div className="text-[13px] font-semibold tracking-widest text-[#b03a6e]">动爻爻辞</div>
{moving.map(({ i}) => (
<p key={i} className="serif text-[13px] leading-7"><span className="mr-1.5 rounded-full bg-[#e5484d] px-2 py-px text-[11px] font-bold text-white">{POS[i]}动</span>{classic.lines[i]}</p>
))}
</div>
)}
{bian && reading.chart.bianName && (
<div className="mt-3">
<div className="gold-line" />
<h4 className="serif mt-2 font-bold text-[#c05a9e]">变卦 {reading.chart.bianName} · 卦辞</h4>
<p className="serif mt-1 text-[13px] leading-7">{bian.judgment}</p>
</div>
)}
<p className="mt-3 text-[11px] text-[var(--dim)]">经文为《周易》原文，数据整理自开源项目 ask-yi-i-ching（CC BY 4.0）。</p>
</div>
</div>
</section>
);
}

/* ---------- 分享：文本排盘 + 高清长图 ---------- */
function chartText(reading: Reading, withQuestion: boolean): string {
const c = reading.chart, p = c.pillars;
const rows = [...c.lines].reverse().map((l) => {
const tags = [...l.states, ...(l.marks ?? [])];
return `${POS[l.pos - 1]} ${l.liushen} ${l.liuqin} ${l.najia}${l.element} ${l.yang? "━━━": "━ ━"}${l.shiYing? ` 【${l.shiYing}】`: ""}${l.moving? ` ${l.value === 9? "○动": "×动"}→${l.changed?.liuqin?? ""}${l.changed?.najia?? ""}${l.changed?.element?? ""}`: ""}${tags.length? ` [${tags.join("/")}]`: ""}${l.fushen? ` 伏:${l.fushen}`: ""}`;
});
return [
"",
withQuestion? `所问：${reading.question}（${reading.category}）`: "",
`起卦：${p.dateLabel} 四柱 ${p.year} ${p.month} ${p.day} ${p.hour} 月建${p.monthBranch} 日辰${p.dayBranch} 旬空${p.xunKong.join("")}`,
`本卦：${c.benName}（${c.palace}${c.palaceElement}·${c.stage}·世${c.shi}应${c.ying}）${c.bianName? ` 变卦：${c.bianName}`: " 静卦"}`,
...rows,
reading.interpretation? `结论：${reading.interpretation.conclusion}`: "",
"— 青棠 · 仅供娱乐",
].filter(Boolean).join("\n");
}

/* ---------- 生成问题答案长图：问题 + 完整卦盘 + 结论全文 + 逐爻解释，落款青棠 · 仅供娱乐 ----------
   纯前端 Canvas 绘制（1080px 宽高清长图），不依赖截图库：
   先量一遍总高度再正式绘制，保证结论与逐爻解释全文不截断，样式与页面同款浅紫粉。 */
const IMG_FONT = `"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif`;
const IMG_SERIF = `"Noto Serif SC", "Songti SC", "STSong", serif`;

function imgRR(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function imgWrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    if (!para) { lines.push(""); continue; }
    let line = "";
    for (const ch of para) {
      if (line && ctx.measureText(line + ch).width > maxW) {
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
function imgText(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  maxW: number, lineH: number, draw: boolean,
): number {
  const lines = imgWrap(ctx, text, maxW);
  if (draw) {
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * lineH));
  }
  return lines.length * lineH;
}

function imgPillWidth(ctx: CanvasRenderingContext2D, text: string, font: string, padX: number): number {
  ctx.font = font;
  return ctx.measureText(text).width + padX * 2;
}

function imgDrawPill(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  opts: { bg: string; fg: string; font: string; padX?: number; h?: number },
): number {
  const padX = opts.padX ?? 22;
  const h = opts.h ?? 48;
  const w = imgPillWidth(ctx, text, opts.font, padX);
  imgRR(ctx, x, y, w, h, h / 2);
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
function imgPillRow(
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
    const w = imgPillWidth(ctx, it.text, font, 22);
    if (cx > x && cx + w > x + maxW) { cx = x; cy += h + gap; rows++; }
    if (draw) imgDrawPill(ctx, it.text, cx, cy, { bg: it.bg, fg: it.fg, font, h });
    cx += w + gap;
  }
  return items.length ? rows * h + (rows - 1) * gap : 0;
}

/** 长图顶栏的金色铜钱（方孔 + 乾隆通宝） */
function imgCoin(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, "#fbe9b8"); g.addColorStop(0.45, "#eec96e");
  g.addColorStop(0.75, "#d9a94f"); g.addColorStop(1, "#a8762e");
  ctx.save();
  ctx.shadowColor = "rgba(138,95,34,0.4)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(138,95,34,0.6)";
  ctx.lineWidth = 3;
  ctx.stroke();
  const hole = r * 0.42;
  ctx.fillStyle = "#f6efff";
  ctx.fillRect(cx - hole / 2, cy - hole / 2, hole, hole);
  ctx.strokeStyle = "rgba(138,95,34,0.85)";
  ctx.lineWidth = 3.5;
  ctx.strokeRect(cx - hole / 2, cy - hole / 2, hole, hole);
  ctx.font = `900 ${Math.round(r * 0.42)}px ${IMG_SERIF}`;
  ctx.fillStyle = "#6b4a1f";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("乾", cx, cy - r * 0.62);
  ctx.fillText("隆", cx, cy + r * 0.64);
  ctx.fillText("通", cx + r * 0.63, cy);
  ctx.fillText("宝", cx - r * 0.63, cy);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
}

async function generateReadingImage(reading: Reading, withQuestion: boolean): Promise<Blob> {
  const chart = reading.chart;
  const it = reading.interpretation;
  const W = 1080;
  const PAD = 56;
  const CW = W - PAD * 2;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = 100;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("图片生成失败，请重试");

  const layout = (draw: boolean): number => {
    let y = 56;
    /* 顶栏 */
    if (draw) {
      imgCoin(ctx, PAD + 46, y + 46, 46);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = `900 54px ${IMG_SERIF}`;
      ctx.fillStyle = "#43297a";
      ctx.fillText("六爻预测", PAD + 116, y + 2);
      ctx.font = `600 24px ${IMG_FONT}`;
      ctx.fillStyle = "#b07cc6";
      ctx.fillText("L I U   Y A O   ·   纳 甲 断 卦", PAD + 118, y + 68);
      ctx.font = `500 27px ${IMG_FONT}`;
      ctx.fillStyle = "#9a7fae";
      ctx.textAlign = "right";
      ctx.fillText(chart.pillars.dateLabel, W - PAD, y + 30);
      ctx.textAlign = "left";
    }
    y += 92 + 34;
    y += imgPillRow(ctx, [
      { text: reading.category, bg: "#fdf0f7", fg: "#d14d8a" },
      { text: it ? (it.mode === "wenzi" ? "文辞义理" : "纳甲断卦") : "卦盘", bg: "#f1eaff", fg: "#7c4dff" },
      { text: chart.movingCount ? `${chart.movingCount} 爻动` : "静卦", bg: "#fff3d6", fg: "#b8860b" },
      { text: `${chart.palace}属${chart.palaceElement} · ${chart.stage}`, bg: "#eef6ff", fg: "#3a6ea5" },
    ], PAD, y, CW, draw);
    y += 36;

    /* 问题卡 */
    if (withQuestion) {
      const innerX = PAD + 40;
      const innerW = CW - 80;
      ctx.font = `800 46px ${IMG_FONT}`;
      const qH = imgText(ctx, `「${reading.question}」`, innerX, 0, innerW, 64, false);
      const cardH = 34 + 40 + 14 + qH + 36;
      if (draw) {
        ctx.save();
        ctx.shadowColor = "rgba(190,130,200,0.20)";
        ctx.shadowBlur = 26;
        ctx.shadowOffsetY = 8;
        imgRR(ctx, PAD, y, CW, cardH, 36);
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
        imgText(ctx, `「${reading.question}」`, innerX, y + 88, innerW, 64, true);
      }
      y += cardH + 36;
    }

    /* 完整卦盘卡 */
    {
      const innerX = PAD + 40;
      const innerW = CW - 80;
      const p = chart.pillars;
      const pillarPills = [
        { text: `年柱 ${p.year}`, bg: "#f3eafd", fg: "#6d4fc4" },
        { text: `月柱 ${p.month}`, bg: "#f3eafd", fg: "#6d4fc4" },
        { text: `日柱 ${p.day}`, bg: "#f3eafd", fg: "#6d4fc4" },
        { text: `时柱 ${p.hour}`, bg: "#f3eafd", fg: "#6d4fc4" },
        { text: `月建 ${p.monthBranch}`, bg: "#efe4ff", fg: "#5b4396" },
        { text: `日辰 ${p.dayBranch}`, bg: "#efe4ff", fg: "#5b4396" },
        { text: `旬空 ${p.xunKong.join("")}`, bg: "#fde7f1", fg: "#b03a6e" },
        ...(chart.guaShen
          ? [{ text: `月卦身 ${chart.guaShen.branch}${chart.guaShen.element}（${chart.guaShen.liuqin}）`, bg: "#fdf3d8", fg: "#8a6a1f" }]
          : []),
      ];
      const shenShaPills = (chart.shenSha ?? []).map((s) => ({
        text: `${s.name} ${s.branch}`, bg: "#fffaf0", fg: "#8a6a1f",
      }));
      const patternPills = (chart.patterns ?? []).map((pt) => ({
        text: pt.tag, bg: "#f6efff", fg: "#6d4fc4",
      }));
      const rows = [...chart.lines].reverse();
      const detailOf = (l: Chart["lines"][number]) => [
        `${POS[l.pos - 1]} · ${l.wangShuai}`,
        ...l.states,
        ...(l.marks ?? []),
        ...(l.fushen ? [`伏 ${l.fushen}`] : []),
        ...(l.changed ? [`→ ${l.changed.liuqin} ${l.changed.najia}${l.changed.element}`] : []),
      ].join(" · ");
      ctx.font = `500 27px ${IMG_FONT}`;
      const detailHs = rows.map((l) => imgText(ctx, detailOf(l), 0, 0, innerW - 100, 40, false));
      const pillarsH = imgPillRow(ctx, pillarPills, innerX, 0, innerW, false);
      const shenShaH = shenShaPills.length ? imgPillRow(ctx, shenShaPills, innerX, 0, innerW, false) + 16 : 0;
      const patternsH = patternPills.length ? imgPillRow(ctx, patternPills, innerX, 0, innerW, false) + 18 : 0;
      const bianH = chart.bianName ? 52 : 0;
      const rowsH = rows.reduce((a, _l, i) => a + 58 + (detailHs[i] ?? 40) + 10, 0);
      const cardH = 34 + 52 + 14 + 42 + 18 + pillarsH + shenShaH + 20 + 40 + rowsH + patternsH + bianH + 34;
      if (draw) {
        ctx.save();
        ctx.shadowColor = "rgba(190,130,200,0.16)";
        ctx.shadowBlur = 26;
        ctx.shadowOffsetY = 8;
        imgRR(ctx, PAD, y, CW, cardH, 36);
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.fill();
        ctx.restore();
        imgRR(ctx, PAD, y, CW, cardH, 36);
        ctx.strokeStyle = "rgba(201,162,75,0.5)";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        let cy = y + 34;
        ctx.font = `900 46px ${IMG_SERIF}`;
        ctx.fillStyle = "#43297a";
        const title = chart.bianName ? `${chart.benName} → ${chart.bianName}` : `${chart.benName}（静卦）`;
        ctx.fillText(title, innerX, cy);
        cy += 66;
        ctx.font = `500 29px ${IMG_FONT}`;
        ctx.fillStyle = "#8a76b8";
        ctx.fillText(
          `${chart.palace}属${chart.palaceElement} · ${chart.stage} · 上${chart.upper}下${chart.lower} · 世${chart.shi}爻 应${chart.ying}爻`,
          innerX, cy,
        );
        cy += 60;
        cy += imgPillRow(ctx, pillarPills, innerX, cy, innerW, true);
        if (shenShaPills.length) {
          cy += 16;
          cy += imgPillRow(ctx, shenShaPills, innerX, cy, innerW, true);
        }
        cy += 20;
        // 列头
        ctx.font = `600 25px ${IMG_FONT}`;
        ctx.fillStyle = "#a58cc9";
        ctx.fillText("六神", innerX, cy);
        ctx.fillText("六亲 · 纳甲", innerX + 104, cy);
        ctx.fillText("卦形", innerX + 420, cy);
        ctx.fillText("世应", innerX + 672, cy);
        ctx.fillText("动", innerX + 772, cy);
        cy += 40;
        rows.forEach((l, i) => {
          const midY = cy + 22;
          ctx.font = `600 33px ${IMG_FONT}`;
          ctx.fillStyle = SHEN_COLOR[l.liushen] ?? "#5b4396";
          ctx.fillText(l.liushen, innerX, cy);
          ctx.font = `700 34px ${IMG_FONT}`;
          ctx.fillStyle = "#3d2a6b";
          ctx.fillText(`${l.liuqin} ${l.najia}${l.element}`, innerX + 104, cy);
          // 爻线
          ctx.fillStyle = l.moving ? "#e5484d" : "#4a3577";
          const x0 = innerX + 330;
          const w = 300;
          const h = 15;
          if (l.yang) {
            imgRR(ctx, x0, midY - h / 2, w, h, 7);
            ctx.fill();
          } else {
            imgRR(ctx, x0, midY - h / 2, w * 0.42, h, 7);
            ctx.fill();
            imgRR(ctx, x0 + w * 0.58, midY - h / 2, w * 0.42, h, 7);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(x0 + w / 2, midY, 13, 0, Math.PI * 2);
            ctx.fillStyle = "#ffffff";
            ctx.fill();
            ctx.font = `20px ${IMG_FONT}`;
            ctx.fillStyle = "#4a3577";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("☯", x0 + w / 2, midY + 1);
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
          }
          if (l.shiYing) {
            const g = ctx.createLinearGradient(innerX + 668, cy, innerX + 724, cy + 48);
            g.addColorStop(0, "#7a5ce0");
            g.addColorStop(1, "#f28bb4");
            ctx.beginPath();
            ctx.arc(innerX + 692, midY, 25, 0, Math.PI * 2);
            ctx.fillStyle = g;
            ctx.fill();
            ctx.font = `800 30px ${IMG_FONT}`;
            ctx.fillStyle = "#ffffff";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(l.shiYing, innerX + 692, midY + 1);
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
          }
          if (l.moving) {
            ctx.beginPath();
            ctx.arc(innerX + 786, midY, 25, 0, Math.PI * 2);
            ctx.fillStyle = "#e5484d";
            ctx.fill();
            ctx.font = `800 30px ${IMG_FONT}`;
            ctx.fillStyle = "#ffffff";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(l.value === 9 ? "○" : "×", innerX + 786, midY + 1);
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
          }
          cy += 58;
          ctx.font = `500 27px ${IMG_FONT}`;
          ctx.fillStyle = "#8a6a9e";
          cy += imgText(ctx, detailOf(l), innerX + 100, cy, innerW - 100, 40, true) + 10;
          void i;
        });
        if (patternPills.length) {
          cy += 18;
          cy += imgPillRow(ctx, patternPills, innerX, cy, innerW, true);
        }
        if (chart.bianName) {
          cy += 14;
          ctx.font = `500 29px ${IMG_FONT}`;
          ctx.fillStyle = "#c05a9e";
          ctx.fillText(`变卦 · ${chart.bianName}：动爻 ${chart.movingCount} 处，事态由此卦向变卦推移`, innerX, cy);
        }
      }
      y += cardH + 36;
    }

    /* 通用文字卡：标题 + 正文全文 */
    const textCard = (
      title: string, titleColor: string, body: string,
      opts: { bg?: [string, string]; bodyColor?: string; bodySize?: number } = {},
    ) => {
      if (!body.trim()) return;
      const innerX = PAD + 40;
      const innerW = CW - 80;
      const size = opts.bodySize ?? 35;
      const lineH = Math.round(size * 1.54);
      ctx.font = `500 ${size}px ${IMG_FONT}`;
      const bodyH = imgText(ctx, body, innerX, 0, innerW, lineH, false);
      const cardH = 34 + 44 + 16 + bodyH + 36;
      if (draw) {
        ctx.save();
        ctx.shadowColor = "rgba(190,130,200,0.16)";
        ctx.shadowBlur = 26;
        ctx.shadowOffsetY = 8;
        imgRR(ctx, PAD, y, CW, cardH, 36);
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
        ctx.font = `500 ${size}px ${IMG_FONT}`;
        ctx.fillStyle = opts.bodyColor ?? "#4a2b5c";
        imgText(ctx, body, innerX, y + 94, innerW, lineH, true);
      }
      y += cardH + 36;
    };

    if (it) {
      /* 结论全文 */
      textCard(
        `✦ 结论 · ${chart.benName}${chart.bianName ? ` → ${chart.bianName}` : ""}`,
        "#d14d8a",
        it.trend ? `${it.conclusion}\n趋势：${it.trend}` : it.conclusion,
        { bg: ["#fdf0f7", "#f1eaff"], bodySize: 37 },
      );
      /* 用神 / 旺衰 / 动变 / 世应（文辞模式换标题） */
      const sections = it.mode === "wenzi"
        ? ([["✦ 卦辞主旨", it.yongshen], ["✦ 时位处境", it.wangshuai], ["✦ 动爻爻辞", it.dongbian], ["✦ 内外卦与象传", it.shiying]] as const)
        : ([["✦ 取用神", it.yongshen], ["✦ 旺衰", it.wangshuai], ["✦ 动变生克", it.dongbian], ["✦ 世应关系", it.shiying]] as const);
      for (const [title, body] of sections) textCard(title, "#6d4fc4", body);

      /* 逐爻解释全文 */
      if (draw) {
        ctx.font = `800 38px ${IMG_FONT}`;
        ctx.fillStyle = "#43297a";
        ctx.fillText("✦ 逐爻解释", PAD + 4, y);
      }
      y += 58;
      it.lines.forEach((l, i) => {
        const pos = 6 - i;
        const line = chart.lines[pos - 1];
        const innerX = PAD + 40;
        const innerW = CW - 80;
        ctx.font = `500 34px ${IMG_FONT}`;
        const bodyH = imgText(ctx, l.text, innerX, 0, innerW, 52, false);
        const cardH = 30 + 44 + 12 + bodyH + 32;
        if (draw) {
          ctx.save();
          ctx.shadowColor = "rgba(190,130,200,0.14)";
          ctx.shadowBlur = 22;
          ctx.shadowOffsetY = 6;
          imgRR(ctx, PAD, y, CW, cardH, 32);
          ctx.fillStyle = "rgba(255,255,255,0.88)";
          ctx.fill();
          ctx.restore();
          ctx.font = `800 33px ${IMG_FONT}`;
          ctx.fillStyle = "#d14d8a";
          const title = line ? `${l.pos} · ${line.liuqin} ${line.najia}${line.element}` : l.pos;
          ctx.fillText(title, innerX, y + 30);
          let px = innerX + ctx.measureText(title).width + 18;
          if (line?.shiYing) {
            px += imgDrawPill(ctx, line.shiYing, px, y + 26, {
              bg: "rgba(124,92,214,0.16)", fg: "#7c5cd6", font: `700 25px ${IMG_FONT}`, padX: 18, h: 42,
            }) + 12;
          }
          if (line?.moving) {
            imgDrawPill(ctx, line.value === 9 ? "老阳动 ○" : "老阴动 ×", px, y + 26, {
              bg: "rgba(229,72,77,0.14)", fg: "#e5484d", font: `700 25px ${IMG_FONT}`, padX: 18, h: 42,
            });
          }
          ctx.font = `500 34px ${IMG_FONT}`;
          ctx.fillStyle = "#5b4370";
          imgText(ctx, l.text, innerX, y + 86, innerW, 52, true);
        }
        y += cardH + 24;
      });
      y += 12;

      textCard("✦ 应期推断", "#6d4fc4", it.yingqi);
      textCard("✦ 给你的小建议", "#b8860b", it.advice, {
        bg: ["#fffaf0", "#fff3d6"], bodyColor: "#6d5636",
      });
      /* 背景参照（次要，排在卦象分析之后） */
      if (it.background) {
        textCard("✦ 背景参照（次要）", "#8a76b8", it.background, { bodySize: 31 });
      }
    } else {
      textCard("✦ 卦盘已成", "#6d4fc4",
        "这一卦尚未做 AI 解读。回到空间点「AI 解读这一卦」，再生成长图即可带上结论全文与逐爻解释。");
    }

    /* 追问与回答全文 */
    if (reading.followUps.length) {
      if (draw) {
        ctx.font = `800 38px ${IMG_FONT}`;
        ctx.fillStyle = "#43297a";
        ctx.fillText("✦ 追问与回答", PAD + 4, y);
      }
      y += 58;
      for (const f of reading.followUps) {
        const innerX = PAD + 40;
        const innerW = CW - 80;
        ctx.font = `700 34px ${IMG_FONT}`;
        const qH = imgText(ctx, `问：${f.q}`, innerX, 0, innerW, 52, false);
        ctx.font = `500 34px ${IMG_FONT}`;
        const aH = imgText(ctx, f.a, innerX, 0, innerW, 52, false);
        const cardH = 32 + qH + 14 + aH + 32;
        if (draw) {
          ctx.save();
          ctx.shadowColor = "rgba(190,130,200,0.14)";
          ctx.shadowBlur = 22;
          ctx.shadowOffsetY = 6;
          imgRR(ctx, PAD, y, CW, cardH, 32);
          ctx.fillStyle = "rgba(255,255,255,0.88)";
          ctx.fill();
          ctx.restore();
          ctx.font = `700 34px ${IMG_FONT}`;
          ctx.fillStyle = "#b0528f";
          imgText(ctx, `问：${f.q}`, innerX, y + 32, innerW, 52, true);
          ctx.font = `500 34px ${IMG_FONT}`;
          ctx.fillStyle = "#5b4370";
          imgText(ctx, f.a, innerX, y + 32 + qH + 14, innerW, 52, true);
        }
        y += cardH + 24;
      }
      y += 12;
    }

    /* 来源摘要（链接在空间内解读里，图里只记条数） */
    const bgCount = it?.backgroundSources?.length ?? 0;
    const classicCount = it?.sources.length ?? 0;
    if (bgCount || classicCount) {
      const parts = [
        ...(bgCount ? [`背景来源 ${bgCount} 条`] : []),
        ...(classicCount ? [`古籍来源 ${classicCount} 条`] : []),
      ];
      if (draw) {
        ctx.font = `400 26px ${IMG_FONT}`;
        ctx.fillStyle = "#b79cc9";
        ctx.textAlign = "center";
        ctx.fillText(`多渠道查证 · ${parts.join(" · ")}（链接见空间内解读）`, W / 2, y);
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
      const w = imgPillWidth(ctx, "仅 供 娱 乐", font, 44);
      const g = ctx.createLinearGradient(W / 2 - w / 2, y, W / 2 + w / 2, y);
      g.addColorStop(0, "#f78fb8");
      g.addColorStop(0.5, "#e879c6");
      g.addColorStop(1, "#a78bfa");
      imgRR(ctx, W / 2 - w / 2, y, w, 66, 33);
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
    if (draw) {
      ctx.font = `400 25px ${IMG_FONT}`;
      ctx.fillStyle = "#b79cc9";
      ctx.textAlign = "center";
      ctx.fillText("六爻为传统文化参考与娱乐，不替代医疗、法律、财务等专业意见。", W / 2, y);
      ctx.textAlign = "left";
    }
    y += 38 + 64;
    return y;
  };

  const totalH = Math.ceil(layout(false));
  // 超长解读等比缩小，避免超过移动端 canvas 高度上限导致出图失败
  const scale = Math.min(1, 14500 / totalH);
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(totalH * scale);
  ctx.scale(scale, scale);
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
      (b) => (b ? resolve(b) : reject(new Error("图片生成失败，请重试"))),
      "image/png",
    );
  });
}

/* ---------- 六十四卦（京房八宫生成） ---------- */
const TRI = [
  { name: "乾", sym: "☰", el: "金", lines: [1, 1, 1], inner: ["甲", "子", "寅", "辰"], outer: ["壬", "午", "申", "戌"] },
  { name: "兑", sym: "☱", el: "金", lines: [1, 1, 0], inner: ["丁", "巳", "卯", "丑"], outer: ["丁", "亥", "酉", "未"] },
  { name: "离", sym: "☲", el: "火", lines: [1, 0, 1], inner: ["己", "卯", "丑", "亥"], outer: ["己", "酉", "未", "巳"] },
  { name: "震", sym: "☳", el: "木", lines: [1, 0, 0], inner: ["庚", "子", "寅", "辰"], outer: ["庚", "午", "申", "戌"] },
  { name: "巽", sym: "☴", el: "木", lines: [0, 1, 1], inner: ["辛", "丑", "亥", "酉"], outer: ["辛", "未", "巳", "卯"] },
  { name: "坎", sym: "☵", el: "水", lines: [0, 1, 0], inner: ["戊", "寅", "辰", "午"], outer: ["戊", "申", "戌", "子"] },
  { name: "艮", sym: "☶", el: "土", lines: [0, 0, 1], inner: ["丙", "辰", "午", "申"], outer: ["丙", "戌", "子", "寅"] },
  { name: "坤", sym: "☷", el: "土", lines: [0, 0, 0], inner: ["乙", "未", "巳", "卯"], outer: ["癸", "丑", "亥", "酉"] },
];
const HEX_NAMES: string[][] = [
  ["乾为天", "天泽履", "天火同人", "天雷无妄", "天风姤", "天水讼", "天山遁", "天地否"],
  ["泽天夬", "兑为泽", "泽火革", "泽雷随", "泽风大过", "泽水困", "泽山咸", "泽地萃"],
  ["火天大有", "火泽睽", "离为火", "火雷噬嗑", "火风鼎", "火水未济", "火山旅", "火地晋"],
  ["雷天大壮", "雷泽归妹", "雷火丰", "震为雷", "雷风恒", "雷水解", "雷山小过", "雷地豫"],
  ["风天小畜", "风泽中孚", "风火家人", "风雷益", "巽为风", "风水涣", "风山渐", "风地观"],
  ["水天需", "水泽节", "水火既济", "水雷屯", "水风井", "坎为水", "水山蹇", "水地比"],
  ["山天大畜", "山泽损", "山火贲", "山雷颐", "山风蛊", "山水蒙", "艮为山", "山地剥"],
  ["地天泰", "地泽临", "地火明夷", "地雷复", "地风升", "地水师", "地山谦", "坤为地"],
];
interface HexInfo { name: string; palace: string; palaceEl: string; stage: string; shi: number; lines: number[]; upper: number; lower: number }
const HEX64: HexInfo[] = (() => {
  const stageNames = ["本宫", "一世", "二世", "三世", "四世", "五世", "游魂", "归魂"];
  const shiArr = [6, 1, 2, 3, 4, 5, 4, 3];
  const out: HexInfo[] = [];
  TRI.forEach((t, palace) => {
    const pure = [...t.lines, ...t.lines];
    const flips = [[], [0], [0, 1], [0, 1, 2], [0, 1, 2, 3], [0, 1, 2, 3, 4], [0, 1, 2, 4]];
    const variants = flips.map((f) => pure.map((v, i) => (f.includes(i) ? 1 - v : v)));
    variants.push([...t.lines, ...(variants[6] ?? pure).slice(3, 6)]);
    variants.forEach((lines, stageIdx) => {
      const lower = TRI.findIndex((x) => x.lines.every((v, i) => v === lines[i]));
      const upper = TRI.findIndex((x) => x.lines.every((v, i) => v === lines[i + 3]));
      out.push({
        name: HEX_NAMES[upper]?.[lower] ?? "", palace: `${t.name}宫`, palaceEl: t.el,
        stage: stageNames[stageIdx] ?? "", shi: shiArr[stageIdx] ?? 6, lines, upper, lower,
      });
    });
  });
  return out;
})();
const BRANCH_EL: Record<string, string> = { 子: "水", 亥: "水", 寅: "木", 卯: "木", 巳: "火", 午: "火", 申: "金", 酉: "金", 辰: "土", 戌: "土", 丑: "土", 未: "土" };
function hexNajia(h: HexInfo): string[] {
  const lo = TRI[h.lower], up = TRI[h.upper];
  if (!lo || !up) return [];
  const out: string[] = [];
  for (let i = 0; i < 3; i++) out.push(`${lo.inner[0]}${lo.inner[i + 1]}${BRANCH_EL[lo.inner[i + 1] ?? ""] ?? ""}`);
  for (let i = 0; i < 3; i++) out.push(`${up.outer[0]}${up.outer[i + 1]}${BRANCH_EL[up.outer[i + 1] ?? ""] ?? ""}`);
  return out;
}
const INTRO: [string, string][] = [
  ["六亲怎么取", "以卦宫五行为「我」：生我者父母、我生者子孙、克我者官鬼、我克者妻财、同我者兄弟。问事业看官鬼，问财看妻财，问健康官鬼为病、子孙为药。"],
  ["六神怎么排", "按起卦日干起六神：甲乙青龙、丙丁朱雀、戊勾陈、己腾蛇、庚辛白虎、壬癸玄武，自初爻向上顺排。青龙主喜庆，朱雀主口舌文书，白虎主刑伤，玄武主暗昧。"],
  ["世应是什么", "世爻代表自己，应爻代表对方或所问之事的外境。世应相生多和合，相克多冲突，世旺则我有力，应旺则对方强势。"],
  ["用神与伏神", "与所问之事对应的六亲叫用神，是断卦核心。用神不上卦时，在本宫纯卦同位找它，叫伏神，须待飞神空破或值日才能引出。"],
  ["旺衰空破", "爻支得月建生扶为旺相，受克为休囚死；逢旬空暂虚，逢月破当月无力，临月建日辰则得力。旺衰决定一爻说话算不算数。"],
  ["动变与应期", "老阳老阴为动爻，动则生变卦。看回头生克、进退神判断事态走向；应期常在用神逢值、逢冲、逢合、出空填实之时。"],
];
const EXAMPLE = {
  name: "泽火革",
  rows: [
    { shen: "玄武", qin: "官鬼", najia: "丁未土", yang: false, shiYing: "", moving: false },
    { shen: "白虎", qin: "父母", najia: "丁酉金", yang: true, shiYing: "", moving: false },
    { shen: "腾蛇", qin: "兄弟", najia: "丁亥水", yang: true, shiYing: "世", moving: true },
    { shen: "勾陈", qin: "兄弟", najia: "己亥水", yang: true, shiYing: "", moving: false },
    { shen: "朱雀", qin: "官鬼", najia: "己丑土", yang: false, shiYing: "", moving: false },
    { shen: "青龙", qin: "子孙", najia: "己卯木", yang: true, shiYing: "应", moving: false },
  ],
};


/* ---------- 用神/原忌仇/应期候选（确定性，与服务端同规则） ---------- */
const BR12 = ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"];
const LIUHE_B: Record<string,string> = {子:"丑",丑:"子",寅:"亥",亥:"寅",卯:"戌",戌:"卯",辰:"酉",酉:"辰",巳:"申",申:"巳",午:"未",未:"午"};
const GEN5 = ["木","火","土","金","水"];
const genEl = (a:string,b:string)=>(GEN5.indexOf(a)+1)%5===GEN5.indexOf(b);
const keEl = (a:string,b:string)=>(GEN5.indexOf(a)+2)%5===GEN5.indexOf(b);
const TOMB_B: Record<string,string> = {木:"未",火:"戌",金:"丑",水:"辰",土:"辰"};
interface Analysis { label:string; desc:string; yuan:string[]; ji:string[]; chou:string[]; yingqi:{branch:string;rule:string;reason:string}[] }
function analyzeClient(chart: Chart, category: string): Analysis {
  const want: Record<string,{qin:string;label:string}> = {
    事业:{qin:"官鬼",label:"官鬼爻（职位功名）"}, 财运:{qin:"妻财",label:"妻财爻（所求之财）"},
    健康:{qin:"官鬼",label:"官鬼爻（病症，子孙为药）"}, 感情:{qin:"",label:"应爻（对方，兼看妻财/官鬼）"},
    出行:{qin:"",label:"世爻（出行者本人）"}, 其他:{qin:"",label:"世爻（问事者本人）"},
  };
  const w = want[category] ?? want["其他"]!;
  let cands = w.qin ? chart.lines.filter(l=>l.liuqin===w.qin)
    : chart.lines.filter(l=>l.pos===(category==="感情"?chart.ying:chart.shi));
  const score=(l:Chart["lines"][number])=>(l.moving?4:0)+(l.wangShuai==="旺"?3:l.wangShuai==="相"?2:0)
    +(l.states.includes("旬空")||l.states.includes("月破")?-2:0)+(l.shiYing?1:0);
  const primary=[...cands].sort((a,b)=>score(b)-score(a))[0]??null;
  let desc="", yBranch="", yEl="";
  if(primary){ yBranch=primary.branch; yEl=primary.element;
    desc=`${POS[primary.pos-1]} ${primary.liuqin} ${primary.najia}${primary.element}（${primary.wangShuai}${primary.moving?"·动":"·静"}${primary.states.length?"·"+primary.states.join("/"):""}）${cands.length>1?`，用神${cands.length}现按动/旺/不空破取此爻`:""}`;
  } else {
    const fu=chart.lines.find(l=>l.fushen?.startsWith(w.qin));
    if(fu?.fushen){ const m=fu.fushen.match(/([子丑寅卯辰巳午未申酉戌亥])([金木水火土])/);
      yBranch=m?.[1]??""; yEl=m?.[2]??"";
      desc=`${w.qin}不上卦，伏于${POS[fu.pos-1]}之下（${fu.fushen}），须待飞神空破或值日引出`;
    } else desc=`${w.qin}不上卦且伏神未明，以日月为用参看`;
  }
  const yuan:string[]=[],ji:string[]=[],chou:string[]=[];
  for(const l of chart.lines){
    if(primary&&l.pos===primary.pos) continue;
    if(!yEl||l.element===yEl) continue;
    const tag=`${POS[l.pos-1]}${l.liuqin}${l.najia}${l.element}${l.moving?"动":""}`;
    if(genEl(l.element,yEl)) yuan.push(tag);
    else if(keEl(l.element,yEl)) ji.push(tag);
    else if(!genEl(yEl,l.element)) chou.push(tag);
  }
  const yingqi:Analysis["yingqi"]=[];
  const chongB=(b:string)=>BR12[(BR12.indexOf(b)+6)%12]??"";
  const add=(branch:string,rule:string,reason:string)=>{
    if(branch&&!yingqi.some(y=>y.branch===branch&&y.rule===rule)) yingqi.push({branch,rule,reason}); };
  if(primary){
    const b=primary.branch,t=`用神${primary.liuqin}${primary.najia}`;
    const wang=primary.wangShuai==="旺"||primary.wangShuai==="相";
    if(primary.states.includes("旬空")){ add(b,"出空填实",`${t}逢旬空，待${b}日/月出空应事`);
      add(chongB(b),"冲空",`${t}空逢${chongB(b)}冲，冲空则实`); }
    if(primary.states.includes("月破")){ add(LIUHE_B[b]??"","破而逢合",`${t}月破，待${LIUHE_B[b]}合之或出月`);
      add(b,"实破逢值",`${t}月破，逢${b}值日实破`); }
    if(!primary.moving&&wang) add(chongB(b),"静旺逢冲",`${t}静而旺相，逢${chongB(b)}冲起应事`);
    if(!primary.moving&&!wang) add(b,"静衰逢值",`${t}静而休囚，逢${b}值日/得生扶应事`);
    if(primary.moving){ add(LIUHE_B[b]??"","动而逢合",`${t}发动，逢${LIUHE_B[b]}合住应事`);
      add(b,"动而逢值",`${t}发动，逢${b}值日应事`); }
    const tomb=TOMB_B[primary.element]??"";
    if(primary.states.some(x=>x.includes("墓"))&&tomb)
      add(chongB(tomb),"入墓逢冲",`${t}入${tomb}墓，待${chongB(tomb)}冲开墓库`);
  } else if(yBranch){
    add(yBranch,"伏神逢值",`伏神${yBranch}值日引出`);
    add(chongB(yBranch),"冲飞露伏",`逢${chongB(yBranch)}冲飞神，伏神得露`);
  }
  for(const l of chart.lines){
    if(!l.moving||(primary&&l.pos===primary.pos)) continue;
    const t=`${POS[l.pos-1]}动爻${l.liuqin}${l.najia}`;
    add(LIUHE_B[l.branch]??"","动爻逢合",`${t}逢${LIUHE_B[l.branch]}合，事态落定`);
    if(l.states.includes("旬空")) add(l.branch,"动而化空出空",`${t}旬空，待${l.branch}出空`);
    if(l.changed&&chart.pillars.xunKong.includes(l.changed.najia.slice(1)))
      add(l.changed.najia.slice(1),"化空出空",`${t}化空，待${l.changed.najia.slice(1)}出空应事`);
  }
  if(!yingqi.length&&primary) add(primary.branch,"用神逢值",`用神逢${primary.branch}值日/月参看`);
  return {label:w.label,desc,yuan,ji,chou,yingqi:yingqi.slice(0,8)};
}

function YingqiCard({ reading }: { reading: Reading }) {
  const a = analyzeClient(reading.chart, reading.category);
  return (
    <section className="card card-gold fade-up p-3.5" aria-label="用神与应期候选">
      <h3 className="flex items-center gap-2 text-[15px] font-black text-[#43297a]">
        <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-[#f0e6ff] to-[#fde7f1] text-[13px]">◎</span>
        用神 · 原忌仇 · 应期候选
        <span className="text-[11px] font-normal text-[var(--dim)]">确定性规则算定</span>
      </h3>
      <p className="mt-1.5 text-[13px] leading-6">取<b>{a.label}</b>为用神：{a.desc}。</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[12px]">
        <span className="rounded-full bg-[#e7f4ec] px-2 py-0.5 text-[#2e7d5b]">原神 {a.yuan.join("、")||"无"}</span>
        <span className="rounded-full bg-[#fdecec] px-2 py-0.5 text-[#c0392b]">忌神 {a.ji.join("、")||"无"}</span>
        <span className="rounded-full bg-[#fdf3d8] px-2 py-0.5 text-[#8a6a1f]">仇神 {a.chou.join("、")||"无"}</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {a.yingqi.map((y,i)=>(
          <div key={i} className="rounded-2xl bg-[#faf6ff]/90 px-2.5 py-1.5">
            <span className="grad mr-1.5 inline-grid h-6 w-6 place-items-center rounded-full text-[12px] font-bold text-white">{y.branch}</span>
            <b className="text-[12px]">{y.rule}</b>
            <div className="mt-0.5 text-[11px] leading-4 text-[#5b4396]">{y.reason}</div>
          </div>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-[var(--dim)]">应期以候选日支/月支参看：急事应日时、缓事应年月，不换算成具体日期承诺。</p>
    </section>
  );
}

/* 解读与卦盘自动核对 */
function verifyInterpretation(reading: Reading): string[] {
  const it = reading.interpretation; if (!it) return [];
  const text = [it.conclusion,it.trend,it.yongshen,it.wangshuai,it.dongbian,it.shiying,it.yingqi,
    ...it.lines.map(l=>l.text)].join("\n");
  const issues: string[] = [];
  const okNames = new Set([reading.chart.benName, reading.chart.bianName ?? ""]);
  for (const h of HEX64) {
    if (!okNames.has(h.name) && h.name.length>=3 && text.includes(h.name)
      && !text.includes(`不是${h.name}`) && !text.includes(`非${h.name}`))
      issues.push(`正文提到「${h.name}」，与本盘${reading.chart.benName}${reading.chart.bianName?`→${reading.chart.bianName}`:""}不符`);
  }
  const posIdx: Record<string,number> = {初:1,二:2,三:3,四:4,五:5,上:6};
  for (const m of text.matchAll(/世(?:爻)?(?:在|临|居)([初二三四五上])爻/g)) {
    if (posIdx[m[1]??""] !== reading.chart.shi)
      issues.push(`正文说世在${m[1]}爻，卦盘世在${POS[reading.chart.shi-1]}`);
  }
  for (const m of text.matchAll(/应(?:爻)?(?:在|临|居)([初二三四五上])爻/g)) {
    if (posIdx[m[1]??""] !== reading.chart.ying)
      issues.push(`正文说应在${m[1]}爻，卦盘应在${POS[reading.chart.ying-1]}`);
  }

  // 用神核对：正文提到的用神爻位/六亲纳甲与确定性分析比对
  const a = analyzeClient(reading.chart, reading.category);
  const dm = a.desc.match(/^(初爻|二爻|三爻|四爻|五爻|上爻) (父母|兄弟|子孙|妻财|官鬼) ([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])/);
  if (dm) {
    const [, dPos, dQin, dNajia] = dm;
    for (const m of text.matchAll(/用神[^。；\n]{0,24}?(初爻|二爻|三爻|四爻|五爻|上爻)/g)) {
      if (m[1] !== dPos) issues.push(`正文说用神在${m[1]}，卦盘用神在${dPos}${dQin}${dNajia}`);
    }
    for (const m of text.matchAll(/(初爻|二爻|三爻|四爻|五爻|上爻)[^。；\n]{0,16}?为用神/g)) {
      if (m[1] !== dPos) issues.push(`正文以${m[1]}为用神，卦盘用神在${dPos}${dQin}${dNajia}`);
    }
    for (const m of text.matchAll(/用神(?:取|为|是)?\s*(父母|兄弟|子孙|妻财|官鬼)([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])?/g)) {
      if (m[1] !== dQin) issues.push(`正文取${m[1]}为用神，卦盘用神为${dQin}${dNajia}`);
      else if (m[2] && m[2] !== dNajia) issues.push(`正文用神纳甲作${m[1]}${m[2]}，卦盘为${dQin}${dNajia}`);
    }
  }
  return [...new Set(issues)].slice(0,4);
}

/* 《增删卜易》经典卦例研读（要点转述，出处见卡内链接） */
const CLASSIC_CASES: {title:string;question:string;chart:string;duan:string;result:string;lesson:string}[] = [
  { title:"占父近病 · 乾之小畜", question:"辰月戊申日，占父亲近病何日愈（六冲卦，病却甚重）",
    chart:"乾为天变风天小畜；父母三现（戌土世、辰土应、变爻未土），官鬼午火四爻动化未土，妻财寅木二爻。",
    duan:"野鹤：三重父母择旺者用，辰土临月建为用神；申日冲寅木暗动克辰土故病重；午火虽动化未土，午未相合不生辰土，通关被合住；须待丑日冲去未土、午火无合，土灾乃退。",
    result:"果于丑日起床。", lesson:"用神多现择旺；原神被合住则名生实不生；应期在解合之日。" },
  { title:"占父何日回 · 乾之夬", question:"辰月戊子日，占父亲何日归来",
    chart:"乾为天变天泽夬；父母戌土持世发动，化未土。",
    duan:"野鹤：父母持世破而化空，应未日归——父化未土旬空，出空之日到也。",
    result:"应未日归。", lesson:"化空看应期：出空填实之日应事。" },
  { title:"占父近病 · 萃之否", question:"卯月癸酉日，占父亲近病",
    chart:"泽地萃变天地否；父母未土发动化进神戌土，戌值旬空。",
    duan:"野鹤：近病逢空即愈，许次日退灾。",
    result:"果于甲戌出空即愈。", lesson:"近病用神逢空，出空之日愈；化进神逢空亦以出空论。" },
  { title:"占财 · 未济变鼎", question:"巳月丙申日，占求财",
    chart:"火水未济变火风鼎；兄弟午火持世发动，化妻财酉金（忌神临世化财）。",
    duan:"野鹤：忌临世位化出财爻，酉财即于酉日得财。",
    result:"酉日得财。", lesson:"忌神持世本主求财不获，但化出财爻则反主得财，应期在财爻值日。" },
  { title:"占将来有官否 · 兑化讼再占比", question:"亥月己丑日，占将来有官否",
    chart:"兑为泽变天水讼：官鬼巳火动生世、世动化进神，似有官象；但世爻月破无生扶。命再占得水地比，官鬼卯木持世。",
    duan:"野鹤：疑世破无用，何故官动生世，命之再占；再占比卦断曰命若无官，难得官来生世及官星持世。",
    result:"两卦互参定断（书中以再占校验前卦）。", lesson:"用神/世爻月破无根时生扶不起；存疑可再占一卦交叉验证。" },
  { title:"自占病 · 大过之鼎", question:"巳月乙未日，自占病",
    chart:"泽风大过变火风鼎；世爻亥水为用神，未土忌神动克水，酉金原神亦动，忌反生原、原再生用，接续相生；但亥水月破日克。",
    duan:"野鹤：用神无根，元神有力亦难生——如树无根，寒谷不回春。",
    result:"果卒于癸卯日（卯日冲去原神酉金）。", lesson:"用神月破无根时，连环相生也救不起；应期在原神被冲之日。此为古籍病占例，仅作研读。" },
];

/* ---------- 主应用 ---------- */
export function App() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("home");
  const [question, setQuestion] = useState("");
  const [category, setCategory] = useState<string>("事业");
  const [mode, setMode] = useState<Mode>("shake");
  const [phase, setPhase] = useState<"ask" | "shaking" | "manual" | "sign" | "result">("ask");
  const [coins, setCoins] = useState<("zi" | "bei")[]>(["zi", "zi", "zi"]);
  const [flipping, setFlipping] = useState(false);
  const [shaken, setShaken] = useState<number[]>([]);
  const [slowAuto, setSlowAuto] = useState(false);
  const [manual, setManual] = useState<number[]>([7, 7, 7, 7, 7, 7]);
  const [manualAt, setManualAt] = useState("");
  const [signs, setSigns] = useState<{ no: number; value: number }[]>([]);
  const [current, setCurrent] = useState<Reading | null>(null);
  const [notice, setNotice] = useState("");
  const [followQ, setFollowQ] = useState("");
  const [hexQuery, setHexQuery] = useState("");
  const [openHex, setOpenHex] = useState<string | null>(null);
  const [openIntro, setOpenIntro] = useState<number | null>(null);
  const [openCase, setOpenCase] = useState<number | null>(null);
  const [caseQuery, setCaseQuery] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const readings = useQuery({ queryKey: ["readings"], queryFn: () => api.listReadings({ limit: 50 }) });
  const today = useQuery({ queryKey: ["today"], queryFn: () => api.todayInfo({}), staleTime: 60_000 });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["readings"] });

  const create = useMutation({
    mutationFn: (args: { lines: number[]; castAt?: string }) => api.createReading({ question: question.trim(), category: category as "事业", lines: args.lines, ...(args.castAt ? { castAt: args.castAt } : {}) }),
    onSuccess: ({ reading }) => { setCurrent(reading); setPhase("result"); setTab("home"); setSlowAuto(false); invalidate(); window.scrollTo({ top: 0 }); },
    onError: (e) => setNotice(`起卦失败：${e instanceof Error ? e.message : "请重试"}`),
  });
  const interpret = useMutation({
    mutationFn: (args: { id: number; length: "brief" | "medium" | "detailed"; mode: "najia" | "wenzi"; classicText: string }) => api.interpret(args),
    onSuccess: ({ reading }) => { setCurrent(reading); invalidate(); },
    onError: (e) => setNotice(`解读失败：${e instanceof Error ? e.message : "请重试"}，卦盘已存档，可稍后再点解读。`),
  });
  const followUp = useMutation({
    mutationFn: () => api.followUp({ id: current?.id ?? 0, question: followQ.trim() }),
    onSuccess: ({ reading }) => { setCurrent(reading); setFollowQ(""); invalidate(); },
    onError: (e) => setNotice(`追问失败：${e instanceof Error ? e.message : "请重试"}`),
  });
  const setOutcome = useMutation({
    mutationFn: (args: { id: number; outcome: "" | "应验" | "部分应验" | "未应验" | "待验证"; outcomeNote: string }) => api.setOutcome(args),
    onSuccess: ({ reading }) => { setCurrent(reading); invalidate(); setNotice("复盘已记录。"); },
    onError: () => setNotice("复盘保存失败，请重试"),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteReading({ id }),
    onSuccess: () => { setConfirmDelete(null); invalidate(); },
    onError: () => setNotice("删除失败，请重试"),
  });

  const rollOnce = (): { faces: ("zi" | "bei")[]; value: number } => {
    const faces = [0, 1, 2].map(() => (Math.random() < 0.5 ? "bei" : "zi")) as ("zi" | "bei")[];
    const bei = faces.filter((f) => f === "bei").length;
    return { faces, value: bei === 3 ? 9 : bei === 2 ? 8 : bei === 1 ? 7 : 6 };
  };

  const timeLines = (): number[] => {
    // 时间起卦（梅花易数年月日时数）：先天卦序 乾1兑2离3震4巽5坎6艮7坤8
    const now = new Date(Date.now() + 8 * 3600_000);
    const y = now.getUTCFullYear(), mo = now.getUTCMonth() + 1, d = now.getUTCDate(), h = now.getUTCHours();
    const order = ["乾", "兑", "离", "震", "巽", "坎", "艮", "坤"];
    const triOf = (n: number) => TRI.find((t) => t.name === order[(n - 1) % 8]) ?? TRI[0]!;
    const upper = triOf(y + mo + d), lower = triOf(y + mo + d + h);
    const movingPos = ((y + mo + d + h - 1) % 6) + 1;
    const bits = [...lower.lines, ...upper.lines];
    return bits.map((b, i) => (i + 1 === movingPos ? (b ? 9 : 6) : b ? 7 : 8));
  };

  const start = () => {
    if (!question.trim()) { setNotice("先写下你要问的事，再开始摇卦。"); return; }
    setNotice("");
    if (mode === "manual") { setPhase("manual"); return; }
    if (mode === "sign") { setSigns([]); setPhase("sign"); return; }
    if (mode === "auto") { const lines = Array.from({ length: 6 }, () => rollOnce().value); setShaken(lines); create.mutate({ lines }); return; }
    if (mode === "time") { const lines = timeLines(); setShaken(lines); create.mutate({ lines }); return; }
    setShaken([]); setPhase("shaking");
  };

  const shakeOne = () => {
    if (flipping || shaken.length >= 6) return;
    setFlipping(true);
    const { faces, value } = rollOnce();
    timer.current = setTimeout(() => {
      setCoins(faces);
      const next = [...shaken, value];
      setShaken(next);
      setFlipping(false);
      if (next.length === 6) create.mutate({ lines: next });
    }, 880);
  };


  // 拈签起卦（简化实现）：七十二签筒逐爻抽一签不放回，签号 mod 8 定四象
  // 余0老阳动、余1-3少阳、余4-6少阴、余7老阴动（概率同三钱 1/8·3/8·3/8·1/8）
  const drawSign = (count = 1) => {
    if (create.isPending) return;
    const used = new Set(signs.map((x) => x.no));
    const next = [...signs];
    for (let k = 0; k < count && next.length < 6; k++) {
      let no = 1 + Math.floor(Math.random() * 72);
      while (used.has(no)) no = 1 + Math.floor(Math.random() * 72);
      used.add(no);
      const r = no % 8;
      next.push({ no, value: r === 0 ? 9 : r <= 3 ? 7 : r <= 6 ? 8 : 6 });
    }
    setSigns(next);
    if (next.length === 6) create.mutate({ lines: next.map((x) => x.value) });
  };

  useEffect(() => {
    if (phase !== "shaking" || !slowAuto || flipping || shaken.length >= 6 || create.isPending) return;
    const t = setTimeout(shakeOne, 650);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, slowAuto, flipping, shaken.length]);

  const reset = () => {
    if (timer.current) clearTimeout(timer.current);
    setPhase("ask"); setShaken([]); setSigns([]); setCurrent(null); setNotice(""); setSlowAuto(false); setTab("home");
    window.scrollTo({ top: 0 });
  };
  const openReading = (r: Reading) => { setCurrent(r); setPhase("result"); setTab("home"); setNotice(""); window.scrollTo({ top: 0 }); };

  const hexFiltered = useMemo(() => HEX64.filter((h) =>
    !hexQuery.trim() || h.name.includes(hexQuery.trim()) || h.palace.includes(hexQuery.trim())), [hexQuery]);
  const casesFiltered = useMemo(() => (readings.data?.readings ?? []).filter((r) =>
    !caseQuery.trim() || r.question.includes(caseQuery.trim()) || r.chart.benName.includes(caseQuery.trim()) || r.category.includes(caseQuery.trim())), [readings.data, caseQuery]);
  const caseGroups = useMemo(() => {
    const map = new Map<string, Reading[]>();
    for (const r of casesFiltered) {
      const day = r.chart.pillars.dateLabel.slice(0, 10);
      map.set(day, [...(map.get(day) ?? []), r]);
    }
    return [...map.entries()];
  }, [casesFiltered]);

  const MODES: { m: Mode; icon: string; label: string; desc: string }[] = [
    { m: "shake", icon: "🪙", label: "亲手摇卦", desc: "三钱摇六次" },
    { m: "auto", icon: "✦", label: "一键摇卦", desc: "瞬间成卦" },
    { m: "time", icon: "☾", label: "时间起卦", desc: "年月日时数" },
    { m: "manual", icon: "✎", label: "手动录入", desc: "已有卦录入" },
    { m: "sign", icon: "🎋", label: "拈签起卦", desc: "七十二签" },
  ];

  return (
    <div className="relative min-h-screen overflow-x-clip text-[var(--text)]"
      style={{ background: "linear-gradient(180deg,#a98fe6 0%,#cdb1f0 22%,#f2cfe9 48%,#fdeef6 74%,#f3eafd 100%)" }}>
      <SafeAreaTopScrim backgroundColor="#a98fe6" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[480px] overflow-hidden">
        {[[6, 26], [18, 74], [32, 20], [48, 56], [62, 26], [76, 84], [90, 36], [12, 140], [70, 160], [42, 116], [85, 150], [26, 190]].map(([x, y], i) => (
          <span key={i} className="star absolute text-white" style={{ left: `${x}%`, top: y, fontSize: i % 3 ? 11 : 17, animationDelay: `${i * 0.32}s` }}>✦</span>
        ))}
        <div className="bagua-spin absolute -right-14 -top-10 grid h-56 w-56 place-items-center rounded-full border border-white/35 text-[26px] text-white/45">
          <span className="absolute inset-4 rounded-full border border-dashed border-white/30" />
          <span className="absolute left-1/2 top-2 -translate-x-1/2">☰</span>
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2">☷</span>
          <span className="absolute left-3 top-1/2 -translate-y-1/2">☵</span>
          <span className="absolute right-3 top-1/2 -translate-y-1/2">☲</span>
          <span className="text-4xl text-white/55">☯</span>
        </div>
        <div className="absolute right-24 top-5 text-4xl text-[#fff7d6] drop-shadow-[0_0_16px_rgba(255,240,180,.95)]">☾</div>
        <div className="absolute -left-16 top-60 h-28 w-72 rounded-full bg-white/35 blur-2xl" />
        <div className="absolute -right-10 top-72 h-24 w-64 rounded-full bg-white/40 blur-2xl" />
        <div className="absolute left-1/3 top-96 h-20 w-80 rounded-full bg-[#f9c8e0]/40 blur-2xl" />
      </div>

      <main className="relative mx-auto w-full max-w-xl px-3 pb-28 pt-safe">
        <header className="pb-1.5 pt-2">
          <div className="flex items-center gap-3 text-[13px] tracking-[0.5em] text-[#4c3485]">
            <span className="h-px w-9 bg-gradient-to-r from-transparent to-[#c9a24b]" />LIUYAO<span className="h-px w-9 bg-gradient-to-r from-[#c9a24b] to-transparent" />
          </div>
          <h1 className="serif title-gold mt-1 text-[34px] font-black leading-tight">六爻预测</h1>
          <div className="flex items-center gap-3 text-[13px] tracking-[0.22em] text-[13px] text-[#4c3485]">
            <span className="h-px w-7 bg-[#c9a24b]/70" />一事一卦 · 纳甲断卦<span className="h-px w-7 bg-[#c9a24b]/70" />
          </div>
        </header>

        {notice && <p role="status" className="fade-up mb-3 rounded-2xl bg-white/90 px-4 py-3 text-sm text-[#a03a5e] shadow">{notice}</p>}

        {tab === "home" && phase === "ask" && (<>
          {today.data && (
            <section className="card card-gold fade-up mb-2.5 flex items-center gap-2.5 px-3.5 py-2.5" aria-label="今日干支">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#7c5cd6] to-[#f28bb4] text-[17px] text-white shadow-lg">☾</div>
              <div className="min-w-0 flex-1">
                <div className="serif text-[15px] font-black text-[#43297a]">
                  {today.data.pillars.year}年 {today.data.pillars.month}月 {today.data.pillars.day}日 {today.data.pillars.hour}时
                </div>
                <div className="mt-0.5 flex flex-wrap gap-1.5 text-[12px]">
                  <span className="rounded-full bg-[#efe4ff] px-2 py-px">月建 {today.data.pillars.monthBranch}</span>
                  <span className="rounded-full bg-[#efe4ff] px-2 py-px">日辰 {today.data.pillars.dayBranch}</span>
                  <span className="rounded-full bg-[#fde7f1] px-2 py-px text-[#b03a6e]">旬空 {today.data.pillars.xunKong.join("")}</span>
                  <span className="rounded-full bg-[#fdf3d8] px-2 py-px text-[#8a6a1f]">宜静心 · 忌一事多占</span>
                </div>
              </div>
            </section>
          )}

          <section className="card card-gold corner fade-up p-3.5">
            <label htmlFor="question" className="sr-only">写下你要问的事</label>
            <div className="rounded-3xl border border-[#d9c8f5] bg-white/95 px-4 py-3 shadow-inner">
              <div className="flex gap-2">
                <span aria-hidden className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#f0e6ff] to-[#fde7f1] text-lg">🪶</span>
                <textarea id="question" {...FIELDS.createReading.question} value={question} rows={2}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={"写下你要问的事\n例如：这份工作适合我长期发展吗？"}
                  className="w-full resize-none bg-transparent text-[13px] leading-7 outline-none placeholder:text-[#a58cc9]" />
              </div>
              <div className="flex items-center justify-between text-[13px] text-[var(--dim)]">
                <span>问得越具体，断得越准</span><span>{question.length} / 120 ✦</span>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-5 gap-1.5" role="group" aria-label="问题类别">
              {CATEGORIES.map((c) => (
                <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}
                  className={`min-h-[40px] whitespace-nowrap rounded-full px-1 py-2 text-[13px] font-medium transition ${category === c ? "grad text-white shadow-lg shadow-purple-300 ring-2 ring-white" : "bg-[#f3eafd] text-[#5b4396]"}`}>
                  <span aria-hidden className="mr-1">{CAT_ICON[c]}</span>{c}
                </button>
              ))}
            </div>

            <div className="relative mt-1 flex h-44 items-center justify-center">
              <div aria-hidden className="absolute h-20 w-52 rounded-[50%] border border-dashed border-[#b794e8]/70" />
              <div aria-hidden className="absolute h-16 w-40 rounded-[50%] border border-[#e6d29a]/70" />
              <div aria-hidden className="absolute bottom-2 h-14 w-80 rounded-full bg-white/50 blur-xl" />
              <div className="relative -mr-4 mt-10"><Coin face="zi" size={54} float rotate={-8} /></div>
              <div className="relative z-10 -mt-8"><Coin face="zi" size={68} float rotate={5} /></div>
              <div className="relative -ml-4 mt-12"><Coin face="zi" size={54} float rotate={10} /></div>
            </div>

            <button type="button" onClick={start} disabled={create.isPending}
              className="grad btn-glow mx-auto flex w-[88%] items-center justify-center gap-2 rounded-full py-3 text-[17px] font-bold tracking-widest text-white ring-2 ring-white/70 transition active:scale-[0.98] disabled:opacity-60">
              <span aria-hidden>🪙</span>{create.isPending ? "排盘中…" : mode === "manual" ? "录入卦象" : mode === "time" ? "以时起卦" : mode === "sign" ? "开始拈签" : "开始摇卦"}<span aria-hidden>✦ ›</span>
            </button>
            <p className="mt-3 text-center text-[13px] tracking-[0.25em] text-[var(--dim)]">· 心诚则灵 · 静心默念所问之事 ·</p>

            <div className="mt-3 grid grid-cols-5 gap-1.5" role="group" aria-label="起卦方式">
              {MODES.map(({ m, icon, label, desc }) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                  className={`min-h-[64px] rounded-2xl px-0.5 py-2 text-center transition ${mode === m ? "bg-gradient-to-b from-[#7c5cd6] to-[#c05a9e] text-white shadow-lg shadow-purple-300" : "bg-white/75 text-[#5b4396] ring-1 ring-[#e3d5f7]"}`}>
                  <span aria-hidden className="block text-[17px] leading-5">{icon}</span>
                  <span className="block whitespace-nowrap text-[13px] font-bold">{label}</span>
                  <span className={`block whitespace-nowrap text-[11px] ${mode === m ? "text-white/85" : "text-[var(--dim)]"}`}>{desc}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="card card-gold corner fade-up mt-4 p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-[#f0e6ff] to-[#fde7f1] text-[#8a5cd6]">☰</span>示例卦象
              </h2>
              <button type="button" onClick={() => { setTab("hex"); setHexQuery("革"); setOpenHex("泽火革"); }}
                className="rounded-full bg-[#f3eafd] px-3 py-1 text-sm text-[#6d4fc4]">泽火革 ›</button>
            </div>
            <div className="grid grid-cols-[40px_86px_1fr_30px_30px] gap-1 border-b border-[#d9c48a]/60 pb-1.5 text-center text-[12px] tracking-widest text-[var(--dim)]">
              <span>六神</span><span>六亲 · 纳甲</span><span>卦形</span><span>世应</span><span>动</span>
            </div>
            {EXAMPLE.rows.map((r, i) => (
              <div key={i} className="grid grid-cols-[40px_86px_1fr_30px_30px] items-center gap-1 border-b border-[var(--border)]/40 py-2">
                <span className="text-center text-[13px] font-medium" style={{ color: SHEN_COLOR[r.shen] }}>{r.shen}</span>
                <span className="flex items-center justify-center gap-1 text-[13px]"><b>{r.qin}</b>
                  <span className={`rounded-md border px-1 py-px text-[12px] font-semibold ${EL_STYLE[r.najia.slice(-1)] ?? ""}`}>{r.najia}</span></span>
                <div className="px-1.5"><YaoLine yang={r.yang} moving={r.moving} /></div>
                <span className="grid place-items-center">{r.shiYing && <span className="grad grid h-7 w-7 place-items-center rounded-full text-[13px] font-bold text-white shadow ring-2 ring-white">{r.shiYing}</span>}</span>
                <span className="grid place-items-center">{r.moving && <span className="grid h-7 w-7 place-items-center rounded-full bg-[#e5484d] text-[13px] font-bold text-white shadow ring-2 ring-white">○</span>}</span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-3 text-sm text-[var(--dim)]">
              <span>本卦 · 泽火革 · 坎宫四世 · 世在四爻</span>
              <button type="button" className="font-medium text-[#6d4fc4]" onClick={() => { setTab("hex"); setHexQuery("革"); setOpenHex("泽火革"); }}>查看详解 ›</button>
            </div>
          </section>
        </>)}

        {tab === "home" && phase === "shaking" && (
          <section className="card card-gold corner fade-up p-3.5 text-center">
            <div className="text-[12px] tracking-[0.4em] text-[var(--dim)]">摇 卦 舞 台</div>
            <h2 className="serif mt-1 text-[17px] font-black text-[#43297a]">静心默念：{question}</h2>
            <p className="mt-1 text-sm text-[var(--dim)]">三枚铜钱摇六次，自初爻至上爻成卦</p>
            <div className="mt-3 flex items-center justify-center gap-2" aria-label={`已摇 ${shaken.length} 爻`}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <span key={i} className={`grid h-8 w-8 place-items-center rounded-full text-[12px] font-bold transition ${i < shaken.length ? "grad text-white shadow" : i === shaken.length ? "bg-[#fde7f1] text-[#b03a6e] ring-2 ring-[#f28bb4]" : "bg-[#f3eafd] text-[#a58cc9]"}`}>
                  {["初", "二", "三", "四", "五", "上"][i]}
                </span>
              ))}
            </div>
            <div className="relative mx-auto mt-4 flex h-40 items-center justify-center gap-3">
              <div aria-hidden className="absolute h-32 w-72 rounded-[50%] border border-dashed border-[#b794e8]/70" />
              <div aria-hidden className="absolute bottom-0 h-12 w-72 rounded-full bg-white/60 blur-xl" />
              {coins.map((f, i) => <Coin key={i} face={f} size={94} flipping={flipping} rotate={[-6, 4, 9][i]} />)}
            </div>
            <p className="min-h-6 text-[13px] font-medium text-[#6d4fc4]" role="status">
              {flipping ? "铜钱翻滚中…" : shaken.length ? `第 ${shaken.length} 爻：${VALUE_NAME[shaken[shaken.length - 1] ?? 7]}（${coins.filter((c) => c === "bei").length} 背 ${coins.filter((c) => c === "zi").length} 字）` : "点下面按钮，投出初爻"}
            </p>
            <div className="mx-auto mt-4 w-64 space-y-2.5">
              {[5, 4, 3, 2, 1, 0].map((i) => (
                <div key={i} className={`flex items-center gap-3 rounded-xl px-2 py-1 ${i === shaken.length ? "bg-[#fdf0f6] ring-1 ring-[#f3b8d4]" : ""}`}>
                  <span className="w-9 text-right text-[13px] text-[var(--dim)]">{POS[i]}</span>
                  <div className="flex-1">
                    {shaken[i] !== undefined
                      ? <YaoLine yang={shaken[i] === 7 || shaken[i] === 9} moving={shaken[i] === 6 || shaken[i] === 9} />
                      : <div className="h-[8px] rounded-full bg-[#e3d5f7]" />}
                  </div>
                  <span className="w-16 text-left text-[12px] text-[var(--dim)]">{shaken[i] !== undefined ? VALUE_NAME[shaken[i] ?? 7] : i === shaken.length ? "← 待投" : ""}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-center gap-2" role="group" aria-label="摇卦节奏">
              <button type="button" aria-pressed={!slowAuto} onClick={() => setSlowAuto(false)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-medium ${!slowAuto ? "bg-[#6d4fc4] text-white" : "bg-[#efe7fd] text-[#6d4fc4]"}`}>逐爻亲投</button>
              <button type="button" aria-pressed={slowAuto} onClick={() => setSlowAuto(true)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-medium ${slowAuto ? "bg-[#6d4fc4] text-white" : "bg-[#efe7fd] text-[#6d4fc4]"}`}>慢摇自动</button>
            </div>
            <button type="button" onClick={shakeOne} disabled={flipping || create.isPending || shaken.length >= 6}
              className="grad btn-glow mx-auto mt-4 flex w-[88%] items-center justify-center gap-2 rounded-full py-3 text-[17px] font-bold tracking-widest text-white ring-2 ring-white/70 active:scale-[0.98] disabled:opacity-60">
              {create.isPending ? "成卦排盘中…" : shaken.length >= 6 ? "已成卦" : `🪙 投第 ${shaken.length + 1} 爻`}
            </button>
            <button type="button" onClick={reset} className="mt-3 text-sm text-[var(--dim)] underline">放弃重来</button>
            <p className="mt-3 text-[12px] leading-5 text-[var(--dim)]">三背老阳动 ○ · 三字老阴动 × · 一背二字少阳 · 二背一字少阴</p>
          </section>
        )}


        {tab === "home" && phase === "sign" && (
          <section className="card card-gold corner fade-up p-3.5 text-center">
            <div className="text-[11px] tracking-[0.4em] text-[var(--dim)]">拈 签 起 卦</div>
            <h2 className="serif mt-1 text-[17px] font-black text-[#43297a]">静心默念：{question}</h2>
            <p className="mx-auto mt-1 max-w-sm text-[12px] leading-5 text-[var(--dim)]">
              七十二签筒逐爻抽一签（不放回），自初爻至上爻。签号除八取余定四象：余0老阳动、余1–3少阳、余4–6少阴、余7老阴动，概率与三钱相同。此为拈签法的简化实现。
            </p>
            <div aria-hidden className="relative mx-auto mt-3 h-28 w-40">
              <div className="absolute bottom-0 left-1/2 h-20 w-32 -translate-x-1/2 rounded-b-[28px] rounded-t-lg bg-gradient-to-b from-[#b06fd6] to-[#7c5cd6] shadow-lg shadow-purple-300/60 ring-2 ring-white/70" />
              <div className="absolute bottom-[74px] left-1/2 flex -translate-x-1/2 items-end gap-1">
                {[-14,-7,0,7,14].map((r,i)=>(
                  <span key={i} className="block w-3.5 rounded-t bg-gradient-to-b from-[#fbe9b8] to-[#d9a94f] shadow"
                    style={{height:44+((i*13)%22),transform:`rotate(${r}deg)`}} />
                ))}
              </div>
              <span className="serif absolute bottom-5 left-1/2 -translate-x-1/2 text-[15px] font-black tracking-[0.3em] text-white">签筒</span>
            </div>
            <div className="mx-auto mt-3 w-64 space-y-2">
              {[5,4,3,2,1,0].map((i)=>(
                <div key={i} className={`flex items-center gap-2.5 rounded-xl px-2 py-1 ${i===signs.length?"bg-[#fdf0f6] ring-1 ring-[#f3b8d4]":""}`}>
                  <span className="w-9 text-right text-[12px] text-[var(--dim)]">{POS[i]}</span>
                  <div className="flex-1">
                    {signs[i] ? <YaoLine yang={signs[i].value===7||signs[i].value===9} moving={signs[i].value===6||signs[i].value===9} />
                      : <div className="h-[8px] rounded-full bg-[#e3d5f7]" />}
                  </div>
                  <span className="w-24 text-left text-[11px] text-[var(--dim)]">
                    {signs[i] ? `第${signs[i].no}签 · ${VALUE_NAME[signs[i].value]}` : i===signs.length ? "← 待抽" : ""}
                  </span>
                </div>
              ))}
            </div>
            <button type="button" onClick={()=>drawSign(1)} disabled={create.isPending||signs.length>=6}
              className="grad btn-glow mx-auto mt-4 flex min-h-[48px] w-[88%] items-center justify-center gap-2 rounded-full py-3 text-[17px] font-bold tracking-widest text-white ring-2 ring-white/70 active:scale-[0.98] disabled:opacity-60">
              {create.isPending ? "成卦排盘中…" : signs.length>=6 ? "已成卦" : `🎋 抽第 ${signs.length+1} 签`}
            </button>
            <div className="mt-2 flex items-center justify-center gap-4 text-[13px]">
              <button type="button" onClick={()=>drawSign(6)} disabled={create.isPending||signs.length>=6} className="font-medium text-[#6d4fc4] underline">一键抽满六签</button>
              <button type="button" onClick={reset} className="text-[var(--dim)] underline">放弃重来</button>
            </div>
          </section>
        )}

        {tab === "home" && phase === "manual" && (
          <section className="card card-gold corner fade-up p-3.5">
            <h2 className="serif text-[17px] font-black text-[#43297a]">手动录入已有卦</h2>
            <p className="mt-1 text-sm text-[var(--dim)]">逐爻选择（自上爻至初爻排列）。已有卦请选原起卦时间，干支月建日辰按当时装卦；不选则按现在。</p>
            <div className="mt-3 rounded-3xl border border-[#d9c8f5] bg-white/95 px-4 py-3 shadow-inner">
              <label htmlFor="manual-at" className="text-[13px] font-semibold text-[#5b4396]">原起卦时间（北京时间，可选）</label>
              <div className="mt-1.5 flex items-center gap-2">
                <input id="manual-at" type="datetime-local" value={manualAt}
                  onChange={(e) => setManualAt(e.target.value)}
                  className="min-w-0 flex-1 rounded-full bg-[#f6efff] px-3 py-2 text-[13px] text-[#43297a] outline-none ring-1 ring-[#d9c8f5]" />
                {manualAt && (
                  <button type="button" onClick={() => setManualAt("")}
                    className="shrink-0 rounded-full bg-[#f3eafd] px-3 py-2 text-[12px] font-medium text-[#6d4fc4]">用现在</button>
                )}
              </div>
              <p className="mt-1.5 text-[12px] text-[var(--dim)]">{manualAt ? `将按 ${manualAt.replace("T", " ")}（北京时间）装卦，23 时后按晚子时换日。` : "未选时间：将按现在北京时间装卦。"}</p>
            </div>
            <div className="mt-4 space-y-2.5">
              {[5, 4, 3, 2, 1, 0].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="w-9 shrink-0 text-sm text-[var(--dim)]">{POS[i]}</span>
                  <div className="w-20 shrink-0"><YaoLine yang={manual[i] === 7 || manual[i] === 9} moving={manual[i] === 6 || manual[i] === 9} /></div>
                  <div className="flex flex-1 flex-wrap gap-1.5" role="group" aria-label={`${POS[i]}爻值`}>
                    {[9, 7, 8, 6].map((v) => (
                      <button key={v} type="button" aria-pressed={manual[i] === v}
                        onClick={() => setManual(manual.map((m, j) => (j === i ? v : m)))}
                        className={`rounded-full px-2.5 py-1 text-[12px] ${manual[i] === v ? "grad text-white shadow" : "bg-[#f3eafd] text-[#6d4fc4]"}`}>
                        {v} {VALUE_NAME[v]?.replace(" · 动", "动")}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <button type="button" disabled={create.isPending}
              onClick={() => create.mutate({ lines: manual, ...(manualAt ? { castAt: `${manualAt.length === 16 ? `${manualAt}:00` : manualAt}+08:00` } : {}) })}
              className="grad btn-glow mx-auto mt-6 flex w-[88%] items-center justify-center rounded-full py-3 text-[17px] font-bold tracking-widest text-white ring-2 ring-white/70 disabled:opacity-60">
              {create.isPending ? "排盘中…" : "装卦排盘"}
            </button>
            <button type="button" onClick={reset} className="mt-3 block w-full text-center text-sm text-[var(--dim)] underline">返回</button>
          </section>
        )}

        {tab === "home" && phase === "result" && current && (
          <ResultView key={current.id} reading={current} busy={interpret.isPending} followBusy={followUp.isPending}
            outcomeBusy={setOutcome.isPending}
            followQ={followQ} setFollowQ={setFollowQ}
            onInterpret={(length, mode, classicText) => interpret.mutate({ id: current.id, length, mode, classicText })}
            onFollow={() => { if (followQ.trim()) followUp.mutate(); }}
            onOutcome={(outcome, outcomeNote) => setOutcome.mutate({ id: current.id, outcome, outcomeNote })}
            onAgain={reset} onNotice={setNotice} />
        )}

        {tab === "cases" && (
          <section className="fade-up">
            <h2 className="serif mb-1 text-[20px] font-black text-[#43297a]">卦例存档</h2>
            <p className="mb-3 text-sm text-[#5b4396]">共 {readings.data?.readings.length ?? 0} 卦 · 点开回看全盘、解读与复盘</p>
            <label htmlFor="case-search" className="sr-only">搜索卦例</label>
            <input id="case-search" value={caseQuery} onChange={(e) => setCaseQuery(e.target.value)}
              placeholder="🔍 搜问题 / 卦名 / 类别"
              className="card card-gold mb-3 w-full px-4 py-3 text-[13px] outline-none placeholder:text-[#a58cc9]" />
            {readings.isPending && <p className="text-sm text-[var(--dim)]">加载中…</p>}
            {readings.error && <p className="card p-4 text-sm">卦例加载失败，请稍后重试。</p>}
            {readings.data && casesFiltered.length === 0 && (
              <div className="card card-gold corner p-4 text-center">
                <div className="flex justify-center"><Coin face="zi" size={72} float /></div>
                <p className="mt-3 text-[13px] font-medium">{caseQuery ? "没有匹配的卦例" : "还没有卦例"}</p>
                <p className="mt-1 text-sm text-[var(--dim)]">{caseQuery ? "换个关键词试试。" : "起一卦后会自动存档到这里，可随时回看。"}</p>
                {!caseQuery && <button type="button" onClick={() => setTab("home")} className="grad mt-4 rounded-full px-6 py-2.5 font-bold text-white shadow">去起卦</button>}
              </div>
            )}
            {caseGroups.map(([day, list]) => (
              <div key={day} className="mb-4">
                <div className="mb-2 flex items-center gap-3 text-[13px] font-semibold tracking-widest text-[#5b4396]">
                  <span className="h-px flex-1 bg-[#c9a24b]/50" />{day}<span className="h-px flex-1 bg-[#c9a24b]/50" />
                </div>
                <div className="space-y-2.5">
                  {list.map((r) => (
                    <article key={r.id} className="card card-gold p-3.5">
                      <button type="button" onClick={() => openReading(r)} className="block w-full text-left" aria-label={`查看卦例：${r.question}`}>
                        <div className="flex items-start gap-3">
                          <div className="shrink-0 rounded-2xl bg-gradient-to-b from-[#f6efff] to-[#fdf0f6] px-2.5 py-2">
                            <MiniHex lines={r.lines} size={42} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold leading-6">{r.question}</div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px]">
                              <span className="rounded-full bg-[#efe4ff] px-2 py-px text-[#6d4fc4]">{CAT_ICON[r.category] ?? "✦"} {r.category}</span>
                              <span className="text-[var(--dim)]">{r.chart.pillars.dateLabel}</span>
                              {r.outcome && <span className={`rounded-full px-2 py-px font-medium ${r.outcome === "应验" ? "bg-[#e7f4ec] text-[#2e7d5b]" : r.outcome === "未应验" ? "bg-[#fdecec] text-[#c0392b]" : "bg-[#fdf3d8] text-[#8a6a1f]"}`}>{r.outcome}</span>}
                            </div>
                            {r.interpretation
                              ? <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-[#5b4396]">{r.interpretation.conclusion}</p>
                              : <p className="mt-1.5 text-sm text-[var(--dim)]">尚未解读，点开查看卦盘并生成 AI 解读 ›</p>}
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="serif text-[15px] font-black text-[#6d4fc4]">{r.chart.benName}</div>
                            <div className="text-[12px] text-[var(--dim)]">{r.chart.bianName ? `变 ${r.chart.bianName}` : "静卦"}</div>
                            <div className="text-[12px] text-[var(--dim)]">{r.chart.palace}·{r.chart.stage}</div>
                          </div>
                        </div>
                      </button>
                      {confirmDelete === r.id ? (
                        <div className="mt-3 flex items-center gap-2 text-sm">
                          <span>确定删除这一卦？</span>
                          <button type="button" onClick={() => remove.mutate(r.id)} className="rounded-full bg-[#e5484d] px-4 py-1.5 font-bold text-white">删除</button>
                          <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-full bg-[#f3eafd] px-4 py-1.5 text-[#6d4fc4]">取消</button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => setConfirmDelete(r.id)} className="mt-2 text-[13px] text-[var(--dim)] underline">删除</button>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {tab === "hex" && (
          <section className="fade-up">
            <h2 className="serif mb-1 text-[20px] font-black text-[#43297a]">六十四卦速查</h2>
            <p className="mb-3 text-sm text-[#5b4396]">按京房八宫分组，点卦名看卦辞、爻辞、世应与纳甲。</p>
            <label htmlFor="hex-search" className="sr-only">搜索卦名或宫位</label>
            <input id="hex-search" value={hexQuery} onChange={(e) => setHexQuery(e.target.value)}
              placeholder="🔍 搜卦名 / 宫位，如：革、乾宫"
              className="card card-gold mb-3 w-full px-4 py-3 text-[13px] outline-none placeholder:text-[#a58cc9]" />
            {hexFiltered.length === 0 && <p className="card p-4 text-sm">没有匹配的卦，换个关键词试试。</p>}
            {TRI.map((t) => {
              const group = hexFiltered.filter((h) => h.palace === `${t.name}宫`);
              if (!group.length) return null;
              return (
                <div key={t.name} className="mb-4">
                  <div className="mb-2 flex items-center gap-2">
                    <span aria-hidden className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-[#7c5cd6] to-[#f28bb4] text-lg text-white shadow">{t.sym}</span>
                    <h3 className="serif text-[16px] font-black text-[#43297a]">{t.name}宫</h3>
                    <span className={`rounded-md border px-1.5 py-px text-[12px] font-semibold ${EL_STYLE[t.el]}`}>属{t.el}</span>
                    <span className="gold-line flex-1" />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {group.map((h) => {
                      const classic = CLASSICS[h.lines.join("")];
                      const open = openHex === h.name;
                      return (
                        <div key={h.name} className={`card p-3 ${open ? "card-gold col-span-2" : ""}`}>
                          <button type="button" className="block w-full text-left" aria-expanded={open}
                            aria-label={`${h.name}详情`} onClick={() => setOpenHex(open ? null : h.name)}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="serif text-[15px] font-black">{h.name}</span>
                              <span className="rounded-full bg-[#f3eafd] px-2 py-0.5 text-[11px] text-[#6d4fc4]">{h.stage}</span>
                            </div>
                            <div className="mt-2 flex items-end justify-between">
                              <MiniHex lines={h.lines} size={52} />
                              <span className="text-[12px] text-[var(--dim)]">世{h.shi}爻<br />上{TRI[h.upper]?.name}下{TRI[h.lower]?.name}</span>
                            </div>
                          </button>
                          {open && classic && (
                            <div className="fade-up mt-3 border-t border-[#e6d29a]/60 pt-3">
                              <p className="serif text-[13px] leading-7"><b>卦辞：</b>{classic.judgment}</p>
                              <div className="mt-2 space-y-1">
                                {[...classic.lines].reverse().map((ln, i) => (
                                  <p key={i} className="serif text-[13px] leading-6 text-[#5b4396]">{ln}</p>
                                ))}
                              </div>
                              <div className="mt-2.5 flex flex-wrap gap-1.5 text-[12px]">
                                <span className="rounded-full bg-[#efe4ff] px-2 py-0.5">{h.palace}属{h.palaceEl} · {h.stage} · 世{h.shi}应{h.shi > 3 ? h.shi - 3 : h.shi + 3}</span>
                                {[...hexNajia(h)].reverse().map((n, i) => (
                                  <span key={i} className={`rounded-md border px-1.5 py-px font-medium ${EL_STYLE[n.slice(-1)] ?? ""}`}>{["上", "五", "四", "三", "二", "初"][i]} {n}</span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <h3 className="serif mb-2 mt-6 text-[17px] font-black text-[#43297a]">入门资料</h3>
            <div className="space-y-2.5">
              {INTRO.map(([title, body], i) => (
                <div key={title} className="card card-gold p-3.5">
                  <button type="button" className="flex w-full items-center justify-between text-left" aria-expanded={openIntro === i}
                    onClick={() => setOpenIntro(openIntro === i ? null : i)}>
                    <span className="font-bold"><span aria-hidden className="mr-2 text-[#c05a9e]">✦</span>{title}</span>
                    <span aria-hidden className="text-[#6d4fc4]">{openIntro === i ? "−" : "＋"}</span>
                  </button>
                  {openIntro === i && <p className="fade-up mt-2 text-sm leading-7 text-[#5b4396]">{body}</p>}
                </div>
              ))}
            </div>
            <h3 className="serif mb-1 mt-5 text-[17px] font-black text-[#43297a]">《增删卜易》卦例研读</h3>
            <p className="mb-2 text-[12px] text-[#5b4396]">野鹤老人经典占例要点转述，点开看卦盘要点、断语与应验。原文见
              <a href="https://luckclub.cn/liuyao/002/005/" target="_blank" rel="noreferrer" className="text-[#6d4fc4] underline">《增删卜易》卷之二</a>。</p>
            <div className="space-y-2">
              {CLASSIC_CASES.map((c, i) => (
                <div key={c.title} className="card card-gold p-3.5">
                  <button type="button" className="flex min-h-[40px] w-full items-center justify-between gap-2 text-left"
                    aria-expanded={openCase === i} onClick={() => setOpenCase(openCase === i ? null : i)}>
                    <span className="text-[13px] font-bold"><span aria-hidden className="mr-1.5 text-[#c05a9e]">📜</span>{c.title}</span>
                    <span aria-hidden className="shrink-0 text-[#6d4fc4]">{openCase === i ? "−" : "＋"}</span>
                  </button>
                  {openCase === i && (
                    <div className="fade-up mt-1 space-y-1.5 text-[13px] leading-6">
                      <p><b>所问：</b>{c.question}</p>
                      <p><b>卦盘要点：</b>{c.chart}</p>
                      <p><b>野鹤断语：</b>{c.duan}</p>
                      <p><b>应验：</b>{c.result}</p>
                      <p className="rounded-xl bg-[#faf6ff] px-2.5 py-1.5 text-[#5b4396]"><b>研读要点：</b>{c.lesson}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === "mine" && (
          <section className="fade-up space-y-2.5">
            <h2 className="serif text-[20px] font-black text-[#43297a]">我的</h2>
            <div className="card card-gold corner p-4 text-sm leading-7">
              <div>已存卦例 <b className="text-lg text-[#6d4fc4]">{readings.data?.readings.length ?? 0}</b> 卦
                {(readings.data?.readings.filter((r) => r.outcome === "应验").length ?? 0) > 0 &&
                  <span className="ml-2 rounded-full bg-[#e7f4ec] px-2 py-px text-[12px] text-[#2e7d5b]">已应验 {readings.data!.readings.filter((r) => r.outcome === "应验").length} 卦</span>}
              </div>
              <div className="text-[var(--dim)]">一事一卦：同一件事不要反复起卦，卦成后先看结论，再看逐爻；事后记得回卦例里记录实际结果复盘。</div>
            </div>
            <div className="card card-gold p-3.5">
              <h3 className="mb-2 font-bold">怎么断这一卦</h3>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-6">
                <li>写下具体问题、选类别，五种起卦方式任选：亲手摇、一键、时间、手动录入、拈签（七十二签）。</li>
                <li>排盘由确定性纳甲规则算出：八宫世应、纳甲、六亲、六神、旬空、伏神、月卦身、神煞、进退神、回头生克、三合、入墓、日冲四态，AI 不改盘。</li>
                <li>点盘面规则标签看触发事实与古籍出处；经文卡附《周易》卦辞与动爻爻辞。</li>
                <li>AI 以卦象为主（约七成）：先只看卦盘（用神旺衰动变世应）得出结论并写清爻象依据，联网背景只作次要参照（约三成）简短核实、冲突时以卦象为准；再查《增删卜易》等古籍；先结论，后逐爻，背景参照排在最后；纳甲/文辞两种断法、简/中/详篇幅，可追问（追问同样卦象为主）；应期候选由规则算定，解读后自动核对卦名世应。</li>
                <li>卦盘页可复制文本排盘、复制 AI 提示词、生成问题答案长图（问题、完整卦盘、结论全文、逐爻解释，落款青棠·仅供娱乐）；卦例可搜索、记录应验复盘；卦象页有《增删卜易》卦例研读。</li>
              </ol>
            </div>
            <div className="card card-gold p-3.5">
              <h3 className="mb-2 font-bold">参考来源</h3>
              <p className="text-sm leading-6 text-[var(--dim)]">样式与功能参考下列开源项目（规则标签、经文卡、复盘、长图等思路），排盘逻辑按传统纳甲筮法自实现并抽查校验，未整站照搬：</p>
              <ul className="mt-1.5 space-y-1.5 text-sm">
                {[
                  ["woniu336/liuyao（野鹤六爻：神煞卦身、派生状态、经文卡）", "https://github.com/woniu336/liuyao"],
                  ["1eakkkk/liuyao-tool（一念六爻 MIT：规则标签、盘解读联动、长图）", "https://github.com/1eakkkk/liuyao-tool"],
                  ["yaomancy/liuyao-engine（确定性引擎，Apache-2.0）", "https://github.com/yaomancy/liuyao-engine"],
                  ["Seanding1998/liuyao-frv（纳甲断卦方法论）", "https://github.com/Seanding1998/liuyao-frv"],
                  ["manpoai/ask-yi-i-ching（卦辞爻辞数据，CC BY 4.0）", "https://github.com/manpoai/ask-yi-i-ching"],
                  ["Derek-Zhang888/liuyao-workbench（应期/复盘闭环、自定用神思路）", "https://github.com/derek-zhang888/liuyao-workbench/blob/HEAD/README.md"],
                  ["命之经纬·断法与用神（原忌仇、应期取法）", "https://mingge.org/compendium/liuyao/duanfa"],
                  ["《增删卜易》卷之二原文（卦例研读出处）", "https://luckclub.cn/liuyao/002/005/"],
                ].map(([label, url]) => (
                  <li key={url}><a href={url} target="_blank" rel="noreferrer" className="text-[#6d4fc4] underline">{label}</a></li>
                ))}
              </ul>
            </div>
            <div className="card card-gold p-3.5 text-sm leading-6 text-[var(--dim)]">
              <h3 className="mb-1 font-bold text-[var(--text)]">说明</h3>
              六爻为传统文化中的占卜方法，本空间内容仅供文化参考与娱乐，不构成医疗、法律、投资等专业建议；重要决定请结合现实情况判断。干支年以立春、月建以十二节的实际交节时刻分界（太阳视黄经天文公式求解，误差约一刻钟内）；23 时后按晚子时换日装卦。手动录入已有卦可选原起卦时间。问题答案长图为 1080px 高清 PNG，可选是否带问题，可保存、分享或长按存相册；复制排盘为纯文本标准格式。
            </div>
          </section>
        )}
      </main>

      <nav aria-label="主导航" className="fixed inset-x-0 bottom-0 z-20">
        <div className="relative mx-auto max-w-xl rounded-t-[22px] bg-white/95 pb-safe shadow-[0_-6px_24px_rgba(109,79,196,.22)] backdrop-blur">
          <div className="grid grid-cols-5 items-stretch px-1 pb-1 pt-1.5">
            <TabBtn label="起卦" icon="☰" active={tab === "home"} onClick={() => setTab("home")} />
            <TabBtn label="卦例" icon="📖" active={tab === "cases"} onClick={() => setTab("cases")} />
            <div className="relative flex flex-col items-center justify-end">
              <button type="button" aria-label="开始摇卦"
                onClick={() => { setTab("home"); if (phase === "ask") start(); else if (phase === "result") reset(); }}
                className="grad absolute left-1/2 top-0 grid h-[60px] w-[60px] -translate-x-1/2 -translate-y-[58%] place-items-center rounded-full p-[4px] shadow-[0_10px_24px_rgba(192,90,158,.55),0_0_0_5px_rgba(255,255,255,.95),0_0_22px_rgba(242,139,180,.65)] active:scale-95">
                <Coin face="zi" size={48} />
              </button>
              <span className="whitespace-nowrap text-[12px] leading-4 text-[#8a76b8]">摇卦</span>
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-transparent" />
            </div>
            <TabBtn label="卦象" icon="☷" active={tab === "hex"} onClick={() => setTab("hex")} />
            <TabBtn label="我的" icon="◉" active={tab === "mine"} onClick={() => setTab("mine")} />
          </div>
        </div>
      </nav>
    </div>
  );
}

function TabBtn({ label, icon, active, onClick }: { label: string; icon: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? "page" : undefined}
      className={`flex min-h-[44px] flex-col items-center justify-end gap-0 py-0.5 text-[12px] ${active ? "font-bold text-[#7c3aed]" : "text-[#8a76b8]"}`}>
      <span aria-hidden className="text-[19px] leading-5">{icon}</span>
      <span className="whitespace-nowrap leading-4">{label}</span>
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${active ? "bg-[#e5488d]" : "bg-transparent"}`} />
    </button>
  );
}

function ResultView({ reading, busy, followBusy, outcomeBusy, followQ, setFollowQ, onInterpret, onFollow, onOutcome, onAgain, onNotice }: {
  reading: Reading; busy: boolean; followBusy: boolean; outcomeBusy: boolean;
  followQ: string; setFollowQ: (v: string) => void;
  onInterpret: (length: "brief" | "medium" | "detailed", mode: "najia" | "wenzi", classicText: string) => void;
  onFollow: () => void;
  onOutcome: (outcome: "" | "应验" | "部分应验" | "未应验" | "待验证", note: string) => void;
  onAgain: () => void; onNotice: (s: string) => void;
}) {
  const { chart, interpretation: it } = reading;
  const [highlight, setHighlight] = useState<number | null>(null);
  const [length, setLength] = useState<"brief" | "medium" | "detailed">("medium");
  const [duanfa, setDuanfa] = useState<"najia" | "wenzi">("najia");
  const [withQuestion, setWithQuestion] = useState(true);
  const [outcome, setOutcomeLocal] = useState(reading.outcome);
  const [outcomeNote, setOutcomeNote] = useState(reading.outcomeNote);
  const [shareImg, setShareImg] = useState<{ url: string; blob: Blob; filename: string } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [shareError, setShareError] = useState("");
  const chartRef = useRef<HTMLDivElement>(null);

  const jumpToLine = (pos: number) => {
    setHighlight(pos);
    chartRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(chartText(reading, withQuestion));
      onNotice("文本排盘已复制，可粘贴到微信等处分享。");
    } catch {
      onNotice("复制失败，请长按卦盘截图分享，或生成问题答案长图。");
    }
  };

  /* 生成问题答案长图：问题 + 完整卦盘 + 结论全文 + 逐爻解释，落款青棠 · 仅供娱乐 */
  const makeShareImage = async () => {
    setGenerating(true);
    setShareError("");
    try {
      const blob = await generateReadingImage(reading, withQuestion);
      const d = new Date();
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
      setShareImg({ url: URL.createObjectURL(blob), blob, filename: `六爻解读-青棠-${stamp}.png` });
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
        await navigator.share({ files: [file], title: "六爻解读 · 青棠" });
      } catch {
        // 用户取消分享时不报错
      }
    } else {
      saveShareImage();
    }
  };


  const classicText = () => {
    const bin = reading.lines.map((v) => (v === 7 || v === 9 ? "1" : "0")).join("");
    const c = CLASSICS[bin];
    if (!c) return "";
    const bianBin = reading.lines.map((v) => (v === 9 ? "0" : v === 6 ? "1" : v === 7 ? "1" : "0")).join("");
    const bian = chart.bianName ? CLASSICS[bianBin] : null;
    return [`本卦${chart.benName}卦辞：${c.judgment}`,
      ...c.lines.map((ln, i) => `${POS[i]}爻辞：${ln}${reading.lines[i] === 6 || reading.lines[i] === 9 ? "（动爻）" : ""}`),
      bian && chart.bianName ? `变卦${chart.bianName}卦辞：${bian.judgment}` : ""].filter(Boolean).join("\n");
  };
  const copyPrompt = async () => {
    const a = analyzeClient(chart, reading.category);
    const prompt = [
      "你是一位精通六爻纳甲筮法的断卦师，断法遵《增删卜易》，装卦遵《卜筮正宗》。权重：卦象为主约七成、背景为次约三成。先只看卦盘独立断卦，联网背景（百科/新闻/公众号/微博/短视频公开内容）只作次要参照简短核实，不主导结论、不因已知结局倒推卦义，冲突时以卦象为准并指出。",
      "", chartText(reading, true),
      `用神：取${a.label}，${a.desc}；原神：${a.yuan.join("、") || "无"}；忌神：${a.ji.join("、") || "无"}；仇神：${a.chou.join("、") || "无"}。`,
      `应期候选（确定性规则）：${a.yingqi.map((y) => `${y.branch}（${y.rule}：${y.reason}）`).join("；")}`,
      `经文：\n${classicText()}`,
      "",
      "要求：卦盘已由确定性引擎算好，不得改动卦名、世应、纳甲、六亲、六神、动爻、旬空。先只依据卦盘给结论并写清哪爻哪象支持，再取用神、旺衰、动变生克、世应、逐爻、应期（引用应期候选）、建议；最后附简短背景参照（不超过三成，附来源链接）。不要保证结果，结尾提醒仅供传统文化参考。",
    ].join("\n");
    try { await navigator.clipboard.writeText(prompt); onNotice("AI 提示词已复制，可粘贴到外部 AI 断卦。"); }
    catch { onNotice("复制失败，请改用复制文本排盘。"); }
  };
  const issues = verifyInterpretation(reading);

  return (
    <div className="space-y-2.5">
      {/* 吸顶迷你卦盘条 */}
      <div className="sticky top-2 z-10 flex items-center gap-3 rounded-3xl bg-white/92 px-4 py-2.5 shadow-lg shadow-purple-200/60 ring-1 ring-[#e6d29a]/70 backdrop-blur">
        <MiniHex lines={reading.lines} size={40} />
        <div className="min-w-0 flex-1">
          <div className="serif truncate text-[15px] font-black text-[#43297a]">
            {chart.benName}{chart.bianName && <span className="text-[#c05a9e]"> → {chart.bianName}</span>}
          </div>
          <div className="truncate text-[12px] text-[var(--dim)]">{chart.palace}·{chart.stage} · 世{chart.shi}应{chart.ying} · {chart.movingCount ? `${chart.movingCount}爻动` : "静卦"}</div>
        </div>
        <div className="flex shrink-0 flex-col gap-1">
          {[...chart.lines].reverse().map((l) => (
            <button key={l.pos} type="button" aria-label={`高亮${POS[l.pos - 1]}`} onClick={() => jumpToLine(l.pos)}
              style={{ minHeight: 6, height: 6 }}
              className={`w-7 rounded-full ${highlight === l.pos ? "bg-[#e5488d]" : l.moving ? "bg-[#e5484d]" : l.shiYing ? "bg-[#7c5cd6]" : "bg-[#cdb9ee]"}`} />
          ))}
        </div>
      </div>

      <section ref={chartRef} className="card card-gold corner fade-up scroll-mt-24 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[13px] text-[var(--dim)]">{CAT_ICON[reading.category] ?? "✦"} {reading.category} · 所问</div>
            <h2 className="mt-0.5 text-[13px] font-semibold leading-7">{reading.question}</h2>
          </div>
          <span className="grad shrink-0 rounded-full px-3 py-1 text-[13px] font-bold text-white shadow">
            {chart.movingCount ? `${chart.movingCount} 爻动` : "静卦"}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="serif text-[19px] font-black text-[#43297a]">
            {chart.benName}{chart.bianName && <span className="text-[#c05a9e]"> → {chart.bianName}</span>}
          </h3>
          <span className="rounded-full bg-[#f3eafd] px-3 py-1 text-[13px] font-medium text-[#6d4fc4]">{chart.palace}属{chart.palaceElement} · {chart.stage} · 上{chart.upper}下{chart.lower}</span>
        </div>
        <div className="gold-line my-3" />
        <PillarsBar chart={chart} />
        <div className="mt-3"><ChartTable chart={chart} highlight={highlight} /></div>
        {chart.bianName && (
          <div className="mt-3 flex items-center gap-4 rounded-3xl bg-gradient-to-r from-[#fdf0f6] to-[#f6efff] px-4 py-3">
            <MiniHex lines={reading.lines.map((v) => (v === 9 ? 8 : v === 6 ? 7 : v))} size={56} />
            <div className="text-sm">变卦 · <b className="serif text-base">{chart.bianName}</b>
              <div className="mt-0.5 text-[13px] text-[var(--dim)]">动爻 {chart.movingCount} 处，事态由此卦向变卦推移</div>
            </div>
          </div>
        )}
        <PatternTags chart={chart} />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={copyText} className="rounded-full bg-[#6d4fc4] px-4 py-2 text-[13px] font-bold text-white shadow active:scale-95">📋 复制文本排盘</button>
          <button type="button" onClick={makeShareImage} disabled={generating}
            className="grad rounded-full px-4 py-2 text-[13px] font-bold text-white shadow active:scale-95 disabled:opacity-60">
            {generating ? "✦ 正在生成长图…" : "🖼 生成问题答案长图"}
          </button>
          <button type="button" onClick={copyPrompt} className="rounded-full bg-white/90 px-4 py-2 text-[13px] font-bold text-[#6d4fc4] ring-1 ring-[#d9c8f5] active:scale-95">🤖 复制 AI 提示词</button>
          <label className="flex items-center gap-1.5 text-[13px] text-[#5b4396]">
            <input type="checkbox" aria-label="分享带问题" checked={withQuestion} onChange={(e) => setWithQuestion(e.target.checked)} className="h-4 w-4 accent-[#7c5cd6]" />
            分享带问题
          </label>
        </div>
        {shareError && (
          <p role="alert" className="mt-2 rounded-2xl bg-[#ffe4ef] px-4 py-3 text-[13px] font-medium text-[#c2437f]">{shareError}</p>
        )}
      </section>

      <YingqiCard reading={reading} />

      <ClassicsCard reading={reading} />

      {!it && (
        <section className="card card-gold corner fade-up p-3.5 text-center">
          <div className="flex justify-center"><Coin face="bei" size={64} float /></div>
          <h3 className="serif mt-3 text-[16px] font-black text-[#43297a]">卦盘已成</h3>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-[var(--dim)]">
            AI 以卦象为主（约七成）：先只看卦盘得出结论并写清哪爻哪象支持，再讲用神、旺衰、动变、世应、逐爻与应期候选；联网背景只作次要参照（约三成）简短核实，冲突时以卦象为准。
          </p>

          <div className="mt-3 flex justify-center gap-2" role="group" aria-label="断法">
            {([["najia", "纳甲断卦"], ["wenzi", "文辞义理"]] as const).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={duanfa === v} onClick={() => setDuanfa(v)}
                className={`min-h-[40px] rounded-full px-5 py-1.5 text-[13px] font-bold ${duanfa === v ? "bg-[#6d4fc4] text-white shadow" : "bg-[#f3eafd] text-[#6d4fc4]"}`}>{label}</button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-[var(--dim)]">{duanfa === "wenzi" ? "以卦辞、动爻爻辞、象传义理为据" : "以用神、旺衰、动变生克为据"}</p>
          <div className="mt-3 flex justify-center gap-2" role="group" aria-label="解读篇幅">
            {([["brief", "简版"], ["medium", "中版"], ["detailed", "详版"]] as const).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={length === v} onClick={() => setLength(v)}
                className={`rounded-full px-5 py-1.5 text-[13px] font-medium ${length === v ? "grad text-white shadow" : "bg-[#f3eafd] text-[#6d4fc4]"}`}>{label}</button>
            ))}
          </div>
          <button type="button" onClick={() => onInterpret(length, duanfa, classicText())} disabled={busy}
            className="grad btn-glow mx-auto mt-4 flex w-[88%] items-center justify-center gap-2 rounded-full py-3 text-[16px] font-bold tracking-widest text-white ring-2 ring-white/70 disabled:opacity-60">
            {busy ? "断卦中…" : "✦ AI 解读这一卦"}
          </button>
          {busy && <p className="mt-2 text-[13px] text-[var(--dim)]">逐爻推演并简短核对背景与古籍，约需一分钟，请稍候。</p>}
        </section>
      )}

      {it && (
        <section className="card card-gold corner fade-up p-3.5">
          <h3 className="flex items-center gap-2 text-[16px] font-black text-[#43297a]">
            <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-[#f0e6ff] to-[#fde7f1]">✦</span>AI 解读
            <span className="rounded-full bg-[#f3eafd] px-2.5 py-0.5 text-[11px] font-bold text-[#6d4fc4]">{it.mode === "wenzi" ? "文辞义理" : "纳甲断卦"}</span>
          </h3>
          <div className="mt-3 rounded-3xl bg-gradient-to-br from-[#7c5cd6] via-[#b06fd6] to-[#f28bb4] p-[1.5px] shadow-lg shadow-purple-200">
            <div className="rounded-[22px] bg-gradient-to-br from-[#f6efff] to-[#fde7f1] p-4">
              <div className="flex items-center gap-2 text-[13px] font-bold tracking-[0.3em] text-[#8a5cd6]">
                结论
                <span className="rounded-full bg-white/80 px-2 py-px text-[11px] tracking-normal text-[#b03a6e]">{chart.benName}{chart.bianName ? ` → ${chart.bianName}` : ""}</span>
              </div>
              <p className="mt-1.5 text-[13px] font-semibold leading-7">{it.conclusion}</p>
              {it.trend && <p className="mt-1.5 text-sm leading-6 text-[#5b4396]">趋势：{it.trend}</p>}
            </div>
          </div>

          {(it.mode === "wenzi"
            ? ([["◎", "卦辞主旨", it.yongshen], ["☀", "时位处境", it.wangshuai], ["↻", "动爻爻辞", it.dongbian], ["⚖", "内外卦与象传", it.shiying]] as const)
            : ([["◎", "取用神", it.yongshen], ["☀", "旺衰", it.wangshuai], ["↻", "动变生克", it.dongbian], ["⚖", "世应关系", it.shiying]] as const)
          ).map(([icon, title, text]) => text && (
            <div key={title} className="mt-4">
              <h4 className="flex items-center gap-2 font-bold text-[#6d4fc4]">
                <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-[#f0e6ff] text-[13px]">{icon}</span>{title}
              </h4>
              <p className="mt-1.5 pl-9 text-[13px] leading-7">{text}</p>
            </div>
          ))}
          <div className="mt-4">
            <h4 className="flex items-center gap-2 font-bold text-[#6d4fc4]">
              <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-[#f0e6ff] text-[13px]">☰</span>逐爻说明
              <span className="text-[12px] font-normal text-[var(--dim)]">点爻位芯片高亮卦盘</span>
            </h4>
            <div className="mt-2 space-y-2">
              {it.lines.map((l, i) => {
                const pos = 6 - i;
                const line = chart.lines[pos - 1];
                return (
                  <div key={i} className={`rounded-2xl px-3.5 py-2.5 text-[13px] leading-6 ${highlight === pos ? "row-hl" : "bg-[#faf6ff]/90"}`}>
                    <button type="button" onClick={() => jumpToLine(pos)} aria-label={`高亮${l.pos}`}
                      className="grad mr-2 rounded-full px-2.5 py-0.5 text-[12px] font-bold text-white shadow-sm active:scale-95">
                      {l.pos}{line ? ` ${line.liuqin}${line.najia}` : ""}
                    </button>
                    {l.text}
                  </div>
                );
              })}
            </div>
          </div>
          {it.yingqi && (
            <div className="mt-4">
              <h4 className="flex items-center gap-2 font-bold text-[#6d4fc4]">
                <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-[#f0e6ff] text-[13px]">☾</span>应期推断
              </h4>
              <p className="mt-1.5 pl-9 text-[13px] leading-7">{it.yingqi}</p>
            </div>
          )}
          {it.advice && (
            <div className="mt-4">
              <h4 className="flex items-center gap-2 font-bold text-[#6d4fc4]">
                <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-[#f0e6ff] text-[13px]">✎</span>建议
              </h4>
              <p className="mt-1.5 pl-9 text-[13px] leading-7">{it.advice}</p>
            </div>
          )}
          <details className="mt-4 rounded-3xl bg-[#faf6ff]/70 p-3.5">
            <summary className="flex cursor-pointer items-center gap-2 font-bold text-[#8a76b8]">
              <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-[#f0e6ff] text-[13px]">🔍</span>背景参照
              <span className="text-[11px] font-normal text-[var(--dim)]">次要 · 约三成 · 点开看（结论以卦象为准）</span>
            </summary>
            {it.background
              ? <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-6">{it.background}</p>
              : <p className="mt-1.5 text-[13px] leading-6 text-[var(--dim)]">此解读为旧版生成，未含背景参照。点下方「重新解读」即可按卦象为主、背景为次重断。</p>}
            {(it.backgroundSources?.length ?? 0) > 0 && (
              <div className="mt-2 border-t border-[#e6d29a]/50 pt-2 text-[11px] leading-5 text-[var(--dim)]">
                背景来源：
                {it.backgroundSources!.map((x) => (
                  <span key={x.url}> <a href={x.url} target="_blank" rel="noreferrer" className="text-[#6d4fc4] underline">{x.title}</a>；</span>
                ))}
              </div>
            )}
          </details>
          <div className="mt-4 border-t border-[#e6d29a]/60 pt-3 text-[12px] leading-5 text-[var(--dim)]">
            {it.searched ? "古籍/规则来源（与背景参照来源分开）：" : "本次未能联网查古籍，依《增删卜易》《卜筮正宗》规则断卦。"}
            {it.sources.map((s) => (
              <span key={s.url}> <a href={s.url} target="_blank" rel="noreferrer" className="text-[#6d4fc4] underline">{s.title}</a>；</span>
            ))}
            {issues.length > 0
              ? <div className="mt-1.5 rounded-xl bg-[#fdf3d8] px-2.5 py-1.5 text-[#8a6a1f]">⚠ 核对提示：{issues.join("；")}。请以卦盘为准。</div>
              : <div className="mt-1">✓ 已自动核对：解读提到的卦名、世应位置与卦盘一致。AI 只解读不改盘，仅供传统文化参考。</div>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="flex gap-1.5" role="group" aria-label="解读篇幅">
              {([["brief", "简"], ["medium", "中"], ["detailed", "详"]] as const).map(([v, label]) => (
                <button key={v} type="button" aria-pressed={length === v} onClick={() => setLength(v)}
                  className={`rounded-full px-3.5 py-1 text-[13px] ${length === v ? "grad text-white" : "bg-[#f3eafd] text-[#6d4fc4]"}`}>{label}版</button>
              ))}
            </div>
            <div className="flex gap-1.5" role="group" aria-label="断法">
              {([["najia", "纳甲"], ["wenzi", "文辞"]] as const).map(([v, label]) => (
                <button key={v} type="button" aria-pressed={duanfa === v} onClick={() => setDuanfa(v)}
                  className={`rounded-full px-3.5 py-1 text-[13px] ${duanfa === v ? "bg-[#6d4fc4] text-white" : "bg-[#f3eafd] text-[#6d4fc4]"}`}>{label}</button>
              ))}
            </div>
            <button type="button" onClick={() => onInterpret(length, duanfa, classicText())} disabled={busy} className="text-[13px] text-[var(--dim)] underline disabled:opacity-50">
              {busy ? "重新解读中…" : "按此篇幅与断法重新解读"}
            </button>
          </div>
        </section>
      )}

      {it && (
        <section aria-label="生成分享长图">
          <button type="button" disabled={generating} onClick={makeShareImage}
            className="grad btn-glow w-full rounded-full py-3.5 text-[15px] font-bold tracking-widest text-white shadow ring-2 ring-white/70 disabled:opacity-60">
            {generating ? "✦ 正在生成长图…" : "✦ 生成问题答案长图 ✦"}
          </button>
          <p className="mt-2 text-center text-[12px] leading-relaxed text-[var(--dim)]">
            把问题、完整卦盘、结论全文和逐爻解释排成一张高清长图，落款「青棠 · 仅供娱乐」，可保存或分享。
          </p>
          {shareError && (
            <p role="alert" className="mt-2 rounded-2xl bg-[#ffe4ef] px-4 py-3 text-[13px] font-medium text-[#c2437f]">{shareError}</p>
          )}
        </section>
      )}

      {reading.followUps.length > 0 && (
        <section className="card card-gold fade-up p-3.5">
          <h3 className="font-black text-[#43297a]">追问记录</h3>
          <div className="mt-3 space-y-2.5">
            {reading.followUps.map((f, i) => (
              <div key={i} className="rounded-2xl bg-[#faf6ff]/90 px-3.5 py-3">
                <p className="text-[13px] font-semibold">问：{f.q}</p>
                <p className="mt-1 whitespace-pre-wrap text-[13px] leading-7">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card card-gold fade-up p-3.5">
        <h3 className="font-black text-[#43297a]">实际结果复盘</h3>
        <p className="mt-0.5 text-[13px] text-[var(--dim)]">事情有结果后回来记录，慢慢就能看出自己起卦的应验规律。</p>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="应验情况">
          {(["应验", "部分应验", "未应验", "待验证"] as const).map((o) => (
            <button key={o} type="button" aria-pressed={outcome === o} onClick={() => setOutcomeLocal(outcome === o ? "" : o)}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium ${outcome === o ? "grad text-white shadow" : "bg-[#f3eafd] text-[#6d4fc4]"}`}>{o}</button>
          ))}
        </div>
        <label htmlFor="outcome-note" className="sr-only">复盘备注</label>
        <input id="outcome-note" {...FIELDS.setOutcome.outcomeNote} value={outcomeNote} onChange={(e) => setOutcomeNote(e.target.value)}
          placeholder="备注：实际发生了什么、应期对不对…"
          className="mt-2.5 w-full rounded-full border border-[var(--border)] bg-white/90 px-4 py-2.5 text-[13px] outline-none placeholder:text-[#a58cc9]" />
        <button type="button" disabled={outcomeBusy}
          onClick={() => onOutcome(outcome as "" | "应验" | "部分应验" | "未应验" | "待验证", outcomeNote.trim())}
          className="mt-2.5 rounded-full bg-[#6d4fc4] px-5 py-2 text-[13px] font-bold text-white shadow disabled:opacity-50">
          {outcomeBusy ? "保存中…" : "保存复盘"}
        </button>
      </section>

      <section className="card card-gold fade-up p-3.5">
        <label htmlFor="follow-q" className="font-black text-[#43297a]">围绕本卦追问</label>
        <div className="mt-2 flex gap-2">
          <input id="follow-q" {...FIELDS.followUp.question} value={followQ} onChange={(e) => setFollowQ(e.target.value)}
            placeholder="如：应期大概在哪个月？"
            className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-white/90 px-4 py-2.5 text-[13px] outline-none placeholder:text-[#a58cc9]" />
          <button type="button" onClick={onFollow} disabled={followBusy || !followQ.trim()}
            className="grad shrink-0 rounded-full px-5 py-2.5 font-bold text-white shadow disabled:opacity-50">
            {followBusy ? "推演中…" : "追问"}
          </button>
        </div>
        <button type="button" onClick={onAgain}
          className="mx-auto mt-4 flex w-[88%] items-center justify-center rounded-full bg-[#f3eafd] py-3 text-[13px] font-bold text-[#6d4fc4]">
          再占一卦
        </button>
        <p className="mt-2 text-center text-[12px] text-[var(--dim)]">本卦已自动存入「卦例」，可随时回看与复盘。</p>
      </section>

      {/* 长图预览：保存 / 分享 / 长按存相册（Portal 到 body，避免入场动画 transform 困住 fixed 定位） */}
      {shareImg && createPortal(
        <div className="fixed inset-0 z-50 flex flex-col bg-[#3d2a6b]/60 backdrop-blur-[2px]"
          role="dialog" aria-label="六爻解读长图预览">
          <div className="flex items-center justify-between px-5 pb-2 pt-4">
            <span className="text-[15px] font-bold text-white">问题答案长图 · 青棠</span>
            <button type="button" aria-label="关闭长图预览" onClick={closeShareImage}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#8a6a9e]">✕</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5">
            <img src={shareImg.url} alt={`六爻解读长图：${reading.question}，落款青棠，仅供娱乐`}
              className="mx-auto w-full max-w-[520px] rounded-[18px] shadow-2xl" />
            <p className="py-3 text-center text-[12px] text-white/85">长按图片也可保存到相册</p>
          </div>
          <div className="flex gap-3 px-5 pb-safe pt-2">
            <button type="button" onClick={saveShareImage}
              className="grad flex-1 rounded-full py-3.5 text-[15px] font-bold text-white">
              保存图片
            </button>
            <button type="button" onClick={shareShareImage}
              className="flex-1 rounded-full bg-white/95 py-3.5 text-[15px] font-bold text-[#b03a6e]">
              分享图片
            </button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

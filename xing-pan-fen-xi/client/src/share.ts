import type { ApiResponse } from "./api";
import { api } from "./api";

type Profile = ApiResponse<typeof api, "listProfiles">["profiles"][number];

const PALACE_ORDER = ["命宫", "财帛", "兄弟", "田宅", "男女", "奴仆", "夫妻", "疾厄", "迁移", "官禄", "福德", "相貌"];

/** 生成 1080px 宽问题答案长图：问题、星盘要点、结论、逐宫逐曜、落款青棠·仅供娱乐。
 * hideBirthTime 默认 true：长图只写出生日期与时辰，不写完整时分，避免转发泄露精确生辰。 */
export async function buildShareImage(
profile: Profile,
opts: { hideBirthTime?: boolean } = {},
): Promise<{ blob: Blob; url: string; filename: string}> {
const hideBirthTime = opts.hideBirthTime ?? true;
const W = 1080;
const PAD = 72;
const chart = profile.chart;
const interp = profile.interpretation;
const canvas = document.createElement("canvas");
canvas.width = W;
canvas.height = 16;
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("无法生成长图");

type Block =
| { kind: "title"; text: string}
| { kind: "sub"; text: string}
| { kind: "h"; text: string}
| { kind: "p"; text: string; bold?: boolean}
| { kind: "gap"; h: number};
const blocks: Block[] = [];
blocks.push({ kind: "title", text: "七政四余 · 本命星盘"});
blocks.push({
kind: "sub",
text: `${profile.name || "命主"} · ${profile.gender} · ${profile.birthDate} ${hideBirthTime ? `${chart.trueSolar.hourBranch}时生（时分已隐藏）` : profile.birthTime} · ${profile.placeName || "出生地未填"}`,
});
blocks.push({
kind: "sub",
text: `命宫${chart.ming.branch}宫${chart.ming.degreeInPalace.toFixed(1)}度 · 命度${chart.ming.xiuFull}${chart.ming.xiuDegree.toFixed(1)}度 · 身宫${chart.shen.branch}宫 · ${chart.frame}制`,
});
blocks.push({ kind: "gap", h: 10});
if (profile.question) blocks.push({ kind: "h", text: `所问：${profile.question}`});
blocks.push({ kind: "h", text: "十一曜落宫落宿"});
for (const s of chart.stars) {
blocks.push({
kind: "p",
text: `${s.name}（${s.short}）在${s.branch}宫${s.degreeInPalace.toFixed(1)}度 · ${s.palaceName} · 躔${s.xiuFull}${s.xiuDegree.toFixed(1)}度 · ${s.dignity.join("/")}${s.retro? " · 逆行": ""}`,
});
}
if (chart.patterns.length) {
blocks.push({ kind: "h", text: "格局"});
for (const p of chart.patterns) blocks.push({ kind: "p", text: `【${p.name} · ${p.level}】${p.detail}`});
}
if (interp) {
blocks.push({ kind: "h", text: "结论"});
blocks.push({ kind: "p", text: interp.conclusion, bold: true});
blocks.push({ kind: "h", text: "命身三主"});
blocks.push({ kind: "p", text: interp.mingShen});
blocks.push({ kind: "h", text: "逐宫解读"});
const ordered = [...interp.palaces].sort(
(a, b) => PALACE_ORDER.indexOf(a.name) - PALACE_ORDER.indexOf(b.name),
);
for (const p of ordered) blocks.push({ kind: "p", text: `【${p.name}】${p.text}`});
blocks.push({ kind: "h", text: "逐曜要点"});
for (const s of interp.stars) blocks.push({ kind: "p", text: `【${s.name}】${s.text}`});
blocks.push({ kind: "h", text: "行限流年"});
blocks.push({ kind: "p", text: interp.xianYun});
blocks.push({ kind: "h", text: "建议"});
blocks.push({ kind: "p", text: interp.advice});
if (interp.background) {
blocks.push({ kind: "h", text: "背景参照（次要）"});
blocks.push({ kind: "p", text: interp.background});
}
}
blocks.push({ kind: "gap", h: 26});

const wrap = (text: string, font: string, maxWidth: number): string[] => {
ctx.font = font;
const lines: string[] = [];
let line = "";
for (const ch of text) {
if (ch === "\n") { lines.push(line); line = ""; continue;}
if (ctx.measureText(line + ch).width > maxWidth && line) { lines.push(line); line = ch;}
else line += ch;
}
if (line) lines.push(line);
return lines;
};

const styleOf = (b: Block) => {
switch (b.kind) {
case "title": return { font: "700 58px 'Songti SC','Noto Serif SC',serif", lh: 76, color: "#6d28d9", align: "center" as const, before: 56};
case "sub": return { font: "30px 'PingFang SC',sans-serif", lh: 44, color: "#9a7fae", align: "center" as const, before: 4};
case "h": return { font: "700 36px 'Songti SC','Noto Serif SC',serif", lh: 52, color: "#c026d3", align: "left" as const, before: 38};
case "p": return { font: `${b.bold? "600 ": ""}31px 'PingFang SC',sans-serif`, lh: 48, color: "#4a2b5c", align: "left" as const, before: 8};
case "gap": return { font: "30px sans-serif", lh: b.h, color: "#000", align: "left" as const, before: 0};
}
};

let totalH = 150; // 落款区
const laid: { b: Block; lines: string[]}[] = [];
for (const b of blocks) {
const st = styleOf(b);
const lines = b.kind === "gap"? []: wrap(b.text, st.font, W - PAD * 2);
laid.push({ b, lines});
totalH += st.before + lines.length * st.lh;
}
canvas.height = totalH;

const grad = ctx.createLinearGradient(0, 0, 0, totalH);
grad.addColorStop(0, "#fdf4fb");
grad.addColorStop(0.5, "#f6ecfc");
grad.addColorStop(1, "#fdeef6");
ctx.fillStyle = grad;
ctx.fillRect(0, 0, W, totalH);
// 星尘点缀
ctx.fillStyle = "rgba(217,164,65,0.55)";
let seed = 42;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648;};
for (let i = 0; i < 160; i++) {
const x = rand() * W, y = rand() * totalH, r = rand() * 2.2 + 0.6;
ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

let y = 0;
for (const { b, lines} of laid) {
const st = styleOf(b);
y += st.before;
ctx.font = st.font;
ctx.fillStyle = st.color;
ctx.textAlign = st.align;
ctx.textBaseline = "top";
for (const line of lines) {
ctx.fillText(line, st.align === "center"? W / 2: PAD, y);
y += st.lh;
}
}

// 落款：青棠 · 仅供娱乐
ctx.textAlign = "center";
ctx.fillStyle = "#c026d3";
ctx.font = "700 40px 'Songti SC','Noto Serif SC',serif";
ctx.fillText("青 棠", W / 2, totalH - 128);
ctx.fillStyle = "#9a7fae";
ctx.font = "28px 'PingFang SC',sans-serif";
ctx.fillText("仅供娱乐 · 传统文化参考", W / 2, totalH - 72);

const blob = await new Promise<Blob>((resolve, reject) => {
canvas.toBlob((b) => (b? resolve(b): reject(new Error("长图生成失败"))), "image/png");
});
const stamp = new Date().toISOString().slice(0, 10);
return { blob, url: URL.createObjectURL(blob), filename: `七政四余星盘-青棠-${stamp}.png`};
}

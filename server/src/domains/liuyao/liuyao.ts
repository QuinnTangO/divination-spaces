// 确定性纳甲排盘引擎（传统纳甲筮法自实现，参考 GitHub 开源项目逻辑：
// yaomancy/liuyao-engine Apache-2.0、woniu336/liuyao、Seanding1998/liuyao-frv、1eakkkk/liuyao-tool）
// AI 只解读此盘，不得改盘。

export const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
export const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const BRANCH_ELEMENT: Record<string, string> = {
子: "水", 亥: "水", 寅: "木", 卯: "木", 巳: "火", 午: "火",
申: "金", 酉: "金", 辰: "土", 戌: "土", 丑: "土", 未: "土",
};
// 五行相生序：木→火→土→金→水→木
const GEN = ["木", "火", "土", "金", "水"];
function relation(palaceEl: string, lineEl: string): string {
if (palaceEl === lineEl) return "兄弟";
const p = GEN.indexOf(palaceEl), l = GEN.indexOf(lineEl);
if ((l + 1) % 5 === p) return "父母"; // 生我
if ((p + 1) % 5 === l) return "子孙"; // 我生
if ((l + 2) % 5 === p) return "官鬼"; // 克我
return "妻财"; // 我克
}
function wangShuai(monthEl: string, lineEl: string): string {
if (monthEl === lineEl) return "旺";
const m = GEN.indexOf(monthEl), l = GEN.indexOf(lineEl);
if ((m + 1) % 5 === l) return "相";
if ((l + 1) % 5 === m) return "休";
if ((l + 2) % 5 === m) return "囚";
return "死";
}

// 八卦：爻自下而上 1=阳 0=阴
export const TRIGRAMS = [
{ name: "乾", symbol: "☰", element: "金", lines: [1, 1, 1], inner: ["甲", "子", "寅", "辰"], outer: ["壬", "午", "申", "戌"]},
{ name: "兑", symbol: "☱", element: "金", lines: [1, 1, 0], inner: ["丁", "巳", "卯", "丑"], outer: ["丁", "亥", "酉", "未"]},
{ name: "离", symbol: "☲", element: "火", lines: [1, 0, 1], inner: ["己", "卯", "丑", "亥"], outer: ["己", "酉", "未", "巳"]},
{ name: "震", symbol: "☳", element: "木", lines: [1, 0, 0], inner: ["庚", "子", "寅", "辰"], outer: ["庚", "午", "申", "戌"]},
{ name: "巽", symbol: "☴", element: "木", lines: [0, 1, 1], inner: ["辛", "丑", "亥", "酉"], outer: ["辛", "未", "巳", "卯"]},
{ name: "坎", symbol: "☵", element: "水", lines: [0, 1, 0], inner: ["戊", "寅", "辰", "午"], outer: ["戊", "申", "戌", "子"]},
{ name: "艮", symbol: "☶", element: "土", lines: [0, 0, 1], inner: ["丙", "辰", "午", "申"], outer: ["丙", "戌", "子", "寅"]},
{ name: "坤", symbol: "☷", element: "土", lines: [0, 0, 0], inner: ["乙", "未", "巳", "卯"], outer: ["癸", "丑", "亥", "酉"]},
] as const;

// 卦名表 [上卦][下卦]，序同 TRIGRAMS
const NAMES: string[][] = [
["乾为天", "天泽履", "天火同人", "天雷无妄", "天风姤", "天水讼", "天山遁", "天地否"],
["泽天夬", "兑为泽", "泽火革", "泽雷随", "泽风大过", "泽水困", "泽山咸", "泽地萃"],
["火天大有", "火泽睽", "离为火", "火雷噬嗑", "火风鼎", "火水未济", "火山旅", "火地晋"],
["雷天大壮", "雷泽归妹", "雷火丰", "震为雷", "雷风恒", "雷水解", "雷山小过", "雷地豫"],
["风天小畜", "风泽中孚", "风火家人", "风雷益", "巽为风", "风水涣", "风山渐", "风地观"],
["水天需", "水泽节", "水火既济", "水雷屯", "水风井", "坎为水", "水山蹇", "水地比"],
["山天大畜", "山泽损", "山火贲", "山雷颐", "山风蛊", "山水蒙", "艮为山", "山地剥"],
["地天泰", "地泽临", "地火明夷", "地雷复", "地风升", "地水师", "地山谦", "坤为地"],
];

function trigramOf(lines: number[]): number {
return TRIGRAMS.findIndex((t) => t.lines.every((v, i) => v === lines[i]));
}
export function hexName(lines: number[]): string {
const lower = trigramOf(lines.slice(0, 3));
const upper = trigramOf(lines.slice(3, 6));
return NAMES[upper]?.[lower]?? "未知卦";
}

// 八宫归属与世应：京房八宫次序生成
const STAGE = ["本宫", "一世", "二世", "三世", "四世", "五世", "游魂", "归魂"];
const SHI = [6, 1, 2, 3, 4, 5, 4, 3];
interface PalaceInfo { palace: number; stage: string; shi: number; ying: number}
const PALACE_MAP = new Map<string, PalaceInfo>();
TRIGRAMS.forEach((t, palace) => {
const pure = [...t.lines,...t.lines];
const flips: number[][] = [
[], [0], [0, 1], [0, 1, 2], [0, 1, 2, 3], [0, 1, 2, 3, 4],
[0, 1, 2, 4], // 游魂：四爻变回
];
flips.forEach((f, stageIdx) => {
const lines = pure.map((v, i) => (f.includes(i)? 1 - v: v));
const shi = SHI[stageIdx]?? 6;
PALACE_MAP.set(lines.join(""), { palace, stage: STAGE[stageIdx]?? "", shi, ying: shi > 3? shi - 3: shi + 3});
});
// 归魂：下卦复归本宫，上卦同游魂
const youhun = pure.map((v, i) => ([0, 1, 2, 4].includes(i)? 1 - v: v));
const guihun = [...t.lines,...youhun.slice(3, 6)];
PALACE_MAP.set(guihun.join(""), { palace, stage: "归魂", shi: 3, ying: 6});
});

// 干支四柱（北京时间；年以立春、月以十二节的实际交节时刻分界）
// 交节时刻由太阳视黄经天文公式求解（Meeus 低精度太阳位置，误差约 0.01°，
// 折合时刻误差约一刻钟内），不再用固定日期近似：节气当天交节前后月建不同。
function jdn(y: number, m: number, d: number): number {
const a = Math.floor((14 - m) / 12);
const yy = y + 4800 - a;
const mm = m + 12 * a - 3;
return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
const gz = (idx: number) => `${STEMS[((idx % 10) + 10) % 10]}${BRANCHES[((idx % 12) + 12) % 12]}`;
const norm360 = (deg: number) => ((deg % 360) + 360) % 360;
/** 太阳视黄经（度，0=春分点）：Meeus《Astronomical Algorithms》低精度公式。 */
export function solarLongitude(date: Date): number {
const jd = date.getTime() / 86400_000 + 2440587.5;
const t = (jd - 2451545.0) / 36525;
const l0 = norm360(280.46646 + t * (36000.76983 + 0.0003032 * t));
const m = norm360(357.52911 + t * (35999.05029 - 0.0001537 * t));
const mRad = (m * Math.PI) / 180;
const center =
(1.914602 - t * (0.004817 + 0.000014 * t)) * Math.sin(mRad) +
(0.019993 - 0.000101 * t) * Math.sin(2 * mRad) +
0.000289 * Math.sin(3 * mRad);
const omega = 125.04 - 1934.136 * t;
return norm360(l0 + center - 0.00569 - 0.00478 * Math.sin((omega * Math.PI) / 180));
}
/** 某公历年内太阳视黄经到达 targetDeg 的时刻（UTC Date）；targetDeg 取 315 即立春。 */
export function solarTermInstant(year: number, targetDeg: number): Date {
// 立春在 2 月上旬；其余节气以黄经差估算起始日，再二分求解（黄经单调递增）。
const guess = targetDeg === 315
? Date.UTC(year, 1, 4)
: Date.UTC(year, 0, 1) + ((norm360(targetDeg - 280) / 360) * 365.24) * 86400_000;
let lo = guess - 20 * 86400_000;
let hi = guess + 20 * 86400_000;
const diff = (ms: number) => {
const d = norm360(solarLongitude(new Date(ms)) - targetDeg);
return d > 180 ? d - 360 : d;
};
for (let i = 0; i < 60; i++) {
const mid = (lo + hi) / 2;
if (diff(mid) < 0) lo = mid; else hi = mid;
}
return new Date((lo + hi) / 2);
}
export interface Pillars { year: string; month: string; day: string; hour: string; monthBranch: string; dayBranch: string; dayStem: string; xunKong: string[]; dateLabel: string}
export function pillarsAt(date: Date): Pillars {
// 转北京时间
const bj = new Date(date.getTime() + 8 * 3600_000);
const y = bj.getUTCFullYear(), mo = bj.getUTCMonth() + 1, d = bj.getUTCDate(), h = bj.getUTCHours();
// 年柱以立春交节时刻为界（交节前属上一年干支）
const yearForPillar = date.getTime() < solarTermInstant(y, 315).getTime() ? y - 1 : y;
const yearIdx = ((yearForPillar - 4) % 60 + 60) % 60;
// 月建以十二节为界：立春(315°)起寅月，黄经每进 30° 换一月建
const sector = Math.floor(norm360(solarLongitude(date) - 315) / 30);
const monthBranchIdx = (2 + sector) % 12;
// 月干：甲己丙作首（寅月），寅支序=2
const yinStem = [2, 4, 6, 8, 0][(yearIdx % 10) % 5]?? 2;
const monthStemIdx = (yinStem + ((monthBranchIdx - 2 + 12) % 12)) % 10;
// 日柱：23 时晚子时换日——23:00 起按次日日干支装卦（时支仍为子，时干随次日日干起）
const dayDate = h >= 23 ? new Date(Date.UTC(y, mo - 1, d + 1)) : bj;
const dayIdx = ((jdn(dayDate.getUTCFullYear(), dayDate.getUTCMonth() + 1, dayDate.getUTCDate()) + 49) % 60 + 60) % 60;
const hourBranchIdx = Math.floor(((h + 1) % 24) / 2);
const ziStem = [0, 2, 4, 6, 8][(dayIdx % 10) % 5]?? 0;
const hourStemIdx = (ziStem + hourBranchIdx) % 10;
const xunHead = Math.floor(dayIdx / 10) * 10;
const kong = [BRANCHES[(xunHead + 10) % 12]?? "", BRANCHES[(xunHead + 11) % 12]?? ""];
const pad = (n: number) => String(n).padStart(2, "0");
return {
year: gz(yearIdx),
month: `${STEMS[monthStemIdx]}${BRANCHES[monthBranchIdx]}`,
day: gz(dayIdx),
hour: `${STEMS[hourStemIdx]}${BRANCHES[hourBranchIdx]}`,
monthBranch: BRANCHES[monthBranchIdx]?? "",
dayBranch: BRANCHES[dayIdx % 12]?? "",
dayStem: STEMS[dayIdx % 10]?? "",
xunKong: kong,
dateLabel: `${y}-${pad(mo)}-${pad(d)} ${pad(h)}:${pad(bj.getUTCMinutes())}（北京时间）`,
};
}

const LIUSHEN = ["青龙", "朱雀", "勾陈", "腾蛇", "白虎", "玄武"];
function liushenStart(dayStem: string): number {
if ("甲乙".includes(dayStem)) return 0;
if ("丙丁".includes(dayStem)) return 1;
if (dayStem === "戊") return 2;
if (dayStem === "己") return 3;
if ("庚辛".includes(dayStem)) return 4;
return 5;
}
const chong = (a: string, b: string) =>
Math.abs(BRANCHES.indexOf(a) - BRANCHES.indexOf(b)) === 6;

export interface LineInfo {
pos: number; value: number; yang: boolean; moving: boolean;
liushen: string; liuqin: string; najia: string; branch: string; element: string;
shiYing: string; wangShuai: string; states: string[];
fushen: string | null;
marks: string[];
changed: { yang: boolean; liuqin: string; najia: string; element: string} | null;
}
export interface Chart {
pillars: Pillars;
benName: string; bianName: string | null;
palace: string; palaceElement: string; stage: string;
shi: number; ying: number;
upper: string; lower: string;
lines: LineInfo[]; // 初爻→上爻
movingCount: number;
guaShen: { branch: string; element: string; liuqin: string };
shenSha: { name: string; branch: string; note: string }[];
patterns: { tag: string; detail: string }[];
}

function najiaOf(lines: number[]): { stem: string; branch: string}[] {
const lower = TRIGRAMS[trigramOf(lines.slice(0, 3))];
const upper = TRIGRAMS[trigramOf(lines.slice(3, 6))];
const out: { stem: string; branch: string}[] = [];
for (let i = 0; i < 3; i++) out.push({ stem: lower?.inner[0]?? "", branch: lower?.inner[i + 1]?? ""});
for (let i = 0; i < 3; i++) out.push({ stem: upper?.outer[0]?? "", branch: upper?.outer[i + 1]?? ""});
return out;
}


// ---- 派生状态（参考 woniu336/liuyao、1eakkkk/liuyao-tool 的盘面规则标签思路，按传统规则自实现）----
const TOMB: Record<string, string> = { 木: "未", 火: "戌", 金: "丑", 水: "辰", 土: "辰" };
const JIN: Record<string, string> = { 寅: "卯", 巳: "午", 申: "酉", 亥: "子", 丑: "辰", 辰: "未", 未: "戌" };
const genOf = (a: string, b: string) => (GEN.indexOf(a) + 1) % 5 === GEN.indexOf(b); // a 生 b
const keOf = (a: string, b: string) => (GEN.indexOf(a) + 2) % 5 === GEN.indexOf(b); // a 克 b
const LIUHE = ["天地否", "水泽节", "泽水困", "山火贲", "地雷复", "雷火丰", "火山旅", "雷地豫"];
const LIUCHONG = ["乾为天", "坤为地", "震为雷", "巽为风", "坎为水", "离为火", "艮为山", "兑为泽", "天雷无妄", "雷天大壮"];
const SANHE: [string[], string][] = [
  [["申", "子", "辰"], "申子辰三合水局"], [["亥", "卯", "未"], "亥卯未三合木局"],
  [["寅", "午", "戌"], "寅午戌三合火局"], [["巳", "酉", "丑"], "巳酉丑三合金局"],
];
function shenShaOf(p: Pillars): { name: string; branch: string; note: string }[] {
  const day = p.dayBranch, stem = p.dayStem;
  const triad = (groups: [string, string][]) => groups.find(([g]) => g.includes(day))?.[1] ?? "";
  const yima = triad([["申子辰", "寅"], ["寅午戌", "申"], ["巳酉丑", "亥"], ["亥卯未", "巳"]]);
  const taohua = triad([["申子辰", "酉"], ["寅午戌", "卯"], ["巳酉丑", "午"], ["亥卯未", "子"]]);
  const jiangxing = triad([["申子辰", "子"], ["寅午戌", "午"], ["巳酉丑", "酉"], ["亥卯未", "卯"]]);
  const huagai = triad([["申子辰", "辰"], ["寅午戌", "戌"], ["巳酉丑", "丑"], ["亥卯未", "未"]]);
  const guiren: Record<string, string> = { 甲: "丑未", 戊: "丑未", 庚: "丑未", 乙: "子申", 己: "子申", 丙: "亥酉", 丁: "亥酉", 壬: "卯巳", 癸: "卯巳", 辛: "寅午" };
  const lu: Record<string, string> = { 甲: "寅", 乙: "卯", 丙: "巳", 丁: "午", 戊: "巳", 己: "午", 庚: "申", 辛: "酉", 壬: "亥", 癸: "子" };
  const yangren: Record<string, string> = { 甲: "卯", 乙: "辰", 丙: "午", 丁: "未", 戊: "午", 己: "未", 庚: "酉", 辛: "戌", 壬: "子", 癸: "丑" };
  return [
    { name: "驿马", branch: yima, note: "主走动、迁移、出行变动" },
    { name: "桃花", branch: taohua, note: "主情缘、人缘、异性缘" },
    { name: "将星", branch: jiangxing, note: "主权柄、决断、掌控力" },
    { name: "华盖", branch: huagai, note: "主才艺、孤高、宗教玄学缘" },
    { name: "天乙贵人", branch: guiren[stem] ?? "", note: "主贵人相助、逢凶化吉" },
    { name: "禄神", branch: lu[stem] ?? "", note: "主俸禄、财源、衣食" },
    { name: "羊刃", branch: yangren[stem] ?? "", note: "主刚烈、刑伤、竞争，宜慎" },
  ].filter((x) => x.branch);
}

/** values: 六爻自初至上，每爻 6老阴 7少阳 8少阴 9老阳 */
export function buildChart(values: number[], at: Date): Chart {
const pillars = pillarsAt(at);
const yang = values.map((v) => v === 7 || v === 9);
const lines01 = yang.map((v) => (v? 1: 0));
const info = PALACE_MAP.get(lines01.join(""))?? { palace: 0, stage: "本宫", shi: 6, ying: 3};
const palaceTri = TRIGRAMS[info.palace];
const palaceEl = palaceTri?.element?? "金";
const najia = najiaOf(lines01);
const changed01 = lines01.map((v, i) => ((values[i] === 6 || values[i] === 9)? 1 - v: v));
const hasMoving = values.some((v) => v === 6 || v === 9);
const changedNajia = najiaOf(changed01);
const start = liushenStart(pillars.dayStem);
const monthEl = BRANCH_ELEMENT[pillars.monthBranch]?? "土";
const shenSha = shenShaOf(pillars);
const shiYang = yang[info.shi - 1] ?? false;
const guaShenBranch = BRANCHES[((shiYang ? 0 : 6) + info.shi - 1) % 12] ?? "";
const guaShen = { branch: guaShenBranch, element: BRANCH_ELEMENT[guaShenBranch] ?? "", liuqin: relation(palaceEl, BRANCH_ELEMENT[guaShenBranch] ?? "") };
const movingBranches = values.map((v, i) => (v === 6 || v === 9 ? najia[i]?.branch ?? "" : "")).filter(Boolean);

// 伏神：本卦缺失的六亲，于本宫纯卦同位寻之
const present = new Set(najia.map((n) => relation(palaceEl, BRANCH_ELEMENT[n.branch]?? "")));
const pureLines = [...(palaceTri?.lines?? [1, 1, 1]),...(palaceTri?.lines?? [1, 1, 1])];
const pureNajia = najiaOf(pureLines);
const fushenAt = new Map<number, string>();
for (const q of ["父母", "兄弟", "子孙", "妻财", "官鬼"]) {
if (!present.has(q)) {
const idx = pureNajia.findIndex((n) => relation(palaceEl, BRANCH_ELEMENT[n.branch]?? "") === q);
if (idx >= 0) {
const n = pureNajia[idx];
if (n) fushenAt.set(idx, `${q} ${n.stem}${n.branch}${BRANCH_ELEMENT[n.branch]?? ""}`);
}
}
}

const lines: LineInfo[] = values.map((value, i) => {
const n = najia[i]?? { stem: "", branch: ""};
const el = BRANCH_ELEMENT[n.branch]?? "";
const moving = value === 6 || value === 9;
const states: string[] = [];
const isKong = pillars.xunKong.includes(n.branch);
if (isKong) states.push("旬空");
if (chong(n.branch, pillars.monthBranch)) states.push("月破");
if (n.branch === pillars.monthBranch) states.push("临月建");
if (n.branch === pillars.dayBranch) states.push("临日辰");
const ws = wangShuai(monthEl, el);
if (chong(n.branch, pillars.dayBranch)) {
  if (isKong) states.push("冲空");
  else if (moving) states.push("日冲");
  else if (ws === "旺" || ws === "相") states.push("暗动");
  else states.push("日破");
}
const tomb = TOMB[el] ?? "";
if (tomb && pillars.dayBranch === tomb) states.push("日辰墓");
if (tomb && movingBranches.some((b) => b === tomb && b !== n.branch)) states.push("动爻墓");
const cn = changedNajia[i]?? { stem: "", branch: ""};
const cel = BRANCH_ELEMENT[cn.branch]?? "";
const marks: string[] = [];
for (const ss of shenSha) if (ss.branch.includes(n.branch)) marks.push(ss.name);
if (n.branch === guaShenBranch) marks.push("卦身");
if (moving) {
  if (cn.branch === tomb) states.push("化墓");
  if (JIN[n.branch] === cn.branch) marks.push("化进神");
  if (JIN[cn.branch] === n.branch) marks.push("化退神");
  if (cn.branch === n.branch) marks.push("化伏吟");
  if (chong(cn.branch, n.branch)) marks.push("化反吟");
  if (genOf(cel, el)) marks.push("回头生");
  else if (keOf(cel, el)) marks.push("回头克");
  else if (genOf(el, cel)) marks.push("化泄");
  else if (keOf(el, cel)) marks.push("化耗");
}
return {
pos: i + 1, value, yang: yang[i]?? false, moving,
liushen: LIUSHEN[(start + i) % 6]?? "",
liuqin: relation(palaceEl, el),
najia: `${n.stem}${n.branch}`, branch: n.branch, element: el,
shiYing: info.shi === i + 1? "世": info.ying === i + 1? "应": "",
wangShuai: wangShuai(monthEl, el),
states,
fushen: fushenAt.get(i)?? null,
marks,
changed: moving? { yang: changed01[i] === 1, liuqin: relation(palaceEl, cel), najia: `${cn.stem}${cn.branch}`, element: cel}: null,
};
});

const patterns: { tag: string; detail: string }[] = [];
const ben = hexName(lines01);
if (LIUCHONG.includes(ben)) patterns.push({ tag: "六冲卦", detail: `${ben}为六冲卦，主事多冲散、变动，问散事吉、问聚事忌。` });
if (LIUHE.includes(ben)) patterns.push({ tag: "六合卦", detail: `${ben}为六合卦，主和合、牵绊，问合事吉、问散事忌。` });
const allBranches = najia.map((n) => n.branch);
for (const [grp, label] of SANHE) {
  if (grp.every((b) => allBranches.includes(b)) && grp.some((b) => movingBranches.includes(b)))
    patterns.push({ tag: "三合局", detail: `盘中${label}成局，合力汇聚，须看合局五行对用神生克。` });
}
const posName = (i: number) => ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"][i] ?? "";
lines.forEach((l, i) => {
  for (const m of l.marks) {
    if (["化进神", "化退神", "回头生", "回头克", "化泄", "化耗", "化伏吟", "化反吟"].includes(m))
      patterns.push({ tag: m, detail: `${posName(i)}${l.liuqin}${l.najia}${l.element}动化${l.changed?.liuqin ?? ""}${l.changed?.najia ?? ""}${l.changed?.element ?? ""}，为${m}。` });
  }
  for (const st of l.states) {
    if (["暗动", "日破", "冲空", "月破", "日辰墓", "动爻墓", "化墓"].includes(st))
      patterns.push({ tag: st, detail: `${posName(i)}${l.liuqin}${l.najia}${l.element}逢${st}。` });
  }
  if (l.fushen) patterns.push({ tag: "伏神", detail: `${l.fushen}不上卦，伏于${posName(i)}之下，须待飞神空破或值日引出。` });
});
const shiLine = lines[info.shi - 1], yingLine = lines[info.ying - 1];
if (shiLine && yingLine) {
  const rel = genOf(yingLine.element, shiLine.element) ? "应生世（对方/外境助我）"
    : genOf(shiLine.element, yingLine.element) ? "世生应（我付出、耗泄）"
    : keOf(yingLine.element, shiLine.element) ? "应克世（外境压我）"
    : keOf(shiLine.element, yingLine.element) ? "世克应（我能制对方）" : "世应比和（同气相求）";
  patterns.push({ tag: "世应", detail: `世在${posName(info.shi - 1)}${shiLine.liuqin}${shiLine.najia}${shiLine.element}，应在${posName(info.ying - 1)}${yingLine.liuqin}${yingLine.najia}${yingLine.element}，${rel}。` });
}
patterns.push({ tag: "月卦身", detail: `月卦身在${guaShen.branch}${guaShen.element}（${guaShen.liuqin}），${allBranches.includes(guaShen.branch) ? "已上卦" : "未上卦"}，可佐看事体虚实。` });

return {
pillars,
benName: hexName(lines01),
bianName: hasMoving? hexName(changed01): null,
palace: `${palaceTri?.name?? ""}宫`,
palaceElement: palaceEl,
stage: info.stage,
shi: info.shi, ying: info.ying,
upper: TRIGRAMS[trigramOf(lines01.slice(3, 6))]?.name?? "",
lower: TRIGRAMS[trigramOf(lines01.slice(0, 3))]?.name?? "",
lines,
movingCount: values.filter((v) => v === 6 || v === 9).length,
guaShen, shenSha, patterns,
};
}

export function chartToText(question: string, category: string, chart: Chart): string {
const p = chart.pillars;
const rows = [...chart.lines].reverse().map((l) => {
const posName = ["初", "二", "三", "四", "五", "上"][l.pos - 1];
const tags = [...l.states, ...(l.marks ?? [])];
const base = `${posName}爻 ${l.liushen} ${l.liuqin} ${l.najia}${l.element} ${l.yang? "阳": "阴"}${l.moving? (l.value === 9? "（老阳动）": "（老阴动）"): ""}${l.shiYing? ` 【${l.shiYing}】`: ""} 旺衰:${l.wangShuai}${tags.length? ` 状态:${tags.join("/")}`: ""}${l.fushen? ` 伏神:${l.fushen}`: ""}`;
return l.changed? `${base} → 变 ${l.changed.liuqin} ${l.changed.najia}${l.changed.element} ${l.changed.yang? "阳": "阴"}`: base;
});
return [
`所问：${question}（类别：${category}）`,
`起卦时间：${p.dateLabel}；四柱 ${p.year}年 ${p.month}月 ${p.day}日 ${p.hour}时；月建${p.monthBranch}，日辰${p.dayBranch}，旬空${p.xunKong.join("")}`,
`本卦：${chart.benName}（${chart.palace}${chart.palaceElement}，${chart.stage}，世在${chart.shi}爻、应在${chart.ying}爻，上${chart.upper}下${chart.lower}）${chart.bianName? `；变卦：${chart.bianName}`: "；静卦无动爻"}`,
`月卦身${chart.guaShen?.branch ?? ""}${chart.guaShen?.element ?? ""}（${chart.guaShen?.liuqin ?? ""}）；神煞：${(chart.shenSha ?? []).map((x) => `${x.name}临${x.branch}`).join("、")}`,
`盘面格局：${(chart.patterns ?? []).map((x) => x.detail).join(" ")}`,
...rows,
].join("\n");
}

/* ---- 用神 / 原忌仇 / 应期候选（确定性计算，解读须引用） ---- */
export interface YingqiCandidate { branch: string; rule: string; reason: string; target: string }
export interface ChartAnalysis {
  yongshenLabel: string;
  yongshenDesc: string;
  yuan: string[]; ji: string[]; chou: string[];
  yingqi: YingqiCandidate[];
}
const LIUHE_BRANCH: Record<string, string> = { 子: "丑", 丑: "子", 寅: "亥", 亥: "寅", 卯: "戌", 戌: "卯", 辰: "酉", 酉: "辰", 巳: "申", 申: "巳", 午: "未", 未: "午" };
const chongBranch = (b: string) => BRANCHES[(BRANCHES.indexOf(b) + 6) % 12] ?? "";
const POSN = ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"];

export function analyzeChart(chart: Chart, category: string): ChartAnalysis {
  const want: Record<string, { qin: string; label: string }> = {
    事业: { qin: "官鬼", label: "官鬼爻（职位功名）" },
    财运: { qin: "妻财", label: "妻财爻（所求之财）" },
    健康: { qin: "官鬼", label: "官鬼爻（病症，子孙为药）" },
    感情: { qin: "", label: "应爻（对方，兼看妻财/官鬼）" },
    出行: { qin: "", label: "世爻（出行者本人，兼看父母车船）" },
    其他: { qin: "", label: "世爻（问事者本人）" },
  };
  const w = want[category] ?? want["其他"]!;
  let candidates = w.qin ? chart.lines.filter((l) => l.liuqin === w.qin) : [];
  if (!w.qin) {
    const pos = category === "感情" ? chart.ying : chart.shi;
    candidates = chart.lines.filter((l) => l.pos === pos);
  }
  // 两现取舍：动爻优先，其次旺相，其次不空不破
  const score = (l: LineInfo) =>
    (l.moving ? 4 : 0) + (l.wangShuai === "旺" ? 3 : l.wangShuai === "相" ? 2 : 0) +
    (l.states.includes("旬空") || l.states.includes("月破") ? -2 : 0) + (l.shiYing ? 1 : 0);
  const primary = [...candidates].sort((a, b) => score(b) - score(a))[0] ?? null;

  let yongDesc: string;
  let yongBranch = "";
  let yongElement = "";
  if (primary) {
    yongBranch = primary.branch; yongElement = primary.element;
    yongDesc = `${POSN[primary.pos - 1]} ${primary.liuqin} ${primary.najia}${primary.element}（${primary.wangShuai}${primary.moving ? "·动" : "·静"}${primary.states.length ? "·" + primary.states.join("/") : ""}）${candidates.length > 1 ? `，用神${candidates.length}现按动/旺/不空破取此爻` : ""}`;
  } else {
    // 用神不上卦：寻伏神
    const fu = chart.lines.find((l) => l.fushen?.startsWith(w.qin));
    if (fu?.fushen) {
      const m = fu.fushen.match(/([子丑寅卯辰巳午未申酉戌亥])([金木水火土])/);
      yongBranch = m?.[1] ?? ""; yongElement = m?.[2] ?? "";
      yongDesc = `${w.qin}不上卦，伏于${POSN[fu.pos - 1]}之下（${fu.fushen}），须待飞神空破或值日引出`;
    } else {
      yongDesc = `${w.qin}不上卦且伏神未明，以日月为用参看`;
    }
  }

  const roleOf = (el: string) => {
    if (!yongElement || el === yongElement) return "";
    if (genOf(el, yongElement)) return "yuan";
    if (keOf(el, yongElement)) return "ji";
    if (genOf(yongElement, el)) return ""; // 用神所生（泄）
    return "chou"; // 克原神生忌神
  };
  const yuan: string[] = [], ji: string[] = [], chou: string[] = [];
  for (const l of chart.lines) {
    if (primary && l.pos === primary.pos) continue;
    const r = roleOf(l.element);
    const tag = `${POSN[l.pos - 1]}${l.liuqin}${l.najia}${l.element}${l.moving ? "动" : ""}`;
    if (r === "yuan") yuan.push(tag); else if (r === "ji") ji.push(tag); else if (r === "chou") chou.push(tag);
  }

  const yingqi: YingqiCandidate[] = [];
  const add = (branch: string, rule: string, reason: string, target: string) => {
    if (branch && !yingqi.some((y) => y.branch === branch && y.rule === rule))
      yingqi.push({ branch, rule, reason, target });
  };
  if (primary) {
    const b = primary.branch, t = `用神${primary.liuqin}${primary.najia}`;
    const wang = primary.wangShuai === "旺" || primary.wangShuai === "相";
    if (primary.states.includes("旬空")) {
      add(b, "出空填实", `${t}逢旬空，待${b}日/月出空填实应事`, t);
      add(chongBranch(b), "冲空", `${t}空逢${chongBranch(b)}冲，冲空则实`, t);
    }
    if (primary.states.includes("月破")) {
      add(LIUHE_BRANCH[b] ?? "", "破而逢合", `${t}月破，待${LIUHE_BRANCH[b]}合之或出月应事`, t);
      add(b, "实破逢值", `${t}月破，逢${b}值日实破`, t);
    }
    if (!primary.moving && wang) add(chongBranch(b), "静旺逢冲", `${t}静而旺相，逢${chongBranch(b)}冲起应事`, t);
    if (!primary.moving && !wang) add(b, "静衰逢值", `${t}静而休囚，逢${b}值日/得生扶应事`, t);
    if (primary.moving) {
      add(LIUHE_BRANCH[b] ?? "", "动而逢合", `${t}发动，逢${LIUHE_BRANCH[b]}合住应事`, t);
      add(b, "动而逢值", `${t}发动，逢${b}值日应事`, t);
    }
    const tomb = TOMB[primary.element] ?? "";
    if (primary.states.some((s) => s.includes("墓")) && tomb)
      add(chongBranch(tomb), "入墓逢冲", `${t}入${tomb}墓，待${chongBranch(tomb)}冲开墓库`, t);
  } else if (yongBranch) {
    add(yongBranch, "伏神逢值", `伏神${yongBranch}值日引出`, "伏神");
    add(chongBranch(yongBranch), "冲飞露伏", `逢${chongBranch(yongBranch)}冲飞神，伏神得露`, "伏神");
  }
  for (const l of chart.lines) {
    if (!l.moving || (primary && l.pos === primary.pos)) continue;
    const t = `${POSN[l.pos - 1]}动爻${l.liuqin}${l.najia}`;
    add(LIUHE_BRANCH[l.branch] ?? "", "动爻逢合", `${t}逢${LIUHE_BRANCH[l.branch]}合，事态落定`, t);
    if (l.states.includes("旬空")) add(l.branch, "动而化空出空", `${t}旬空，待${l.branch}出空`, t);
    if (l.changed && chart.pillars.xunKong.includes(l.changed.najia.slice(1)))
      add(l.changed.najia.slice(1), "化空出空", `${t}化空，待${l.changed.najia.slice(1)}出空应事`, t);
  }
  if (!yingqi.length && primary)
    add(primary.branch, "用神逢值", `用神逢${primary.branch}值日/月参看`, "用神");

  return { yongshenLabel: w.label, yongshenDesc: yongDesc, yuan, ji, chou, yingqi: yingqi.slice(0, 8) };
}

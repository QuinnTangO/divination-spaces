// 七政四余（果老星宗）确定性排盘引擎，自实现。
// 口径：时加太阳数至卯安命、命度同络、太阴安身、十二宫自命宫逆布；
// 日月五星取地心视黄经（astronomy-engine），罗计取平交点、月孛取平远地点、
// 紫炁依《七政算内篇》均速模型；二十八宿以角宿一（Spica）距星定界、传统宿度、随岁差移动。
// 回归制 / 恒星制双口径可切换，流派差异在页面明示。AI 只解读此盘，不得改盘。
// 开源参考（只核对口径，未复制代码）：Brhiza/mingyu（MIT）、mingge.org 七政四余排盘。
import * as Astronomy from "astronomy-engine";

export const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
export const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
// 黄经 0°起每 30°一宫（西洋星座名仅作对照），宫支依次戌酉申未午巳辰卯寅丑子亥
export const SIGNS = ["白羊", "金牛", "双子", "巨蟹", "狮子", "处女", "天秤", "天蝎", "射手", "摩羯", "宝瓶", "双鱼"];
export const PALACE_NAMES = ["命宫", "财帛", "兄弟", "田宅", "男女", "奴仆", "夫妻", "疾厄", "迁移", "官禄", "福德", "相貌"];
const BRANCH_DIRECTION = ["北", "东北", "东北", "东", "东南", "东南", "南", "西南", "西南", "西", "西北", "西北"];
// 五行相生序 木→火→土→金→水→木
const GEN = ["木", "火", "土", "金", "水"];

export interface StarDef { key: string; name: string; short: string; element: string; body?: Astronomy.Body }
export const STAR_DEFS: StarDef[] = [
  { key: "sun", name: "太阳", short: "日", element: "火", body: Astronomy.Body.Sun },
  { key: "moon", name: "太阴", short: "月", element: "水", body: Astronomy.Body.Moon },
  { key: "jupiter", name: "岁星", short: "木", element: "木", body: Astronomy.Body.Jupiter },
  { key: "mars", name: "荧惑", short: "火", element: "火", body: Astronomy.Body.Mars },
  { key: "saturn", name: "镇星", short: "土", element: "土", body: Astronomy.Body.Saturn },
  { key: "venus", name: "太白", short: "金", element: "金", body: Astronomy.Body.Venus },
  { key: "mercury", name: "辰星", short: "水", element: "水", body: Astronomy.Body.Mercury },
  { key: "ziqi", name: "紫炁", short: "气", element: "木" },
  { key: "yuebei", name: "月孛", short: "孛", element: "水" },
  { key: "rahu", name: "罗睺", short: "罗", element: "火" },
  { key: "ketu", name: "计都", short: "计", element: "土" },
];
const starByShort = (s: string) => STAR_DEFS.find((d) => d.short === s);

// 宫主（乐宫主）：子丑土、寅亥木、卯戌火、辰酉金、巳申水、午日、未月
const PALACE_LORD = ["土", "土", "木", "火", "金", "水", "日", "月", "水", "金", "火", "木"];
// 《星学大成》庙旺喜乐歌（个别字有异文，页面明示所据）
const MIAO: Record<string, string[]> = {
  土: ["丑"], 罗: ["寅"], 火: ["卯"], 金: ["辰"], 计: ["巳", "亥"], 水: ["午"],
  孛: ["未"], 气: ["申"], 日: ["戌"], 月: ["戌"], 木: ["亥"],
};
const WANG: Record<string, string[]> = {
  火: ["子", "丑"], 孛: ["寅"], 土: ["卯", "辰"], 罗: ["卯"], 计: ["卯", "戌"],
  水: ["巳"], 日: ["巳"], 金: ["午", "亥"], 木: ["未", "亥"], 气: ["亥"], 月: ["酉"],
};
const LE: Record<string, string[]> = {
  土: ["子", "丑"], 金: ["辰", "酉"], 月: ["未"], 日: ["午"], 火: ["卯", "戌"],
  水: ["巳", "申"], 木: ["亥", "寅"], 罗: ["午"], 计: ["子"], 气: ["戌"], 孛: ["辰"],
};

// 二十八宿：[宿名, 全名, 宿主曜, 宿度（古度，周天 365.25 度）]
const MANSIONS: [string, string, string, number][] = [
  ["角", "角木蛟", "木", 12], ["亢", "亢金龙", "金", 9], ["氐", "氐土貉", "土", 15],
  ["房", "房日兔", "日", 5], ["心", "心月狐", "月", 5], ["尾", "尾火虎", "火", 18],
  ["箕", "箕水豹", "水", 11], ["斗", "斗木獬", "木", 26], ["牛", "牛金牛", "金", 8],
  ["女", "女土蝠", "土", 12], ["虚", "虚日鼠", "日", 10], ["危", "危月燕", "月", 17],
  ["室", "室火猪", "火", 16], ["壁", "壁水貐", "水", 9], ["奎", "奎木狼", "木", 16],
  ["娄", "娄金狗", "金", 12], ["胃", "胃土雉", "土", 14], ["昴", "昴日鸡", "日", 11],
  ["毕", "毕月乌", "月", 16], ["觜", "觜火猴", "火", 2], ["参", "参水猿", "水", 9],
  ["井", "井木犴", "木", 33], ["鬼", "鬼金羊", "金", 4], ["柳", "柳土獐", "土", 15],
  ["星", "星日马", "日", 7], ["张", "张月鹿", "月", 18], ["翼", "翼火蛇", "火", 18],
  ["轸", "轸水蚓", "水", 17],
];
const MANSION_TOTAL = MANSIONS.reduce((s, m) => s + m[3], 0); // 365

const norm = (x: number) => ((x % 360) + 360) % 360;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
export const branchOfLon = (lon: number) => (10 - Math.floor(norm(lon) / 30) + 12) % 12;
const signOfLon = (lon: number) => Math.floor(norm(lon) / 30) % 12;
const palaceIndexOf = (mingBranch: number, branch: number) => (mingBranch - branch + 12) % 12;

/** 角宿一 Spica 黄经（J2000 约 203.83°），随岁差每年约 +0.01397° */
function spicaLon(date: Date): number {
  const years = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / (365.25 * 86400_000);
  return norm(203.83 + 0.013969 * years);
}

export interface MansionHit { name: string; full: string; lord: string; degree: number; width: number }
export function mansionOf(lonTropical: number, date: Date): MansionHit {
  const rel = norm(lonTropical - spicaLon(date)) * (MANSION_TOTAL / 360); // 换算古度
  let acc = 0;
  for (const [name, full, lord, width] of MANSIONS) {
    if (rel < acc + width) return { name, full, lord, degree: rel - acc, width };
    acc += width;
  }
  const last = MANSIONS[MANSIONS.length - 1]!;
  return { name: last[0], full: last[1], lord: last[2], degree: rel - (acc - last[3]), width: last[3] };
}

/** 二十八宿在当前口径黄经下的起始位置（供轮盘外环绘制） */
export function mansionSegments(date: Date, frameOffset: number) {
  const start = spicaLon(date) - frameOffset;
  let acc = 0;
  return MANSIONS.map(([name, full, lord, width]) => {
    const seg = { name, full, lord, startLon: norm(start + acc * (360 / MANSION_TOTAL)), widthDeg: width * (360 / MANSION_TOTAL), widthGu: width };
    acc += width;
    return seg;
  });
}

function julianCenturies(date: Date): number {
  const jd = date.getTime() / 86400_000 + 2440587.5;
  return (jd - 2451545.0) / 36525;
}

/** 罗睺平升交点（Meeus 平交点多项式） */
function meanNodeLon(date: Date): number {
  const t = julianCenturies(date);
  return norm(125.0445479 - 1934.1362891 * t + 0.0020754 * t * t + (t ** 3) / 467441 - (t ** 4) / 60616000);
}
/** 月孛平远地点 = 月球平近地点经 + 180° */
function meanApogeeLon(date: Date): number {
  const t = julianCenturies(date);
  const perigee = 83.3532465 + 4069.0137287 * t - 0.01032 * t * t - (t ** 3) / 80053 + (t ** 4) / 18999000;
  return norm(perigee + 180);
}
/** 紫炁：《七政算内篇》以至元辛巳（1280）冬至为元、周积 10227.1792 日的均速模型 */
function ziqiLon(date: Date): number {
  const epochJdUtc = 2188925.56 - (116 + 25 / 60) / 360; // 1280 冬至北京地方时换算世界时
  const epochMs = (epochJdUtc - 2440587.5) * 86400_000;
  const cycleDays = 10227.1792;
  const origin = 270 - deg(Math.atan(Math.tan(rad(10 * (360 / 365.2575))) * Math.cos(rad(23.533))));
  const elapsed = (date.getTime() - epochMs) / 86400_000 + 1256.5224;
  return norm(origin + (elapsed % cycleDays) * (360 / cycleDays));
}

export function starLongitudes(date: Date): Map<string, { lon: number; speed: number }> {
  const out = new Map<string, { lon: number; speed: number }>();
  const lonAt = (def: StarDef, d: Date): number => {
    if (def.body !== undefined) {
      const v = Astronomy.GeoVector(def.body, Astronomy.MakeTime(d), true);
      return norm(Astronomy.Ecliptic(v).elon);
    }
    if (def.key === "rahu") return meanNodeLon(d);
    if (def.key === "ketu") return norm(meanNodeLon(d) + 180);
    if (def.key === "yuebei") return meanApogeeLon(d);
    return ziqiLon(d);
  };
  for (const def of STAR_DEFS) {
    const lon = lonAt(def, date);
    const before = lonAt(def, new Date(date.getTime() - 43200_000));
    const after = lonAt(def, new Date(date.getTime() + 43200_000));
    let delta = norm(after - before);
    if (delta > 180) delta -= 360;
    out.set(def.key, { lon, speed: delta }); // 度/日
  }
  return out;
}

/** 均时差（分钟，近似式，误差约 1 分钟内） */
function equationOfTimeMin(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const n = Math.floor((date.getTime() - start) / 86400_000);
  const b = rad((360 / 365) * (n - 81));
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}

function jdn(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
const gzOf = (idx: number) => `${STEMS[((idx % 10) + 10) % 10]}${BRANCHES[((idx % 12) + 12) % 12]}`;
const JIE: [number, number, number][] = [
  [1, 6, 1], [2, 4, 2], [3, 6, 3], [4, 5, 4], [5, 6, 5], [6, 6, 6],
  [7, 7, 7], [8, 8, 8], [9, 8, 9], [10, 8, 10], [11, 8, 11], [12, 7, 0],
];

export interface BirthInput {
  birthDate: string; // YYYY-MM-DD（出生地钟表日期）
  birthTime: string; // HH:MM（出生地钟表时间）
  tzOffsetMin: number; // 出生地时区相对 UTC 的分钟数
  lat: number;
  lon: number;
  gender: "男" | "女";
  frame: "回归" | "恒星";
  hourMode: "真太阳时" | "钟表时";
}

export interface StarPlacement {
  key: string; name: string; short: string; element: string;
  lon: number; // 当前口径黄经
  lonTropical: number;
  branch: string; degreeInPalace: number; palaceName: string;
  xiu: string; xiuFull: string; xiuDegree: number;
  dignity: string[]; retro: boolean; speed: number;
}

function dignityOf(short: string, branch: string): string[] {
  const out: string[] = [];
  if (MIAO[short]?.includes(branch)) out.push("庙");
  if (WANG[short]?.includes(branch)) out.push("旺");
  if (LE[short]?.includes(branch)) out.push("乐");
  const opp = BRANCHES[(BRANCHES.indexOf(branch) + 6) % 12]!;
  if (!out.length && (MIAO[short]?.includes(opp) || LE[short]?.includes(opp))) out.push("陷");
  return out.length ? out : ["平"];
}

function placeStars(date: Date, frameOffset: number, mingBranch: number): StarPlacement[] {
  const lons = starLongitudes(date);
  return STAR_DEFS.map((def) => {
    const { lon: lonTropical, speed } = lons.get(def.key)!;
    const lon = norm(lonTropical - frameOffset);
    const branchIdx = branchOfLon(lon);
    const branch = BRANCHES[branchIdx]!;
    const xiu = mansionOf(lonTropical, date);
    return {
      key: def.key, name: def.name, short: def.short, element: def.element,
      lon, lonTropical, branch, degreeInPalace: norm(lon) % 30,
      palaceName: PALACE_NAMES[palaceIndexOf(mingBranch, branchIdx)]!,
      xiu: xiu.name, xiuFull: xiu.full, xiuDegree: xiu.degree,
      dignity: dignityOf(def.short, branch),
      retro: def.key === "rahu" || def.key === "ketu" ? true : speed < 0,
      speed,
    };
  });
}

/** 十干化曜 + 化曜十神（禄暗福耗荫贵刑印囚权） */
const HUAYAO_CYCLE = ["火", "孛", "木", "金", "土", "月", "水", "气", "计", "罗"];
const HUAYAO_GODS = ["禄", "暗", "福", "耗", "荫", "贵", "刑", "印", "囚", "权"];
export function huayaoOf(stemIdx: number) {
  return HUAYAO_GODS.map((god, i) => {
    const short = HUAYAO_CYCLE[(stemIdx + i) % 10]!;
    return { god, short, name: starByShort(short)?.name ?? short, lucky: ["禄", "福", "荫", "贵", "印", "权"].includes(god) };
  });
}

/** 恩用仇难：以度主五行为我，恩=生我、用=我生、仇=我克、难=克我；日月按喜忌特例补注 */
function enYongChouNan(baseShort: string) {
  const base = starByShort(baseShort);
  const el = base?.element ?? "木";
  const i = GEN.indexOf(el);
  const rel = {
    en: GEN[(i + 4) % 5]!, yong: GEN[(i + 1) % 5]!, chou: GEN[(i + 2) % 5]!, nan: GEN[(i + 3) % 5]!,
  };
  const names = (e: string) => STAR_DEFS.filter((d) => d.element === e).map((d) => d.name);
  return {
    baseShort, baseName: base?.name ?? baseShort, baseElement: el,
    en: { element: rel.en, stars: names(rel.en) },
    yong: { element: rel.yong, stars: names(rel.yong) },
    chou: { element: rel.chou, stars: names(rel.chou) },
    nan: { element: rel.nan, stars: names(rel.nan) },
  };
}

export interface Chart {
  frame: "回归" | "恒星";
  frameOffset: number;
  utcIso: string;
  trueSolar: { offsetMin: number; clockLabel: string; trueLabel: string; hourBranch: string; hourBranchClock: string };
  pillars: { year: string; month: string; day: string; hour: string };
  ming: { branch: string; degreeInPalace: number; lon: number; xiu: string; xiuFull: string; xiuDegree: number; lord: string; lordName: string; degreeLord: string; degreeLordName: string; direction: string };
  shen: { branch: string; degreeInPalace: number; xiu: string; xiuFull: string; xiuDegree: number; lord: string; lordName: string };
  stars: StarPlacement[];
  palaces: { branch: string; name: string; lord: string; lordName: string; direction: string; starKeys: string[]; isMing: boolean; isShen: boolean }[];
  mansions: ReturnType<typeof mansionSegments>;
  enYong: ReturnType<typeof enYongChouNan>;
  huayaoBirth: ReturnType<typeof huayaoOf>;
  dayStemHuayao: string;
  patterns: { name: string; detail: string; level: "吉" | "凶" | "中" }[];
  daxian: { palaceName: string; branch: string; years: number; startAge: number; endAge: number; startYear: number; endYear: number; starNames: string[]; lordName: string }[];
  western: {
    sun: { sign: string; degree: number }; moon: { sign: string; degree: number };
    asc: { sign: string; degree: number; branch: string }; mc: { sign: string; degree: number };
    aspects: { a: string; b: string; type: string; angle: number; orb: number }[];
  };
  notes: string[];
}

export function buildChart(input: BirthInput): Chart {
  const [y = 2000, mo = 1, d = 1] = input.birthDate.split("-").map(Number);
  const [hh = 12, mm = 0] = input.birthTime.split(":").map(Number);
  const utcMs = Date.UTC(y, mo - 1, d, hh, mm) - input.tzOffsetMin * 60_000;
  const date = new Date(utcMs);

  // 真太阳时：经度差（相对时区中央经线）+ 均时差
  const centralMeridian = (input.tzOffsetMin / 60) * 15;
  const offsetMin = (input.lon - centralMeridian) * 4 + equationOfTimeMin(date);
  const trueMs = Date.UTC(y, mo - 1, d, hh, mm) + offsetMin * 60_000;
  const trueDate = new Date(trueMs);
  const hourBranchOf = (hour: number, minute: number) => Math.floor((((hour + minute / 60) + 1) % 24) / 2);
  const hourBranchClockIdx = hourBranchOf(hh, mm);
  const hourBranchTrueIdx = hourBranchOf(trueDate.getUTCHours(), trueDate.getUTCMinutes());
  const hourBranchIdx = input.hourMode === "真太阳时" ? hourBranchTrueIdx : hourBranchClockIdx;

  const frameOffset = input.frame === "恒星" ? norm(spicaLon(date) - 180) : 0;

  const lons = starLongitudes(date);
  const sunLonTropical = lons.get("sun")!.lon;
  const sunLon = norm(sunLonTropical - frameOffset);
  const sunBranchIdx = branchOfLon(sunLon);
  // 安命：时加太阳，数至卯（卯支序 3）
  const mingBranchIdx = ((sunBranchIdx + 3 - hourBranchIdx) % 12 + 12) % 12;
  const mingDegree = norm(sunLon) % 30; // 命度同络：与太阳宫内同度
  const mingLon = norm(signOfLon(mingDegree + ((10 - mingBranchIdx + 12) % 12) * 30) * 30 + mingDegree);
  const mingLonTropical = norm(mingLon + frameOffset);
  const mingXiu = mansionOf(mingLonTropical, date);

  const stars = placeStars(date, frameOffset, mingBranchIdx);
  const moon = stars.find((s) => s.key === "moon")!;
  const shenBranchIdx = BRANCHES.indexOf(moon.branch);

  const palaces = BRANCHES.map((branch, idx) => ({
    branch,
    name: PALACE_NAMES[palaceIndexOf(mingBranchIdx, idx)]!,
    lord: PALACE_LORD[idx]!,
    lordName: starByShort(PALACE_LORD[idx]!)?.name ?? PALACE_LORD[idx]!,
    direction: BRANCH_DIRECTION[idx]!,
    starKeys: stars.filter((s) => s.branch === branch).map((s) => s.key),
    isMing: idx === mingBranchIdx,
    isShen: idx === shenBranchIdx,
  }));

  // 干支四柱（年以立春近似、月以节气近似日、时支按所选口径）
  const yearForPillar = mo < 2 || (mo === 2 && d < 4) ? y - 1 : y;
  const yearIdx = ((yearForPillar - 4) % 60 + 60) % 60;
  let monthBranchIdx = 0;
  for (const [jm, jd, jb] of JIE) if (mo > jm || (mo === jm && d >= jd)) monthBranchIdx = jb;
  if (mo === 1 && d < 6) monthBranchIdx = 0;
  const yinStem = [2, 4, 6, 8, 0][(yearIdx % 10) % 5] ?? 2;
  const monthStemIdx = (yinStem + ((monthBranchIdx - 2 + 12) % 12)) % 10;
  const dayIdx = ((jdn(y, mo, d) + 49) % 60 + 60) % 60;
  const ziStem = [0, 2, 4, 6, 8][(dayIdx % 10) % 5] ?? 0;
  const hourStemIdx = (ziStem + hourBranchIdx) % 10;

  const mingLord = PALACE_LORD[mingBranchIdx]!;
  const degreeLord = mingXiu.lord;
  const enYong = enYongChouNan(degreeLord);

  // 洞微大限：命宫年数 = 10 + 太阳宫内度/3（10–20 年浮动），余宫依歌诀定数，限序地支顺行
  const DAXIAN_YEARS: Record<string, number> = {
    相貌: 10, 福德: 11, 官禄: 15, 迁移: 8, 疾厄: 7, 夫妻: 11,
    奴仆: 4.5, 男女: 4.5, 田宅: 4.5, 兄弟: 5, 财帛: 5,
  };
  const daxian: Chart["daxian"] = [];
  let ageCursor = 0;
  for (let i = 0; i < 12; i++) {
    const branchIdx = (mingBranchIdx + i) % 12;
    const palaceName = PALACE_NAMES[palaceIndexOf(mingBranchIdx, branchIdx)]!;
    const years = i === 0 ? 10 + mingDegree / 3 : (DAXIAN_YEARS[palaceName] ?? 5);
    daxian.push({
      palaceName, branch: BRANCHES[branchIdx]!, years: Math.round(years * 10) / 10,
      startAge: Math.round(ageCursor * 10) / 10, endAge: Math.round((ageCursor + years) * 10) / 10,
      startYear: y + Math.floor(ageCursor), endYear: y + Math.floor(ageCursor + years),
      starNames: stars.filter((s) => s.branch === BRANCHES[branchIdx]).map((s) => s.name),
      lordName: starByShort(PALACE_LORD[branchIdx]!)?.name ?? "",
    });
    ageCursor += years;
  }

  // 西洋参考：上升 / 中天 / 相位（仅供参考）
  const lstHours = norm(Astronomy.SiderealTime(Astronomy.MakeTime(date)) + input.lon / 15) / 15;
  const ramc = rad(lstHours * 15);
  const eps = rad(23.4393);
  const ascLon = norm(deg(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(rad(input.lat)) * Math.sin(eps)))));
  const mcLon = norm(deg(Math.atan2(Math.tan(ramc), Math.cos(eps))) + (Math.cos(ramc) < 0 ? 180 : 0));
  const westernStars = stars.filter((s) => ["sun", "moon", "jupiter", "mars", "saturn", "venus", "mercury"].includes(s.key));
  const ASPECTS: [string, number, number][] = [["合相", 0, 8], ["六合", 60, 4], ["刑相", 90, 6], ["拱相", 120, 6], ["冲相", 180, 8]];
  const aspects: Chart["western"]["aspects"] = [];
  for (let i = 0; i < westernStars.length; i++) {
    for (let j = i + 1; j < westernStars.length; j++) {
      const a = westernStars[i]!, b = westernStars[j]!;
      let diff = Math.abs(norm(a.lonTropical - b.lonTropical));
      if (diff > 180) diff = 360 - diff;
      for (const [type, angle, orb] of ASPECTS) {
        if (Math.abs(diff - angle) <= orb) aspects.push({ a: a.name, b: b.name, type, angle, orb: Math.round(Math.abs(diff - angle) * 10) / 10 });
      }
    }
  }

  const patterns = detectPatterns(stars, mingBranchIdx, shenBranchIdx, enYong, mingLord, degreeLord);

  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    frame: input.frame,
    frameOffset: Math.round(frameOffset * 100) / 100,
    utcIso: date.toISOString(),
    trueSolar: {
      offsetMin: Math.round(offsetMin),
      clockLabel: `${pad(hh)}:${pad(mm)}`,
      trueLabel: `${pad(trueDate.getUTCHours())}:${pad(trueDate.getUTCMinutes())}`,
      hourBranch: BRANCHES[hourBranchIdx]!,
      hourBranchClock: BRANCHES[hourBranchClockIdx]!,
    },
    pillars: {
      year: gzOf(yearIdx),
      month: `${STEMS[monthStemIdx]}${BRANCHES[monthBranchIdx]}`,
      day: gzOf(dayIdx),
      hour: `${STEMS[hourStemIdx]}${BRANCHES[hourBranchIdx]}`,
    },
    ming: {
      branch: BRANCHES[mingBranchIdx]!, degreeInPalace: mingDegree, lon: mingLon,
      xiu: mingXiu.name, xiuFull: mingXiu.full, xiuDegree: mingXiu.degree,
      lord: mingLord, lordName: starByShort(mingLord)?.name ?? mingLord,
      degreeLord, degreeLordName: starByShort(degreeLord)?.name ?? degreeLord,
      direction: BRANCH_DIRECTION[mingBranchIdx]!,
    },
    shen: {
      branch: moon.branch, degreeInPalace: moon.degreeInPalace,
      xiu: moon.xiu, xiuFull: moon.xiuFull, xiuDegree: moon.xiuDegree,
      lord: PALACE_LORD[shenBranchIdx]!, lordName: starByShort(PALACE_LORD[shenBranchIdx]!)?.name ?? "",
    },
    stars, palaces,
    mansions: mansionSegments(date, frameOffset),
    enYong,
    huayaoBirth: huayaoOf(yearIdx % 10),
    dayStemHuayao: HUAYAO_CYCLE[dayIdx % 10]!,
    patterns, daxian,
    western: {
      sun: { sign: SIGNS[signOfLon(sunLonTropical)]!, degree: norm(sunLonTropical) % 30 },
      moon: { sign: SIGNS[signOfLon(moon.lonTropical)]!, degree: norm(moon.lonTropical) % 30 },
      asc: { sign: SIGNS[signOfLon(ascLon)]!, degree: norm(ascLon) % 30, branch: BRANCHES[branchOfLon(ascLon)]! },
      mc: { sign: SIGNS[signOfLon(mcLon)]!, degree: norm(mcLon) % 30 },
      aspects,
    },
    notes: [
      input.frame === "恒星"
        ? `恒星制：黄经已减岁差校正约 ${frameOffset.toFixed(1)}°（角宿一定界），与回归制命宫可能差一宫。`
        : "回归制：以春分点为戌宫初度；恒星制一派命宫可能差一宫，可切换对照。",
      `生时支按${input.hourMode}定（${BRANCHES[hourBranchIdx]}时）；星位取出生实际瞬间。`,
      "罗睺计都取平交点、月孛取平远地点、紫炁依《七政算内篇》均速模型；计都另有真远地点一说，本盘不取。",
    ],
  };
}

function detectPatterns(
  stars: StarPlacement[], mingBranchIdx: number, shenBranchIdx: number,
  enYong: ReturnType<typeof enYongChouNan>, mingLord: string, degreeLord: string,
): Chart["patterns"] {
  const out: Chart["patterns"] = [];
  const at = (short: string) => stars.find((s) => s.short === short)!;
  const sun = at("日"), moon = at("月");
  const branchIdx = (s: StarPlacement) => BRANCHES.indexOf(s.branch);
  const palaceOf = (s: StarPlacement) => PALACE_NAMES[palaceIndexOf(mingBranchIdx, branchIdx(s))]!;
  const inPalace = (s: StarPlacement, name: string) => palaceOf(s) === name;
  const sanFang = (s: StarPlacement) => [0, 4, 8].includes(palaceIndexOf(mingBranchIdx, branchIdx(s)));

  if (sun.branch === moon.branch) out.push({ name: "日月同宫", detail: `太阳太阴同在${sun.branch}宫（${palaceOf(sun)}），日月交辉。`, level: "吉" });
  if ((branchIdx(sun) - branchIdx(moon) + 12) % 12 === 6) out.push({ name: "日月对照", detail: `太阳在${sun.branch}宫、太阴在${moon.branch}宫遥相对照（望月生人）。`, level: "吉" });
  const mingPrev = BRANCHES[(mingBranchIdx + 1) % 12]!, mingNext = BRANCHES[(mingBranchIdx + 11) % 12]!;
  if ((sun.branch === mingPrev && moon.branch === mingNext) || (moon.branch === mingPrev && sun.branch === mingNext))
    out.push({ name: "君臣庆会（日月夹命）", detail: `太阳${sun.branch}宫、太阴${moon.branch}宫分居命宫两旁夹命。`, level: "吉" });
  if (sanFang(sun) && sanFang(moon) && !inPalace(sun, "命宫"))
    out.push({ name: "日月拱照命宫", detail: `太阳在${palaceOf(sun)}、太阴在${palaceOf(moon)}，三方拱照命宫。`, level: "吉" });
  if (mingBranchIdx === shenBranchIdx) out.push({ name: "身命同宫", detail: `太阴临命宫（${moon.branch}宫），身命合一。`, level: "吉" });

  const mu = at("木"), luo = at("罗"), huo = at("火"), qi = at("气"), bo = at("孛");
  if (mu.branch === "寅" && luo.branch === "寅") out.push({ name: "木罗会舍", detail: "岁星罗睺同会寅宫，木喜寅、罗乐寅，二星相得。", level: "吉" });
  if (huo.branch === qi.branch && ["寅", "卯"].includes(huo.branch)) out.push({ name: "火气职权", detail: `荧惑紫炁同在${huo.branch}宫，主职权。`, level: "吉" });
  if (mu.branch === "未" && bo.branch === "未") out.push({ name: "木孛符印", detail: "岁星月孛同在未宫，木升殿、孛入庙，得局为贵。", level: "吉" });
  if (moon.branch === bo.branch && ["未", "酉"].includes(moon.branch))
    out.push({ name: "太乙抱蟾（疑似）", detail: `太阴月孛同在${moon.branch}宫；此格另须上弦至望前、夜生等条件，须合参月相时辰方定。`, level: "中" });
  const jin = at("金"), shui = at("水");
  if (jin.branch === shui.branch) out.push({ name: "金水相涵", detail: `太白辰星同在${jin.branch}宫（${palaceOf(jin)}），金水辅从。`, level: "吉" });

  // 罗计拦截：除罗计外九曜全在罗计连线一侧半天
  const others = stars.filter((s) => s.key !== "rahu" && s.key !== "ketu");
  const side = others.map((s) => norm(s.lon - luo.lon) < 180);
  if (side.every(Boolean) || side.every((v) => !v))
    out.push({ name: "罗计拦截", detail: "九曜尽在罗睺计都连线一侧半天，古称拦截之格，行限过界为要。", level: "中" });
  const sunPalaceIdx = palaceIndexOf(mingBranchIdx, branchIdx(sun));
  const sunHelpers = stars.filter((s) => s.key !== "sun" && [0, 3, 4, 6, 8, 9].includes((palaceIndexOf(mingBranchIdx, branchIdx(s)) - sunPalaceIdx + 12) % 12));
  if (!sunHelpers.length) out.push({ name: "孤君无辅", detail: "太阳三方四正无一曜会照，古称孤君，须看行限引从。", level: "凶" });

  const enStars = stars.filter((s) => enYong.en.stars.includes(s.name));
  const enInMing = enStars.filter((s) => inPalace(s, "命宫"));
  const enSanFang = enStars.filter((s) => sanFang(s) && !inPalace(s, "命宫"));
  if (enInMing.length) out.push({ name: "恩星守命", detail: `恩星${enInMing.map((s) => s.name).join("、")}坐命宫。`, level: "吉" });
  else if (enSanFang.length) out.push({ name: "恩星照命", detail: `恩星${enSanFang.map((s) => `${s.name}在${palaceOf(s)}`).join("、")}三方照命。`, level: "吉" });
  const nanInMing = stars.filter((s) => enYong.nan.stars.includes(s.name) && inPalace(s, "命宫"));
  if (nanInMing.length) out.push({ name: "难星守命", detail: `难星${nanInMing.map((s) => s.name).join("、")}坐命宫，须看有无恩星解救。`, level: "凶" });

  for (const [label, short] of [["命主", mingLord], ["度主", degreeLord]] as const) {
    const s = at(short);
    if (s.dignity.some((d) => ["庙", "旺", "乐"].includes(d)))
      out.push({ name: `${label}得地`, detail: `${label}${s.name}在${s.branch}宫（${palaceOf(s)}）${s.dignity.join("/")}，得地有力。`, level: "吉" });
    else if (s.dignity.includes("陷"))
      out.push({ name: `${label}落陷`, detail: `${label}${s.name}在${s.branch}宫（${palaceOf(s)}）落陷，力弱须扶。`, level: "凶" });
  }
  const byBranch = new Map<string, StarPlacement[]>();
  for (const s of stars) byBranch.set(s.branch, [...(byBranch.get(s.branch) ?? []), s]);
  for (const [branch, list] of byBranch) {
    if (list.length >= 4) out.push({ name: "群曜同宫", detail: `${list.map((s) => s.name).join("、")}同聚${branch}宫（${palaceOf(list[0]!)}）。`, level: "中" });
  }
  return out;
}

/** 流年：以立春为界，流曜取立春时刻星位（太阳黄经 315°） */
export function buildFlowYear(input: BirthInput, chart: Chart, year: number) {
  const approx = new Date(Date.UTC(year, 1, 1));
  const lichun = Astronomy.SearchSunLongitude(315, Astronomy.MakeTime(approx), 30);
  const date = lichun ? lichun.date : new Date(Date.UTC(year, 1, 4, 12));
  const mingBranchIdx = BRANCHES.indexOf(chart.ming.branch);
  const stars = placeStars(date, chart.frameOffset, mingBranchIdx);
  const yearIdx = ((year - 4) % 60 + 60) % 60;
  const taiSuiBranchIdx = yearIdx % 12;
  const birthYear = Number(input.birthDate.slice(0, 4));
  const nominalAge = year - birthYear + 1; // 虚岁
  const xiaoxianPalaceIdx = (nominalAge - 1) % 12;
  const xiaoxianBranchIdx = ((mingBranchIdx - xiaoxianPalaceIdx) % 12 + 12) % 12;
  const age = year - birthYear;
  const daxianNow = chart.daxian.find((seg) => age >= seg.startAge && age < seg.endAge) ?? chart.daxian[chart.daxian.length - 1]!;
  // 流曜与本命曜同宫/对照
  const meetings: string[] = [];
  for (const fs of stars) {
    for (const ns of chart.stars) {
      if (fs.branch === ns.branch) meetings.push(`流${fs.name}临本命${ns.name}（${fs.branch}宫·${fs.palaceName}）`);
      else if ((BRANCHES.indexOf(fs.branch) - BRANCHES.indexOf(ns.branch) + 12) % 12 === 6 && fs.key === ns.key)
        meetings.push(`流${fs.name}冲本命${ns.name}（${fs.branch}对${ns.branch}）`);
    }
  }
  return {
    year, ganzhi: gzOf(yearIdx), lichunIso: date.toISOString(),
    taiSui: { branch: BRANCHES[taiSuiBranchIdx]!, palaceName: PALACE_NAMES[palaceIndexOf(mingBranchIdx, taiSuiBranchIdx)]! },
    nominalAge, age,
    xiaoxian: { palaceName: PALACE_NAMES[xiaoxianPalaceIdx]!, branch: BRANCHES[xiaoxianBranchIdx]! },
    daxianNow,
    stars,
    huayao: huayaoOf(yearIdx % 10),
    meetings: meetings.slice(0, 24),
  };
}

export function chartToText(name: string, input: BirthInput, chart: Chart, placeName: string): string {
  const f = (n: number) => n.toFixed(1);
  const lines: string[] = [
    `命主：${name || "未命名"}，${input.gender}，生于 ${input.birthDate} ${input.birthTime}（${placeName}，经度${input.lon}°纬度${input.lat}°），真太阳时 ${chart.trueSolar.trueLabel}（校正${chart.trueSolar.offsetMin}分钟），${chart.trueSolar.hourBranch}时生。`,
    `四柱：${chart.pillars.year}年 ${chart.pillars.month}月 ${chart.pillars.day}日 ${chart.pillars.hour}时。排盘口径：${chart.frame}制。`,
    `命宫${chart.ming.branch}宫 ${f(chart.ming.degreeInPalace)}度，命度${chart.ming.xiuFull}${f(chart.ming.xiuDegree)}度；命主${chart.ming.lordName}，度主${chart.ming.degreeLordName}。`,
    `身宫${chart.shen.branch}宫（太阴所在）${f(chart.shen.degreeInPalace)}度，${chart.shen.xiuFull}${f(chart.shen.xiuDegree)}度；身主${chart.shen.lordName}。`,
    `恩用仇难（以度主${chart.enYong.baseName}属${chart.enYong.baseElement}为我）：恩星${chart.enYong.en.stars.join("、")}；用星${chart.enYong.yong.stars.join("、")}；仇星${chart.enYong.chou.stars.join("、")}；难星${chart.enYong.nan.stars.join("、")}。`,
    `生年化曜：${chart.huayaoBirth.map((h) => `${h.god}曜${h.name}`).join("，")}。日干化${chart.dayStemHuayao}曜。`,
    "十一曜落宫落宿：",
    ...chart.stars.map((s) => `- ${s.name}（${s.short}·${s.element}）在${s.branch}宫${f(s.degreeInPalace)}度（${s.palaceName}），躔${s.xiuFull}${f(s.xiuDegree)}度，${s.dignity.join("/")}${s.retro ? "，逆行" : ""}`),
    "十二宫：",
    ...chart.palaces
      .slice()
      .sort((a, b) => PALACE_NAMES.indexOf(a.name) - PALACE_NAMES.indexOf(b.name))
      .map((p) => `- ${p.name}在${p.branch}宫，宫主${p.lordName}，宫中曜：${p.starKeys.length ? p.starKeys.map((k) => chart.stars.find((s) => s.key === k)?.name).join("、") : "无曜"}`),
    `格局（引擎按规则检出）：${chart.patterns.length ? chart.patterns.map((p) => `${p.name}（${p.detail}）`).join("；") : "无显著格局检出"}`,
    "洞微大限：" + chart.daxian.map((seg) => `${seg.palaceName}限${seg.startAge}-${seg.endAge}岁（${seg.startYear}-${seg.endYear}年，${seg.branch}宫${seg.starNames.length ? "有" + seg.starNames.join("、") : "无曜"}）`).join("；"),
    `西洋参考（仅供参考）：太阳${chart.western.sun.sign}座${f(chart.western.sun.degree)}度，月亮${chart.western.moon.sign}座${f(chart.western.moon.degree)}度，上升${chart.western.asc.sign}座${f(chart.western.asc.degree)}度。`,
  ];
  return lines.join("\n");
}

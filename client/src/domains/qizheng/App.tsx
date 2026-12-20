import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { CITIES } from "./cities";
import { Wheel, type Chart } from "./Wheel";

const FIELDS = actionFields<typeof Actions>();
type Profile = ApiResponse<typeof api, "listProfiles">["profiles"][number];
type Flow = ApiResponse<typeof api, "flowYear">["flow"];
type Tab = "home" | "chart" | "flow" | "profiles" | "about";

const PALACE_ORDER = ["命宫", "财帛", "兄弟", "田宅", "男女", "奴仆", "夫妻", "疾厄", "迁移", "官禄", "福德", "相貌"];
const PALACE_MEANING: Record<string, string> = {
命宫: "自我、性格、人生主轴", 财帛: "财富、收入、理财", 兄弟: "手足、朋友、同辈",
田宅: "家庭、房产、根基", 男女: "子女、桃花、才艺", 奴仆: "下属、健康习惯、劳碌",
夫妻: "婚姻、伴侣、合作", 疾厄: "疾病、灾厄、压力", 迁移: "出行、外地、变动",
官禄: "事业、地位、名望", 福德: "福气、精神、享受", 相貌: "外貌、气质、晚年",
};
const STAR_MEANING: Record<string, string> = {
太阳: "权威、自尊、父亲、贵人", 太阴: "情绪、家庭、母亲、感受力",
岁星: "仁德、贵人、福气、扩张", 荧惑: "行动、勇气、脾气、竞争",
镇星: "责任、稳重、压力、耐力", 太白: "财富、审美、感情、人缘",
辰星: "智慧、沟通、思维、学习", 紫炁: "清贵、福寿、修养（木余）",
月孛: "机巧、直觉、暗昧（水余）", 罗睺: "进取、欲望、突发（火余）",
计都: "沉潜、机谋、收束（土余）",
};
const f1 = (n: number) => n.toFixed(1);

function Icon({ d, size = 24}: { d: string; size?: number}) {
return (
<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
}
const ICONS = {
home: "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z",
flow: "M4 19V5m0 14h16M8 15l3-4 3 2 4-6",
folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13h.01M12 11v5",
spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
};

export function App() {
const queryClient = useQueryClient();
const [tab, setTab] = useState<Tab>("home");
  useLayoutEffect(() => { if (document.querySelector(".panel-qizheng:not([hidden])")) window.scrollTo(0, 0); }, [tab]);
const [activeId, setActiveId] = useState<number | null>(null);
const [notice, setNotice] = useState("");
const [profilePage, setProfilePage] = useState(0);
const [profileQuery, setProfileQuery] = useState("");
const [selectedStar, setSelectedStar] = useState<string | null>(null);
const [selectedPalace, setSelectedPalace] = useState<string | null>(null);

// 表单
const [name, setName] = useState("");
const [gender, setGender] = useState<"男" | "女">("女");
const [birthDate, setBirthDate] = useState("");
const [birthTime, setBirthTime] = useState("");
const [cityIdx, setCityIdx] = useState(0);
const [manualCoord, setManualCoord] = useState(false);
const [lat, setLat] = useState("35.41");
const [lon, setLon] = useState("116.59");
const [tzOffsetMin, setTzOffsetMin] = useState(480);
const [frame, setFrame] = useState<"回归" | "恒星">("回归");
const [hourMode, setHourMode] = useState<"真太阳时" | "钟表时">("真太阳时");
const [formError, setFormError] = useState("");

const PROFILE_PAGE_SIZE = 20;
useEffect(() => { setProfilePage(0); }, [profileQuery]);
const profilesQuery = useQuery({
  queryKey: ["profiles", profilePage, profileQuery],
  queryFn: () => api.listProfiles({ limit: PROFILE_PAGE_SIZE, offset: profilePage * PROFILE_PAGE_SIZE, query: profileQuery }),
});
const profiles = profilesQuery.data?.profiles?? [];
const profile: Profile | null = profiles.find((p) => p.id === activeId)?? profiles[0]?? null;
const chart: Chart | null = profile?.chart?? null;

const invalidate = () => queryClient.invalidateQueries({ queryKey: ["profiles"]});
const onErr = (label: string) => (e: unknown) => setNotice(`${label}：${e instanceof Error? e.message: "请重试"}`);

const create = useMutation({
mutationFn: () => {
const city = CITIES[cityIdx]?? CITIES[0]!;
return api.createProfile({
name: name.trim(), gender, birthDate, birthTime,
placeName: manualCoord? `${city.province}·${city.city}（手动经纬度）`: `${city.province}·${city.city}`,
lat: manualCoord? Number(lat): city.lat,
lon: manualCoord? Number(lon): city.lon,
tzOffsetMin, frame, hourMode,
});
},
onSuccess: ({ profile: p}) => {
setActiveId(p.id); setNotice(""); setSelectedStar(null); setSelectedPalace(p.chart.ming.branch);
setTab("chart");
},
onError: onErr("排盘失败"),
onSettled: invalidate,
});

const submitForm = () => {
if (!birthDate) { setFormError("请选择出生年月日"); return;}
if (!birthTime) { setFormError("请选择出生时间（时辰定命宫，尽量准确）"); return;}
if (manualCoord && (!Number.isFinite(Number(lat)) ||!Number.isFinite(Number(lon)))) {
setFormError("经纬度请填数字，如纬度 35.41、经度 116.59"); return;
}
setFormError("");
create.mutate();
};

const loadProfile = (p: Profile) => {
setActiveId(p.id);
setName(p.name); setGender(p.gender); setBirthDate(p.birthDate); setBirthTime(p.birthTime);
setLat(String(p.lat)); setLon(String(p.lon)); setTzOffsetMin(p.tzOffsetMin);
setFrame(p.frame); setHourMode(p.hourMode);
setSelectedPalace(p.chart.ming.branch); setSelectedStar(null);
setTab("chart");
};

return (
<div className="min-h-screen">
<main className="mx-auto max-w-2xl px-4 pb-32">
{notice && (
<div role="status" className="soft-card mt-3 rounded-2xl px-4 py-3 text-sm text-[#b91c1c]">{notice}</div>
)}
{tab === "home" && (
<HomePage
chart={chart} profile={profile}
name={name} setName={setName} gender={gender} setGender={setGender}
birthDate={birthDate} setBirthDate={setBirthDate} birthTime={birthTime} setBirthTime={setBirthTime}
cityIdx={cityIdx} setCityIdx={setCityIdx}
manualCoord={manualCoord} setManualCoord={setManualCoord}
lat={lat} setLat={setLat} lon={lon} setLon={setLon}
tzOffsetMin={tzOffsetMin} setTzOffsetMin={setTzOffsetMin}
frame={frame} setFrame={setFrame} hourMode={hourMode} setHourMode={setHourMode}
formError={formError} onSubmit={submitForm} submitting={create.isPending}
goTab={setTab}
selectedStar={selectedStar} selectedPalace={selectedPalace}
onSelectStar={(k) => { setSelectedStar(k); setTab("chart");}}
onSelectPalace={(b) => { setSelectedPalace(b); if (chart) setTab("chart");}}
/>
)}
{tab === "chart" && (
profile && chart
? <ChartPage profile={profile} chart={chart} selectedStar={selectedStar} setSelectedStar={setSelectedStar}
selectedPalace={selectedPalace} setSelectedPalace={setSelectedPalace}
onNotice={setNotice} invalidate={invalidate} goTab={setTab} />
: <EmptyState goTab={setTab} text="还没有星盘，先在首页输入生辰排一盘。" />
)}
{tab === "flow" && (
profile && chart
? <FlowPage profile={profile} chart={chart} />
: <EmptyState goTab={setTab} text="先排一盘，才能看洞微大限与流年。" />
)}
{tab === "profiles" && (
<ProfilesPage profiles={profiles} total={profilesQuery.data?.total ?? profiles.length} activeId={profile?.id?? null} loading={profilesQuery.isPending}
page={profilePage} setPage={setProfilePage} query={profileQuery} setQuery={setProfileQuery}
onLoad={loadProfile} onNotice={setNotice} invalidate={invalidate} goTab={setTab} />
)}
{tab === "about" && <AboutPage />}
</main>
<BottomBar tab={tab} setTab={setTab} />
</div>
);
}

function BottomBar({ tab, setTab}: { tab: Tab; setTab: (t: Tab) => void}) {
const item = (t: Tab, label: string, icon: string) => (
<button type="button" aria-label={label} aria-current={tab === t? "page": undefined}
onClick={() => setTab(t)}
className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] ${tab === t? "text-[#c026d3] font-bold": "text-[#9a7fae]"}`}>
<Icon d={icon} size={23} />
<span className="whitespace-nowrap">{label}</span>
</button>
);
return (
<nav aria-label="主导航" className="fixed bottom-0 left-0 right-0 z-40 pb-safe"
style={{ background: "rgba(255,250,253,0.92)", backdropFilter: "blur(12px)", borderTop: "1px solid #f5d7f0"}}>
<div className="mx-auto grid max-w-2xl grid-cols-5 items-end px-1">
{item("home", "首页", ICONS.home)}
{item("flow", "行限", ICONS.flow)}
<div className="flex flex-col items-center">
<button type="button" aria-label="星盘" aria-current={tab === "chart"? "page": undefined}
onClick={() => setTab("chart")}
className="grad-btn -mt-7 flex h-16 w-16 items-center justify-center rounded-full border-4 border-white text-white">
<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
<circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" />
<path d="M12 3v3M12 18v3M3 12h3M18 12h3M12 9.5l.8 1.7L14.5 12l-1.7.8L12 14.5l-.8-1.7L9.5 12l1.7-.8z" fill="currentColor" stroke="none" />
</svg>
</button>
<span className={`pb-1.5 pt-0.5 text-[11px] whitespace-nowrap ${tab === "chart"? "text-[#c026d3] font-bold": "text-[#9a7fae]"}`}>星盘</span>
</div>
{item("profiles", "档案", ICONS.folder)}
{item("about", "说明", ICONS.info)}
</div>
</nav>
);
}

function EmptyState({ goTab, text}: { goTab: (t: Tab) => void; text: string}) {
return (
<div className="soft-card mt-10 rounded-3xl px-6 py-12 text-center">
<p className="serif text-lg text-[#6d28d9]">{text}</p>
<button type="button" onClick={() => goTab("home")} className="grad-btn mt-5 rounded-full px-8 py-3 font-bold text-white">
去排盘
</button>
</div>
);
}

interface HomeProps {
chart: Chart | null; profile: Profile | null;
name: string; setName: (v: string) => void;
gender: "男" | "女"; setGender: (v: "男" | "女") => void;
birthDate: string; setBirthDate: (v: string) => void;
birthTime: string; setBirthTime: (v: string) => void;
cityIdx: number; setCityIdx: (v: number) => void;
manualCoord: boolean; setManualCoord: (v: boolean) => void;
lat: string; setLat: (v: string) => void; lon: string; setLon: (v: string) => void;
tzOffsetMin: number; setTzOffsetMin: (v: number) => void;
frame: "回归" | "恒星"; setFrame: (v: "回归" | "恒星") => void;
hourMode: "真太阳时" | "钟表时"; setHourMode: (v: "真太阳时" | "钟表时") => void;
formError: string; onSubmit: () => void; submitting: boolean;
goTab: (t: Tab) => void;
selectedStar: string | null; selectedPalace: string | null;
onSelectStar: (k: string) => void; onSelectPalace: (b: string) => void;
}

function HomePage(p: HomeProps) {
const city = CITIES[p.cityIdx]?? CITIES[0]!;
const [cityQuery, setCityQuery] = useState("");
const [timeUnknown, setTimeUnknown] = useState(false);
const cityOptions = useMemo(() => {
  const keyword = cityQuery.trim();
  const all = CITIES.map((item, index) => ({ ...item, index }));
  if (!keyword) return all;
  return all.filter((item) => item.city.includes(keyword) || item.province.includes(keyword));
}, [cityQuery]);
const visibleCities = cityOptions.some((item) => item.index === p.cityIdx)
  ? cityOptions
  : [{ ...city, index: p.cityIdx }, ...cityOptions];
const pill = (label: string, active: boolean, onClick: () => void) => (
<button type="button" aria-label={label} onClick={onClick}
className={`rounded-full px-4 py-2 text-sm whitespace-nowrap ${active? "chip-on font-bold": "text-[#7c5c9e]"}`}>{label}</button>
);
return (
<div>
<header className="relative pt-5 text-center">
<h1 className="serif grad-text text-6xl font-bold tracking-[0.18em]">星盘</h1>
<p className="mt-2 text-[11px] tracking-[0.32em] text-[#b18fc9]">NATAL CHART · 七政四余本命盘</p>
</header>

<div className="mt-4 flex items-center justify-between gap-2">
<div className="soft-card flex rounded-full p-1">
{pill("本命星盘", true, () => {})}
{pill("行限流年", false, () => p.goTab("flow"))}
{pill("星盘说明", false, () => p.goTab("about"))}
</div>
<button type="button" aria-label="查看排盘口径说明" onClick={() => p.goTab("about")}
className="whitespace-nowrap text-sm text-[#9a5fc0]">口径说明 ›</button>
</div>

<section aria-label="星盘轮盘" className="relative mx-auto mt-2 max-w-[520px]">
<Wheel chart={p.chart} selectedStar={p.selectedStar} selectedPalace={p.selectedPalace}
onSelectStar={p.chart? p.onSelectStar: undefined}
onSelectPalace={p.chart? p.onSelectPalace: undefined} compact />
{!p.chart && (
<p className="absolute inset-x-0 bottom-6 text-center text-sm text-[#9a5fc0]">填好出生信息，生成你的七政四余星盘</p>
)}
</section>

<section aria-label="命身要点" className="grid grid-cols-3 gap-2.5">
{[
{ icon: "☉", label: "命宫", value: p.chart? `${p.chart.ming.branch}宫立命`: "—", sub: p.chart? `命主 ${p.chart.ming.lordName} · ${p.chart.ming.direction}方`: "待排盘", bg: "linear-gradient(135deg,#fff7e0,#ffe9f4)"},
{ icon: "☽", label: "身宫", value: p.chart? `${p.chart.shen.branch}宫安身`: "—", sub: p.chart? `太阴躔${p.chart.shen.xiuFull}`: "待排盘", bg: "linear-gradient(135deg,#e8efff,#f3e8ff)"},
{ icon: "✦", label: "命度", value: p.chart? p.chart.ming.xiuFull: "—", sub: p.chart? `${f1(p.chart.ming.xiuDegree)}度 · 度主 ${p.chart.ming.degreeLordName}`: "待排盘", bg: "linear-gradient(135deg,#ffe4f1,#efe4ff)"},
].map((c) => (
<div key={c.label} className="soft-card rounded-3xl px-3 py-3.5" style={{ background: c.bg}}>
<div className="flex items-center gap-1.5 text-sm font-bold text-[#6d28d9]">
<span aria-hidden="true" className="text-lg leading-none">{c.icon}</span>{c.label}
</div>
<div className="serif mt-1 text-lg font-bold leading-tight text-[#4a2b5c]">{c.value}</div>
<div className="mt-0.5 text-xs text-[#9a7fae]">{c.sub}</div>
</div>
))}
</section>

<section aria-label="出生信息" className="soft-card mt-4 rounded-[28px] p-4">
<div className="flex items-baseline justify-between">
<h2 className="serif text-xl font-bold text-[#6d28d9]">出生信息 <span aria-hidden="true" className="text-[#ec4899]">✦</span></h2>
<span className="text-xs text-[#b18fc9]">准确信息 · 更精准解读</span>
</div>

<div className="mt-3 grid grid-cols-2 gap-3">
<label className="block">
<span className="text-xs text-[#9a7fae]">姓名（可选）</span>
<input {...FIELDS.qizheng_createProfile.name} aria-label="姓名（可选）" className="field mt-1" placeholder="如：青棠"
value={p.name} onChange={(e) => p.setName(e.target.value)} />
</label>
<div>
<span className="text-xs text-[#9a7fae]">性别</span>
<div className="mt-1 grid grid-cols-2 gap-2" role="group" aria-label="性别">
{(["女", "男"] as const).map((g) => (
<button key={g} type="button" aria-label={`性别${g}`} aria-pressed={p.gender === g}
onClick={() => p.setGender(g)}
className={`rounded-2xl py-2.5 font-bold ${p.gender === g? "chip-on": "bg-[#f3e8ff] text-[#7c5c9e]"}`}>
{g === "女"? "♀ 女": "♂ 男"}
</button>
))}
</div>
</div>
<label className="block">
<span className="text-xs text-[#9a7fae]">出生年月日</span>
<input aria-label="出生年月日" type="date" className="field mt-1"
value={p.birthDate} min="1900-01-01" max="2100-12-31" onChange={(e) => p.setBirthDate(e.target.value)} />
</label>
<label className="block">
<span className="text-xs text-[#9a7fae]">出生时间</span>
<input aria-label="出生时间" type="time" className="field mt-1"
value={p.birthTime} onChange={(e) => { setTimeUnknown(false); p.setBirthTime(e.target.value); }} />
<button type="button" className="birth-unknown" onClick={() => { setTimeUnknown(true); p.setBirthTime("12:00"); }}>时辰不详</button>
</label>
</div>
{timeUnknown && <p className="birth-note is-warn">生时不详按正午 12:00 示意排盘。命宫在时辰临界点可能跨宫，请在问题中注明「时辰不详」，解读仅作参考。</p>}
{!timeUnknown && p.birthTime === "12:00" && <p className="birth-note">若 12:00 并非确切出生时间，建议点「时辰不详」标注；系统会提醒命宫可能跨宫。</p>}

<label className="mt-3 block">
<span className="text-xs text-[#9a7fae]">出生地区（省 · 市）</span>
<input aria-label="搜索出生城市" className="field mt-1" value={cityQuery} onChange={(e) => setCityQuery(e.target.value)}
placeholder="搜索省或市，例如：山东 / 济宁" />
<select aria-label="出生地区" className="field mt-1" value={p.cityIdx}
onChange={(e) => p.setCityIdx(Number(e.target.value))}>
{cityOptions.length === 0 ? <option value={p.cityIdx}>没有匹配的城市，请手动填写经纬度</option>
  : visibleCities.map((item) => <option key={item.index} value={item.index}>{item.province} · {item.city}</option>)}
</select>
<p className="birth-note">中国 1986–1991 年曾实行夏令时（约 4 月中旬至 9 月中旬 +1 小时）。若出生在此区间且当时使用夏令时，请把钟表时间减 1 小时后填写，或切换真太阳时/钟表时两种口径核对。</p>
</label>
<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9a7fae]">
<span>经纬度：北纬 {p.manualCoord? p.lat: city.lat}° · 东经 {p.manualCoord? p.lon: city.lon}°</span>
<button type="button" aria-label="手动填写经纬度" onClick={() => p.setManualCoord(!p.manualCoord)}
className="font-bold text-[#c026d3]">{p.manualCoord? "用城市经纬度": "手动改经纬度"}</button>
</div>
{p.manualCoord && (
<div className="mt-2 grid grid-cols-2 gap-3">
<label className="block">
<span className="text-xs text-[#9a7fae]">纬度（北正南负）</span>
<input aria-label="出生地纬度" inputMode="decimal" className="field mt-1" value={p.lat}
onChange={(e) => p.setLat(e.target.value)} />
</label>
<label className="block">
<span className="text-xs text-[#9a7fae]">经度（东正西负）</span>
<input aria-label="出生地经度" inputMode="decimal" className="field mt-1" value={p.lon}
onChange={(e) => p.setLon(e.target.value)} />
</label>
</div>
)}

<div className="mt-3 grid grid-cols-2 gap-3">
<label className="block">
<span className="text-xs text-[#9a7fae]">出生地时区</span>
<select aria-label="出生地时区" className="field mt-1" value={p.tzOffsetMin}
onChange={(e) => p.setTzOffsetMin(Number(e.target.value))}>
<option value={480}>北京时间 UTC+8</option>
<option value={540}>东京/首尔 UTC+9</option>
<option value={420}>曼谷 UTC+7</option>
<option value={0}>伦敦 UTC+0</option>
<option value={60}>巴黎/柏林 UTC+1</option>
<option value={-300}>纽约 UTC-5</option>
<option value={-480}>洛杉矶 UTC-8</option>
<option value={600}>悉尼 UTC+10</option>
</select>
</label>
<div>
<span className="text-xs text-[#9a7fae]">生时支口径</span>
<div className="mt-1 grid grid-cols-2 gap-2" role="group" aria-label="生时支口径">
{(["真太阳时", "钟表时"] as const).map((m) => (
<button key={m} type="button" aria-label={`生时支按${m}`} aria-pressed={p.hourMode === m}
onClick={() => p.setHourMode(m)}
className={`rounded-2xl py-2.5 text-sm font-bold ${p.hourMode === m? "chip-on": "bg-[#f3e8ff] text-[#7c5c9e]"}`}>{m}</button>
))}
</div>
</div>
</div>
<div className="mt-3">
<span className="text-xs text-[#9a7fae]">排盘口径（流派差异见说明页）</span>
<div className="mt-1 grid grid-cols-2 gap-2" role="group" aria-label="排盘口径">
{(["回归", "恒星"] as const).map((m) => (
<button key={m} type="button" aria-label={`${m}制排盘`} aria-pressed={p.frame === m}
onClick={() => p.setFrame(m)}
className={`rounded-2xl py-2.5 text-sm font-bold ${p.frame === m? "chip-on": "bg-[#f3e8ff] text-[#7c5c9e]"}`}>
{m}制{m === "回归"? "（春分定宫）": "（角宿定界）"}
</button>
))}
</div>
</div>

{p.formError && <p role="alert" className="mt-3 text-sm font-bold text-[#b91c1c]">{p.formError}</p>}
<button type="button" aria-label="开始生成星盘" onClick={p.onSubmit} disabled={p.submitting}
className="grad-btn mt-4 w-full rounded-full py-4 text-lg font-bold tracking-widest text-white">
{p.submitting? "排盘中…": "✦ 开始生成星盘 →"}
</button>
<p className="mt-2.5 text-center text-xs text-[#b18fc9]">✦ 中国七政四余为主 · 国外星座仅作参考 · 仅供娱乐 ✦</p>
</section>
</div>
);
}

function SectionTitle({ children}: { children: string}) {
return <h2 className="serif mt-6 text-xl font-bold text-[#6d28d9]">{children}</h2>;
}

function ChartPage({ profile, chart, selectedStar, setSelectedStar, selectedPalace, setSelectedPalace, onNotice, invalidate, goTab}: {
profile: Profile; chart: Chart;
selectedStar: string | null; setSelectedStar: (v: string | null) => void;
selectedPalace: string | null; setSelectedPalace: (v: string | null) => void;
onNotice: (v: string) => void; invalidate: () => void; goTab: (t: Tab) => void;
}) {
const star = chart.stars.find((s) => s.key === selectedStar)?? null;
const palace = chart.palaces.find((pl) => pl.branch === selectedPalace)?? null;
const orderedPalaces = [...chart.palaces].sort((a, b) => PALACE_ORDER.indexOf(a.name) - PALACE_ORDER.indexOf(b.name));

const updateFrame = useMutation({
mutationFn: (frame: "回归" | "恒星") => api.updateFrame({ id: profile.id, frame}),
onSuccess: () => onNotice(""),
onError: (e) => onNotice(`切换口径失败：${e instanceof Error? e.message: "请重试"}`),
onSettled: invalidate,
});

return (
<div>
<header className="pt-4 text-center">
<h1 className="serif text-3xl font-bold text-[#6d28d9]">
{profile.name || "命主"} · {chart.ming.branch}宫立命
</h1>
<p className="mt-1 text-sm text-[#9a7fae]">
{profile.birthDate} {profile.birthTime} · {profile.placeName} · {profile.gender} · {chart.frame}制
</p>
<p className="text-xs text-[#b18fc9]">
四柱 {chart.pillars.year} {chart.pillars.month} {chart.pillars.day} {chart.pillars.hour} ·
真太阳时 {chart.trueSolar.trueLabel}（校正{chart.trueSolar.offsetMin}分钟）· {chart.trueSolar.hourBranch}时生
</p>
</header>

<section aria-label="星盘轮盘详情" className="mx-auto mt-1 max-w-[540px]">
<Wheel chart={chart} selectedStar={selectedStar} selectedPalace={selectedPalace}
onSelectStar={(k) => setSelectedStar(k)} onSelectPalace={(b) => setSelectedPalace(b)} />
<p className="text-center text-xs text-[#b18fc9]">点宫、点曜看详情 · 金色虚线为命度 · 子宫在上，黄经逆时针</p>
</section>

{(star || palace) && (
<section aria-label="选中详情" className="soft-card mt-3 rounded-3xl p-4">
{star && (
<div>
<h3 className="serif text-lg font-bold text-[#6d28d9]">
{star.name}（{star.short} · 属{star.element}）{star.retro? " · 逆行": ""}
</h3>
<p className="mt-1 text-sm leading-relaxed">
在{star.branch}宫 {f1(star.degreeInPalace)}度（{star.palaceName}），躔{star.xiuFull} {f1(star.xiuDegree)}度，
{star.dignity.join("/")}。{STAR_MEANING[star.name]?? ""}
</p>
</div>
)}
{palace && (
<div className={star? "mt-3 border-t border-[#f5d7f0] pt-3": ""}>
<h3 className="serif text-lg font-bold text-[#6d28d9]">
{palace.name} · {palace.branch}宫{palace.isMing? "（命宫）": palace.isShen? "（身宫）": ""}
</h3>
<p className="mt-1 text-sm leading-relaxed">
{PALACE_MEANING[palace.name]}。宫主{palace.lordName}，方位{palace.direction}。
宫中曜：{palace.starKeys.length
? palace.starKeys.map((k) => chart.stars.find((s) => s.key === k)?.name).join("、")
: "无曜，看宫主与三方会照"}。
</p>
</div>
)}
</section>
)}

<SectionTitle>命身三主 · 恩用仇难</SectionTitle>
<div className="soft-card mt-2 rounded-3xl p-4 text-sm leading-relaxed">
<p>命宫<b>{chart.ming.branch}宫</b> {f1(chart.ming.degreeInPalace)}度，命度<b>{chart.ming.xiuFull}{f1(chart.ming.xiuDegree)}度</b>，
命主<b>{chart.ming.lordName}</b>、度主<b>{chart.ming.degreeLordName}</b>；
身宫<b>{chart.shen.branch}宫</b>（太阴躔{chart.shen.xiuFull}{f1(chart.shen.xiuDegree)}度），身主<b>{chart.shen.lordName}</b>。
果老重度：日生重命度主，夜生重身度主。</p>
<div className="mt-3 grid grid-cols-2 gap-2">
{([
["恩星（生我）", chart.enYong.en, "#2e9e6b"],
["用星（我生）", chart.enYong.yong, "#3b7dd8"],
["仇星（我克）", chart.enYong.chou, "#c98a2d"],
["难星（克我）", chart.enYong.nan, "#e05252"],
] as const).map(([label, rel, color]) => (
<div key={label} className="rounded-2xl bg-white/70 px-3 py-2.5">
<div className="font-bold" style={{ color}}>{label} · 属{rel.element}</div>
<div className="mt-0.5">{rel.stars.join("、")}</div>
</div>
))}
</div>
<p className="mt-2 text-xs text-[#9a7fae]">以度主{chart.enYong.baseName}（属{chart.enYong.baseElement}）为我论恩用仇难；日喜金水辅从、月喜火罗侍卫，另作参看。</p>
<p className="mt-2">生年化曜：{chart.huayaoBirth.map((h) => `${h.god}曜${h.name}`).join(" · ")}；日干化{chart.dayStemHuayao}曜。</p>
</div>

<SectionTitle>十一曜落宫落宿</SectionTitle>
<div className="soft-card mt-2 overflow-hidden rounded-3xl">
{chart.stars.map((s) => (
<button key={s.key} type="button" aria-label={`查看${s.name}详情`} onClick={() => setSelectedStar(s.key)}
className={`flex w-full items-center gap-3 px-4 py-3 text-left text-sm ${selectedStar === s.key? "bg-[#fdf0fa]": ""} border-b border-[#f9e8f6] last:border-0`}>
<span className="serif flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f3e8ff] font-bold text-[#6d28d9]">{s.short}</span>
<span className="min-w-0 flex-1">
<span className="font-bold">{s.name}</span>
<span className="text-[#9a7fae]"> {s.branch}宫{f1(s.degreeInPalace)}° · {s.palaceName} · {s.xiuFull}{f1(s.xiuDegree)}°</span>
</span>
<span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${
s.dignity.some((d) => ["庙", "旺", "乐"].includes(d))? "bg-[#e6f7ee] text-[#1d7a4c]"
: s.dignity.includes("陷")? "bg-[#fdecec] text-[#b91c1c]": "bg-[#f3e8ff] text-[#7c5c9e]"}`}>
{s.dignity.join("/")}{s.retro? " · 逆": ""}
</span>
</button>
))}
</div>

<SectionTitle>十二宫</SectionTitle>
<div className="mt-2 grid grid-cols-2 gap-2.5">
{orderedPalaces.map((pl) => (
<button key={pl.branch} type="button" aria-label={`查看${pl.name}详情`} onClick={() => setSelectedPalace(pl.branch)}
className={`soft-card rounded-3xl px-3.5 py-3 text-left ${selectedPalace === pl.branch? "outline-2 outline-[#d946ef]": ""}`}>
<div className="flex items-baseline justify-between">
<span className="serif font-bold text-[#6d28d9]">{pl.name}</span>
<span className="text-xs text-[#b18fc9]">{pl.branch}宫 · {pl.direction}方</span>
</div>
<div className="mt-1 text-sm">
{pl.starKeys.length
? pl.starKeys.map((k) => chart.stars.find((s) => s.key === k)?.name).join("、")
: <span className="text-[#b18fc9]">无曜</span>}
</div>
<div className="mt-0.5 text-xs text-[#9a7fae]">宫主{pl.lordName} · {PALACE_MEANING[pl.name]}</div>
</button>
))}
</div>

<SectionTitle>格局</SectionTitle>
<div className="soft-card mt-2 rounded-3xl p-4">
{chart.patterns.length? chart.patterns.map((pat) => (
<div key={pat.name} className="border-b border-[#f9e8f6] py-2.5 text-sm last:border-0">
<span className={`mr-2 rounded-full px-2 py-0.5 text-xs font-bold ${
pat.level === "吉"? "bg-[#e6f7ee] text-[#1d7a4c]": pat.level === "凶"? "bg-[#fdecec] text-[#b91c1c]": "bg-[#fff4e0] text-[#9a6a12]"}`}>
{pat.level}
</span>
<b className="serif">{pat.name}</b>
<span className="text-[#7c5c9e]"> {pat.detail}</span>
</div>
)): <p className="text-sm text-[#9a7fae]">引擎规则未检出显著格局，以命身三主与恩难论之。</p>}
</div>

<SectionTitle>方位参考</SectionTitle>
<div className="soft-card mt-2 rounded-3xl p-4 text-sm leading-relaxed">
<p>命宫{chart.ming.branch}宫主<b>{chart.ming.direction}方</b>；恩星属{chart.enYong.en.element}主
<b>{{ 木: "东", 火: "南", 土: "中", 金: "西", 水: "北"}[chart.enYong.en.element]}方</b>，
难星属{chart.enYong.nan.element}主{{ 木: "东", 火: "南", 土: "中", 金: "西", 水: "北"}[chart.enYong.nan.element]}方宜慎。
出生地{profile.placeName}（北纬{profile.lat}°、东经{profile.lon}°）。方位只作传统参考，不作行动依据。</p>
</div>

<SectionTitle>国外星座参考（仅供参考）</SectionTitle>
<div className="soft-card mt-2 rounded-3xl p-4 text-sm leading-relaxed">
<div className="grid grid-cols-3 gap-2 text-center">
{[
["太阳星座", `${chart.western.sun.sign}座`, `${f1(chart.western.sun.degree)}°`],
["月亮星座", `${chart.western.moon.sign}座`, `${f1(chart.western.moon.degree)}°`],
["上升星座", `${chart.western.asc.sign}座`, `${f1(chart.western.asc.degree)}°`],
].map(([label, value, sub]) => (
<div key={label} className="rounded-2xl bg-white/70 px-2 py-3">
<div className="text-xs text-[#9a7fae]">{label}</div>
<div className="serif mt-0.5 text-lg font-bold text-[#6d28d9]">{value}</div>
<div className="text-xs text-[#b18fc9]">{sub}</div>
</div>
))}
</div>
<p className="mt-2 text-xs text-[#9a7fae]">
中天{chart.western.mc.sign}座{f1(chart.western.mc.degree)}°；上升宫对应{chart.western.asc.branch}宫
（若以升宫安命，与果老卯法命宫{chart.ming.branch}宫对照）。
本盘主体是中国七政四余，星座只作部分参考。
</p>
{chart.western.aspects.length > 0 && (
<p className="mt-2">主要相位：{chart.western.aspects.map((a) => `${a.a}${a.type}${a.b}（容许${a.orb}°）`).join("；")}</p>
)}
</div>

<div className="soft-card mt-4 rounded-3xl p-4 text-xs leading-relaxed text-[#9a7fae]">
{chart.notes.map((n) => <p key={n}>· {n}</p>)}
<div className="mt-3 flex gap-2">
{(["回归", "恒星"] as const).map((fr) => (
<button key={fr} type="button" aria-label={`切换为${fr}制`} disabled={chart.frame === fr || updateFrame.isPending}
onClick={() => updateFrame.mutate(fr)}
className={`rounded-full px-4 py-2 text-sm font-bold ${chart.frame === fr? "chip-on": "bg-[#f3e8ff] text-[#7c5c9e]"}`}>
{fr}制{chart.frame === fr? "（当前）": ""}
</button>
))}
<button type="button" aria-label="查看行限流年" onClick={() => goTab("flow")}
className="rounded-full bg-[#f3e8ff] px-4 py-2 text-sm font-bold text-[#7c5c9e]">行限流年 ›</button>
</div>
<p className="mt-2">切换口径会重排星盘并清空已有解读。</p>
</div>

<InterpretSection profile={profile} onNotice={onNotice} invalidate={invalidate} />
</div>
);
}

function InterpretSection({ profile, onNotice, invalidate}: {
profile: Profile; onNotice: (v: string) => void; invalidate: () => void;
}) {
const [question, setQuestion] = useState(profile.question || "");
const [length, setLength] = useState<"brief" | "medium" | "detailed">("medium");
const [followQ, setFollowQ] = useState("");
const [share, setShare] = useState<{ url: string; blob: Blob; filename: string} | null>(null);
const [sharing, setSharing] = useState(false);
const [hideBirthTime, setHideBirthTime] = useState(true);
const interp = profile.interpretation;

const interpret = useMutation({
mutationFn: () => api.interpret({ id: profile.id, question: question.trim(), length}),
onSuccess: () => onNotice(""),
onError: (e) => onNotice(`解读失败：${e instanceof Error? e.message: "请重试"}`),
onSettled: invalidate,
});
const followUp = useMutation({
mutationFn: () => api.followUp({ id: profile.id, question: followQ.trim()}),
onSuccess: () => { setFollowQ(""); onNotice("");},
onError: (e) => onNotice(`追问失败：${e instanceof Error? e.message: "请重试"}`),
onSettled: invalidate,
});
const restore = useMutation({
mutationFn: (revision: number) => api.restoreVersion({ id: profile.id, revision }),
onSuccess: () => onNotice("已恢复所选历史版本，当前状态也已归档。"),
onError: (e) => onNotice(`恢复失败：${e instanceof Error? e.message: "请重试"}`),
onSettled: invalidate,
});

const makeShare = async () => {
setSharing(true);
try {
const { buildShareImage } = await import("./share");
setShare(await buildShareImage(profile, { hideBirthTime }));
} catch (e) {
onNotice(`长图生成失败：${e instanceof Error? e.message: "请重试"}`);
} finally { setSharing(false);}
};
const nativeShare = async () => {
if (!share) return;
const file = new File([share.blob], share.filename, { type: "image/png"});
if (navigator.canShare?.({ files: [file]})) {
await navigator.share({ files: [file], title: "七政四余星盘 · 青棠"}).catch(() => {});
}
};

const chips = ["整体命盘如何？", "事业财运如何？", "感情婚姻如何？", "近几年行限流年如何？", "健康与性格如何？"];
return (
<section aria-label="AI 解读">
<SectionTitle>AI 解读（星盘为主 · 背景次要）</SectionTitle>
<div className="soft-card mt-2 rounded-3xl p-4">
<label className="block">
<span className="text-xs text-[#9a7fae]">想问的事</span>
<input {...FIELDS.qizheng_interpret.question} aria-label="想问的事" className="field mt-1"
placeholder="如：我的事业财运如何？也可以问具体人物事件"
value={question} onChange={(e) => setQuestion(e.target.value)} />
</label>
<div className="mt-2 flex flex-wrap gap-1.5">
{chips.map((c) => (
<button key={c} type="button" aria-label={`提问：${c}`} onClick={() => setQuestion(c)}
className="rounded-full bg-[#f3e8ff] px-3 py-1.5 text-xs font-bold text-[#7c5c9e]">{c}</button>
))}
</div>
<div className="mt-3 flex items-center gap-2">
<div className="flex rounded-full bg-[#f7eefb] p-1" role="group" aria-label="解读篇幅">
{([["brief", "简版"], ["medium", "中版"], ["detailed", "详版"]] as const).map(([v, label]) => (
<button key={v} type="button" aria-label={`篇幅${label}`} aria-pressed={length === v}
onClick={() => setLength(v)}
className={`rounded-full px-3.5 py-1.5 text-sm ${length === v? "chip-on font-bold": "text-[#7c5c9e]"}`}>{label}</button>
))}
</div>
<button type="button" aria-label="开始 AI 解读" disabled={!question.trim() || interpret.isPending}
onClick={() => interpret.mutate()}
className="grad-btn flex-1 rounded-full py-3 font-bold tracking-widest text-white">
{interpret.isPending? "查古籍解读中…": interp? "重新解读": "✦ 开始解读"}
</button>
</div>
<p className="mt-2 text-xs text-[#b18fc9]">解读前会联网查《张果星宗》等古籍规则；问题涉及具体人物事件时另查背景作次要参照（约三成），结论以星盘为准。</p>
</div>

{interp && (
<div className="soft-card mt-3 rounded-3xl p-4 text-[15px] leading-relaxed">
<h3 className="serif text-lg font-bold text-[#c026d3]">结论</h3>
<p className="mt-1 font-semibold">{interp.conclusion}</p>
<h3 className="serif mt-4 text-lg font-bold text-[#6d28d9]">命身三主</h3>
<p className="mt-1">{interp.mingShen}</p>
<h3 className="serif mt-4 text-lg font-bold text-[#6d28d9]">逐宫解读</h3>
{[...interp.palaces]
.sort((a, b) => PALACE_ORDER.indexOf(a.name) - PALACE_ORDER.indexOf(b.name))
.map((pl) => (
<p key={pl.name} className="mt-2"><b className="serif text-[#6d28d9]">{pl.name}：</b>{pl.text}</p>
))}
<h3 className="serif mt-4 text-lg font-bold text-[#6d28d9]">逐曜要点</h3>
{interp.stars.map((s) => (
<p key={s.name} className="mt-2"><b className="serif text-[#6d28d9]">{s.name}：</b>{s.text}</p>
))}
<h3 className="serif mt-4 text-lg font-bold text-[#6d28d9]">行限流年</h3>
<p className="mt-1">{interp.xianYun}</p>
<h3 className="serif mt-4 text-lg font-bold text-[#6d28d9]">建议</h3>
<p className="mt-1">{interp.advice}</p>
{interp.background && (
<>
<h3 className="serif mt-4 text-lg font-bold text-[#9a7fae]">背景参照（次要）</h3>
<p className="mt-1 text-sm text-[#7c5c9e]">{interp.background}</p>
</>
)}
{(interp.sources.length > 0 || interp.backgroundSources.length > 0) && (
<div className="mt-4 border-t border-[#f5d7f0] pt-3 text-xs leading-relaxed text-[#9a7fae]">
{interp.sources.length > 0 && (
<p>古籍参考：{interp.sources.map((s, i) => (
<span key={s.url}>{i > 0? "；": ""}<a className="text-[#c026d3] underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a></span>
))}</p>
)}
{interp.backgroundSources.length > 0 && (
<p className="mt-1">背景来源：{interp.backgroundSources.map((s, i) => (
<span key={s.url}>{i > 0? "；": ""}<a className="text-[#c026d3] underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a></span>
))}</p>
)}
</div>
)}
<label className="mt-4 flex items-center gap-2 text-sm text-[#7c5c9e]">
<input type="checkbox" aria-label="长图隐藏出生时分" checked={hideBirthTime}
onChange={(e) => setHideBirthTime(e.target.checked)} className="h-5 w-5 accent-[#c026d3]" />
长图隐藏出生时分（脱敏，默认开启，只显示时辰）
</label>
<button type="button" aria-label="生成问题答案长图" onClick={makeShare} disabled={sharing}
className="grad-btn mt-3 w-full rounded-full py-3.5 font-bold tracking-widest text-white">
{sharing? "生成长图中…": "生成问题答案长图（青棠 · 仅供娱乐）"}
</button>
</div>
)}

{profile.followUps.length > 0 && (
<div className="soft-card mt-3 rounded-3xl p-4 text-[15px] leading-relaxed">
<h3 className="serif text-lg font-bold text-[#6d28d9]">追问记录</h3>
{profile.followUps.map((fu, i) => (
<div key={i} className="mt-3 border-b border-[#f9e8f6] pb-3 last:border-0">
<p className="font-bold text-[#c026d3]">问：{fu.q}</p>
<p className="mt-1 whitespace-pre-wrap">{fu.a}</p>
</div>
))}
</div>
)}

{(profile.versions?.length ?? 0) > 0 && (
<div className="soft-card mt-3 rounded-3xl p-4 text-[14px] leading-relaxed">
<h3 className="serif text-lg font-bold text-[#6d28d9]">历史版本</h3>
<p className="mt-1 text-xs text-[#9a7fae]">切换口径、重新解读或恢复旧版前，当前盘面与解读会先归档，最多保留 20 版。</p>
<div className="mt-2 space-y-2">
{[...(profile.versions ?? [])].reverse().map((version) => (
<div key={`${version.revision}-${version.at}`} className="flex items-center gap-2 rounded-xl bg-[#f3e8ff]/70 px-3 py-2 text-xs">
<span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 font-semibold text-[#59688f]">
R{version.revision} · {version.kind === "frame" ? "切换口径前" : version.kind === "interpret" ? "旧解读" : version.kind === "followUp" ? "追问前" : "恢复前"}
</span>
<span className="min-w-0 flex-1 truncate text-[#7c5c9e]">{version.frame ? `${version.frame}制 · ` : ""}{version.question || version.interpretation?.conclusion || "（暂无解读）"}</span>
<span className="shrink-0 text-[10px] text-[#b18fc9]">{new Date(version.at).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
<button type="button" disabled={restore.isPending} onClick={() => restore.mutate(version.revision)}
className="shrink-0 rounded-full bg-[#59688f] px-2.5 py-1 text-[10px] font-bold text-white disabled:opacity-50">恢复</button>
</div>
))}
</div>
</div>
)}
{interp && (
<div className="soft-card mt-3 flex gap-2 rounded-3xl p-3">
<input {...FIELDS.qizheng_followUp.question} aria-label="追问" className="field flex-1" placeholder="围绕这张盘追问…"
value={followQ} onChange={(e) => setFollowQ(e.target.value)} />
<button type="button" aria-label="提交追问" disabled={!followQ.trim() || followUp.isPending}
onClick={() => followUp.mutate()}
className="grad-btn shrink-0 rounded-full px-5 font-bold text-white">
{followUp.isPending? "查证中…": "追问"}
</button>
</div>
)}

{share && (
<div className="fixed inset-0 z-50 flex flex-col bg-black/70 p-4" role="dialog" aria-label="问题答案长图预览">
<div className="mb-3 flex items-center justify-between text-white">
<span className="font-bold">问题答案长图 · 青棠</span>
<button type="button" aria-label="关闭长图预览" onClick={() => setShare(null)}
className="rounded-full bg-white/20 px-4 py-1.5 font-bold">关闭</button>
</div>
<div className="min-h-0 flex-1 overflow-y-auto rounded-2xl">
<img src={share.url} alt="七政四余星盘问题答案长图，落款青棠，仅供娱乐" className="w-full" />
</div>
<div className="mt-3 flex gap-2 pb-safe">
<a href={share.url} download={share.filename} aria-label="保存长图"
className="grad-btn flex-1 rounded-full py-3 text-center font-bold text-white">保存长图</a>
<button type="button" aria-label="分享长图" onClick={nativeShare}
className="flex-1 rounded-full bg-white py-3 font-bold text-[#c026d3]">分享</button>
</div>
<p className="mt-2 text-center text-xs text-white/80">也可长按图片保存到相册</p>
</div>
)}
</section>
);
}

function FlowPage({ profile, chart }: { profile: Profile; chart: Chart }) {
const nowYear = new Date().getFullYear();
const [year, setYear] = useState(nowYear);
const flowQuery = useQuery({
queryKey: ["flow", profile.id, year],
queryFn: () => api.flowYear({ id: profile.id, year}),
});
const flow: Flow | null = flowQuery.data?.flow?? null;
const birthYear = Number(profile.birthDate.slice(0, 4));
const currentAge = nowYear - birthYear;

return (
<div>
<header className="pt-4 text-center">
<h1 className="serif text-3xl font-bold text-[#6d28d9]">行限流年</h1>
<p className="mt-1 text-sm text-[#9a7fae]">{profile.name || "命主"} · {chart.ming.branch}宫立命 · 洞微大限</p>
</header>

<SectionTitle>洞微大限（百六限）</SectionTitle>
<div className="soft-card mt-2 rounded-3xl p-4">
{chart.daxian.map((seg) => {
const active = currentAge >= seg.startAge && currentAge < seg.endAge;
return (
<div key={seg.palaceName + seg.branch}
className={`flex items-center gap-3 border-b border-[#f9e8f6] py-2.5 text-sm last:border-0 ${active? "rounded-2xl bg-[#fdf0fa] px-2": ""}`}>
<span className={`serif w-14 shrink-0 font-bold ${active? "text-[#c026d3]": "text-[#6d28d9]"}`}>
{seg.palaceName}限
</span>
<span className="flex-1">
{seg.startAge}–{seg.endAge}岁 · {seg.startYear}–{seg.endYear}年
<span className="text-[#9a7fae]"> {seg.branch}宫{seg.starNames.length? `有${seg.starNames.join("、")}`: "无曜"}，限主{seg.lordName}</span>
{active && <span className="ml-1 font-bold text-[#c026d3]">← 当前</span>}
</span>
<span className="shrink-0 text-xs text-[#b18fc9]">{seg.years}年</span>
</div>
);
})}
<p className="mt-2 text-xs leading-relaxed text-[#9a7fae]">
命宫十五貌宫十，福德妻宫十一详；官禄十五、迁移八、疾厄七、财帛兄弟五、田宅男女奴仆四年半。
命宫年数随太阳宫内度浮动（10–20年），限序自命宫地支顺行。岁数为周岁约数。
</p>
</div>

<SectionTitle>流年</SectionTitle>
<div className="soft-card mt-2 rounded-3xl p-4">
<div className="flex items-center gap-2">
<button type="button" aria-label="上一年" onClick={() => setYear(year - 1)}
className="rounded-full bg-[#f3e8ff] px-4 py-2 font-bold text-[#7c5c9e]">‹</button>
<label className="flex-1">
<span className="sr-only">流年年份</span>
<input {...FIELDS.qizheng_flowYear.year} aria-label="流年年份" className="field text-center font-bold"
value={year} onChange={(e) => setYear(Number(e.target.value) || nowYear)} />
</label>
<button type="button" aria-label="下一年" onClick={() => setYear(year + 1)}
className="rounded-full bg-[#f3e8ff] px-4 py-2 font-bold text-[#7c5c9e]">›</button>
<button type="button" aria-label="回到今年" onClick={() => setYear(nowYear)}
className="rounded-full bg-[#f3e8ff] px-4 py-2 font-bold text-[#7c5c9e]">今年</button>
</div>
{flowQuery.isPending && <p className="mt-3 text-sm text-[#9a7fae]">推算流年中…</p>}
{flowQuery.error && <p className="mt-3 text-sm text-[#b91c1c]">流年推算失败，请换个年份重试。</p>}
{flow && (
<div className="mt-3 text-sm leading-relaxed">
<p>
<b className="serif text-base text-[#6d28d9]">{flow.year}年 {flow.ganzhi}年</b>
（虚岁{flow.nominalAge}）· 太岁临{flow.taiSui.branch}宫（本命{flow.taiSui.palaceName}）·
小限行{flow.xiaoxian.palaceName}（{flow.xiaoxian.branch}宫）·
大限行{flow.daxianNow.palaceName}限（{flow.daxianNow.startAge}–{flow.daxianNow.endAge}岁）
</p>
<p className="mt-2">流年化曜：{flow.huayao.map((h) => `${h.god}曜${h.name}`).join(" · ")}</p>
<div className="mt-3 grid grid-cols-2 gap-2">
{flow.stars.map((s) => (
<div key={s.key} className="rounded-2xl bg-white/70 px-3 py-2">
<b>流{s.name}</b>
<span className="text-[#7c5c9e]"> {s.branch}宫{f1(s.degreeInPalace)}° · {s.palaceName} · {s.xiuFull} · {s.dignity.join("/")}</span>
</div>
))}
</div>
{flow.meetings.length > 0 && (
<>
<h3 className="serif mt-3 font-bold text-[#6d28d9]">流曜临照本命</h3>
<ul className="mt-1 list-disc pl-5 text-[#7c5c9e]">
{flow.meetings.map((m) => <li key={m}>{m}</li>)}
</ul>
</>
)}
<p className="mt-2 text-xs text-[#9a7fae]">流曜取该年立春时刻星位；小限一岁起命宫逐岁逆布（童限之争见说明页）。</p>
</div>
)}
</div>
<p className="mt-3 text-center text-xs text-[#b18fc9]">行限流年仅供传统文化参考 · 仅供娱乐</p>
</div>
);
}

function ProfilesPage({ profiles, total, activeId, loading, page, setPage, query, setQuery, onLoad, onNotice, invalidate, goTab}: {
  profiles: Profile[]; total: number; activeId: number | null; loading: boolean;
  page: number; setPage: (value: number | ((prev: number) => number)) => void;
  query: string; setQuery: (value: string) => void;
onLoad: (p: Profile) => void; onNotice: (v: string) => void; invalidate: () => void; goTab: (t: Tab) => void;
}) {
const [confirmId, setConfirmId] = useState<number | null>(null);
const [editingId, setEditingId] = useState<number | null>(null);
const [draft, setDraft] = useState<Profile | null>(null);
const del = useMutation({
mutationFn: (id: number) => api.deleteProfile({ id}),
onSuccess: () => { setConfirmId(null); onNotice("");},
onError: (e) => onNotice(`删除失败：${e instanceof Error? e.message: "请重试"}`),
onSettled: invalidate,
});
const update = useMutation({
mutationFn: (value: Profile) => api.updateProfile({
  id: value.id, name: value.name, gender: value.gender, birthDate: value.birthDate, birthTime: value.birthTime,
  placeName: value.placeName, lat: value.lat, lon: value.lon, tzOffsetMin: value.tzOffsetMin, frame: value.frame, hourMode: value.hourMode,
}),
onSuccess: () => { setEditingId(null); setDraft(null); onNotice("档案已更新，旧盘与旧解读已归档到历史版本。"); },
onError: (e) => onNotice(`编辑失败：${e instanceof Error? e.message: "请重试"}`),
onSettled: invalidate,
});
return (
<div>
<header className="pt-4 text-center">
<h1 className="serif text-3xl font-bold text-[#6d28d9]">生辰档案</h1>
<p className="mt-1 text-sm text-[#9a7fae]">共 {total} 份档案 · 多人生辰各存一盘，点开查看</p>
</header>
<input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="搜索档案"
placeholder="搜索姓名、出生地或已解读的问题" className="field mt-4" />
{loading && <p className="mt-6 text-center text-sm text-[#9a7fae]">读取档案中…</p>}
{!loading && profiles.length === 0 && (
<EmptyState goTab={goTab} text="还没有档案，先排一盘存进来。" />
)}
<div className="mt-4 space-y-3">
{profiles.map((p) => (
<div key={p.id} className={`soft-card rounded-3xl p-4 ${p.id === activeId? "outline-2 outline-[#f0abfc]": ""}`}>
<div className="flex items-start justify-between gap-3">
<div>
<div className="serif text-lg font-bold text-[#6d28d9]">
{p.name || "未命名"} <span className="text-sm font-normal text-[#9a7fae]">{p.gender} · {p.chart.ming.branch}宫立命 · 命度{p.chart.ming.xiuFull}</span>
</div>
<div className="mt-0.5 text-sm text-[#7c5c9e]">
{p.birthDate} {p.birthTime} · {p.placeName} · {p.frame}制
</div>
{p.question && <div className="mt-0.5 text-xs text-[#b18fc9]">已解读：{p.question}</div>}
</div>
{p.id === activeId && <span className="chip-on shrink-0 rounded-full px-2.5 py-1 text-xs font-bold">当前</span>}
</div>
<div className="mt-3 flex gap-2">
<button type="button" aria-label={`查看${p.name || "未命名"}的星盘`} onClick={() => onLoad(p)}
className="grad-btn flex-1 rounded-full py-2.5 font-bold text-white">看星盘</button>
<button type="button" aria-label={`编辑${p.name || "未命名"}的档案`} onClick={() => { setEditingId(p.id); setDraft({ ...p }); }}
className="rounded-full bg-[#f3e8ff] px-4 py-2.5 font-bold text-[#7c5c9e]">编辑</button>
{confirmId === p.id? (
<>
<button type="button" aria-label="确认删除档案" disabled={del.isPending}
onClick={() => del.mutate(p.id)}
className="flex-1 rounded-full bg-[#e05252] py-2.5 font-bold text-white">确认删除</button>
<button type="button" aria-label="取消删除" onClick={() => setConfirmId(null)}
className="flex-1 rounded-full bg-[#f3e8ff] py-2.5 font-bold text-[#7c5c9e]">取消</button>
</>
): (
<button type="button" aria-label={`删除${p.name || "未命名"}的档案`} onClick={() => setConfirmId(p.id)}
className="rounded-full bg-[#f3e8ff] px-5 py-2.5 font-bold text-[#7c5c9e]">删除</button>
)}
</div>
{editingId === p.id && draft && (
<div className="mt-3 space-y-2 border-t border-[#f5d7f0] pt-3">
<div className="grid grid-cols-2 gap-2">
<label className="text-[11px] text-[#9a7fae]">姓名<input className="field mt-1" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
<label className="text-[11px] text-[#9a7fae]">出生日期<input className="field mt-1" type="date" value={draft.birthDate} onChange={(e) => setDraft({ ...draft, birthDate: e.target.value })} /></label>
<label className="text-[11px] text-[#9a7fae]">出生时间<input className="field mt-1" type="time" value={draft.birthTime} onChange={(e) => setDraft({ ...draft, birthTime: e.target.value })} /></label>
<label className="text-[11px] text-[#9a7fae]">出生地<input className="field mt-1" value={draft.placeName} onChange={(e) => setDraft({ ...draft, placeName: e.target.value })} /></label>
<label className="text-[11px] text-[#9a7fae]">纬度<input className="field mt-1" inputMode="decimal" value={draft.lat} onChange={(e) => setDraft({ ...draft, lat: Number(e.target.value) })} /></label>
<label className="text-[11px] text-[#9a7fae]">经度<input className="field mt-1" inputMode="decimal" value={draft.lon} onChange={(e) => setDraft({ ...draft, lon: Number(e.target.value) })} /></label>
</div>
<div className="flex flex-wrap gap-2 text-[12px]">
{(["回归", "恒星"] as const).map((value) => <button key={value} type="button" aria-pressed={draft.frame === value} onClick={() => setDraft({ ...draft, frame: value })} className={`rounded-full px-3 py-1.5 ${draft.frame === value ? "chip-on" : "bg-[#f3e8ff] text-[#7c5c9e]"}`}>{value}制</button>)}
{(["真太阳时", "钟表时"] as const).map((value) => <button key={value} type="button" aria-pressed={draft.hourMode === value} onClick={() => setDraft({ ...draft, hourMode: value })} className={`rounded-full px-3 py-1.5 ${draft.hourMode === value ? "chip-on" : "bg-[#f3e8ff] text-[#7c5c9e]"}`}>{value}</button>)}
</div>
<div className="flex gap-2"><button type="button" disabled={update.isPending} onClick={() => update.mutate(draft)} className="grad-btn rounded-full px-5 py-2 text-[12px] font-bold text-white disabled:opacity-50">{update.isPending ? "保存中…" : "保存并重排"}</button><button type="button" onClick={() => { setEditingId(null); setDraft(null); }} className="rounded-full bg-[#f3e8ff] px-4 py-2 text-[12px] font-bold text-[#7c5c9e]">取消</button></div>
<p className="text-[10.5px] text-[#b18fc9]">保存会重排星盘并清空当前解读，旧版本可在星盘页的历史版本中恢复。</p>
</div>
)}
</div>
))}
</div>
{total > 20 && (
<nav className="history-pager" aria-label="档案翻页">
<button type="button" disabled={page <= 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>‹ 上一页</button>
<span>{page + 1} / {Math.max(1, Math.ceil(total / 20))} · 共 {total} 份</span>
<button type="button" disabled={(page + 1) * 20 >= total} onClick={() => setPage((value) => value + 1)}>下一页 ›</button>
</nav>
)}
</div>
);
}

function AboutPage() {
const link = (href: string, text: string) => (
<a href={href} target="_blank" rel="noreferrer" className="text-[#c026d3] underline">{text}</a>
);
return (
<div className="text-[15px] leading-relaxed">
<header className="pt-4 text-center">
<h1 className="serif text-3xl font-bold text-[#6d28d9]">星盘说明</h1>
<p className="mt-1 text-sm text-[#9a7fae]">中国七政四余为主 · 国外星座仅作部分参考</p>
</header>

<SectionTitle>这是什么盘</SectionTitle>
<div className="soft-card mt-2 rounded-3xl p-4">
<p>七政四余是中国古代星命术，源流可溯《果老星宗》《张果星宗》。七政是太阳、太阴与金木水火土五星，
四余是罗睺、计都、月孛、紫炁四颗虚曜，合称十一曜。排盘不排干支，而是看出生那一刻十一曜在天上的真实位置，
落在十二宫哪一宫、二十八宿哪一宿，再以命宫、命度、身宫与三主、庙旺、恩用仇难、格局、行限断之。
页面下方的太阳/月亮/上升星座是国外讲法，只作部分参考，不是本盘主体。</p>
</div>

<SectionTitle>本盘口径（流派差异明示）</SectionTitle>
<div className="soft-card mt-2 rounded-3xl p-4">
<ul className="list-disc space-y-1.5 pl-5">
<li><b>安命</b>：果老卯法——时加太阳，数至卯，即为命宫；命度与太阳宫内同度（同络）。另有以地平上升宫安命一派，星盘页西洋参考里给出上升宫对照。</li>
<li><b>安身</b>：太阴所在宫为身宫。十二宫自命宫逆布：命、财帛、兄弟、田宅、男女、奴仆、夫妻、疾厄、迁移、官禄、福德、相貌。</li>
<li><b>回归制 / 恒星制</b>：回归制以春分点为戌宫初度；恒星制以角宿一定界、减岁差校正约24°，两派命宫可能差一宫。本盘双口径可切换，默认回归制。</li>
<li><b>二十八宿</b>：传统宿度（周天365.25度，角12亢9氐15房5心5尾18箕11斗26牛8女12虚10危17室16壁9奎16娄12胃14昴11毕16觜2参9井33鬼4柳15星7张18翼18轸17），以角宿一（Spica）距星定界并随岁差移动。</li>
<li><b>四余</b>：罗睺取月亮平升交点、计都取平降交点、月孛取平远地点、紫炁依《七政算内篇》至元辛巳为元的均速模型（约28年一周天）。计都另有「真远地点」一说，本盘不取；紫炁起例各家不一。</li>
<li><b>庙旺</b>：依《星学大成》庙旺喜乐歌（歌诀个别字有异文）：庙—土丑、罗寅、火卯、金辰、计巳亥、水午、孛未、气申、日月戌、木亥；乐—土子丑、金辰酉、月未、日午、火卯戌、水巳申、木亥寅、罗午、计子、气戌、孛辰；陷取庙乐对宫。</li>
<li><b>恩用仇难</b>：以度主五行为我，恩=生我、用=我生、仇=我克、难=克我；日喜金水、月喜火罗另注。</li>
<li><b>十干化曜</b>：甲火、乙孛、丙木、丁金、戊土、己月、庚水、辛气、壬计、癸罗；化曜十神禄暗福耗荫贵刑印囚权轮转。</li>
<li><b>行限</b>：洞微大限依歌诀定数、命宫年数随太阳宫内度浮动10–20年、限序地支顺行；小限一岁起命宫逐岁逆布。童限有无、起限岁数各派不一，本盘取通行定率并明示。</li>
<li><b>真太阳时</b>：生时支默认按出生地真太阳时（经度差+均时差）定，星位取出生实际瞬间；可切换钟表时定支。出生时间越准，命宫越准；临界时辰请两种口径对照。</li>
<li><b>性别</b>：洞微大限不分男女顺逆；性别供解读参看（如夫妻宫论法）。</li>
</ul>
</div>

<SectionTitle>参考项目与资料</SectionTitle>
<div className="soft-card mt-2 rounded-3xl p-4">
<ul className="list-disc space-y-1.5 pl-5">
<li>开源排盘引擎 {link("https://github.com/Brhiza/mingyu", "Brhiza/mingyu")}（MIT，含七政四余与西洋星盘，天文引擎 astronomy-engine）——本盘只核对口径，引擎自实现。</li>
<li>{link("https://mingge.org/natal/qizheng", "命格宇宙 · 七政四余排盘")}——太阳起卯安命、命度三主、行限口径对照。</li>
<li>{link("https://www.aixingzuo.cc/bazi/120383.html", "七政四余怎么排盘安命")}——时加太阳数至卯、命度同络的例解。</li>
<li>{link("https://www.douban.com/note/773496070/", "占星术与七政四余之星体庙旺落陷起源")}——《星学大成》庙旺喜乐歌。</li>
<li>{link("https://www.asklingshu.com/wendian/topic/qizheng-dongwei-daxian-and-limit-degrees", "七政四余限度出宫与洞微大限原典详解")}——大限年数与流派分歧。</li>
<li>古籍：《张果星宗》《果老星宗》《星学大成》《三辰通载》；AI 解读时会联网查古籍规则交叉核对并附来源。</li>
</ul>
</div>

<p className="mt-5 text-center text-sm text-[#b18fc9]">青棠 整理 · 仅供娱乐 · 传统文化参考</p>
</div>
);
}

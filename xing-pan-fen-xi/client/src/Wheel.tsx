import type { ApiResponse } from "./api";
import { api } from "./api";

type Profile = ApiResponse<typeof api, "listProfiles">["profiles"][number];
export type Chart = Profile["chart"];
export type Star = Chart["stars"][number];

const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const ELEMENT_COLOR: Record<string, string> = {
  木: "#2e9e6b", 火: "#e05252", 土: "#c98a2d", 金: "#b8860b", 水: "#3b7dd8",
};
// 子宫在上（北），黄经逆时针增加（仰观天象）：屏幕角 a = 405 - 黄经（数学方向，y 取反）
function polar(cx: number, cy: number, r: number, lon: number): [number, number] {
  const a = ((405 - lon) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
}
function arcPath(cx: number, cy: number, rOuter: number, rInner: number, lonStart: number, lonEnd: number): string {
  const [x1, y1] = polar(cx, cy, rOuter, lonStart);
  const [x2, y2] = polar(cx, cy, rOuter, lonEnd);
  const [x3, y3] = polar(cx, cy, rInner, lonEnd);
  const [x4, y4] = polar(cx, cy, rInner, lonStart);
  const large = lonEnd - lonStart > 180 ? 1 : 0;
  // 黄经增加为逆时针（屏幕坐标下 sweep=0）
  return `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${large} 0 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 ${large} 1 ${x4} ${y4} Z`;
}
function labelAngle(lon: number): number {
  // 切向文字角度，左半边翻转防倒置
  let a = 405 - lon; // 数学角
  let rot = 90 - a; // 屏幕旋转
  rot = ((rot % 360) + 360) % 360;
  if (rot > 90 && rot < 270) rot -= 180;
  return rot;
}

export function Wheel({
  chart, selectedStar, selectedPalace, onSelectStar, onSelectPalace, compact,
}: {
  chart: Chart | null;
  selectedStar: string | null;
  selectedPalace: string | null;
  onSelectStar?: (key: string) => void;
  onSelectPalace?: (branch: string) => void;
  compact?: boolean;
}) {
  const S = 420, C = S / 2;
  const rXiuOut = 204, rXiuIn = 178, rPalOut = 178, rPalIn = 132, rStar = 112, rInner = 88;
  const palaces = chart?.palaces ?? BRANCHES.map((branch) => ({
    branch, name: "", lord: "", lordName: "", direction: "", starKeys: [] as string[], isMing: false, isShen: false,
  }));
  const mansions = chart?.mansions ?? [];
  const stars = chart?.stars ?? [];

  // 曜防重叠：近度曜微调显示角 + 径向双道错位（真实黄经在详情里）
  const displayLon = new Map<string, number>();
  const displayR = new Map<string, number>();
  const sorted = [...stars].sort((a, b) => a.lon - b.lon);
  let prev = -999;
  let lane = 0;
  for (const s of sorted) {
    let lon = s.lon;
    if (lon - prev < 9) {
      lon = prev + 9;
      lane = lane === 0 ? 1 : 0;
    } else {
      lane = 0;
    }
    displayLon.set(s.key, lon);
    displayR.set(s.key, lane === 0 ? rStar + 6 : rStar - 24);
    prev = lon;
  }

  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="w-full h-auto select-none" role="img"
      aria-label={chart ? `七政四余星盘：命宫${chart.ming.branch}宫，命度${chart.ming.xiuFull}` : "七政四余星盘轮盘"}>
      <defs>
        <radialGradient id="wheelBg" cx="50%" cy="42%" r="65%">
          <stop offset="0%" stopColor="#fffafd" />
          <stop offset="70%" stopColor="#fdf0fa" />
          <stop offset="100%" stopColor="#f3e4fd" />
        </radialGradient>
        <linearGradient id="mingGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#f9a8d4" stopOpacity="0.65" />
        </linearGradient>
      </defs>
      <circle cx={C} cy={C} r={rXiuOut + 4} fill="url(#wheelBg)" stroke="#e9c8f5" strokeWidth="1.5" />
      <circle cx={C} cy={C} r={rXiuOut} fill="none" stroke="#d9a441" strokeWidth="0.8" opacity="0.6" />

      {/* 二十八宿外环 */}
      {mansions.map((m) => {
        const mid = m.startLon + m.widthDeg / 2;
        const [tx, ty] = polar(C, C, (rXiuOut + rXiuIn) / 2, mid);
        return (
          <g key={m.name}>
            <path d={arcPath(C, C, rXiuOut, rXiuIn, m.startLon, m.startLon + m.widthDeg)}
              fill={["木", "火"].includes(m.lord) ? "rgba(167,139,250,0.10)" : "rgba(244,114,182,0.08)"}
              stroke="#e5c3f2" strokeWidth="0.6" />
            {m.widthDeg > 6 && (
              <text x={tx} y={ty} fontSize="11" fill="#8b5cf6" textAnchor="middle" dominantBaseline="middle"
                transform={`rotate(${labelAngle(mid)} ${tx} ${ty})`} className="serif">{m.name}</text>
            )}
          </g>
        );
      })}

      {/* 十二宫环 */}
      {palaces.map((p) => {
        const signIdx = (10 - BRANCHES.indexOf(p.branch) + 12) % 12;
        const start = signIdx * 30, mid = start + 15;
        const [bx, by] = polar(C, C, rPalIn + 32, mid);
        const [nx, ny] = polar(C, C, rPalIn + 13, mid);
        const selected = selectedPalace === p.branch;
        return (
          <g key={p.branch} onClick={() => onSelectPalace?.(p.branch)} style={{ cursor: onSelectPalace ? "pointer" : "default" }}>
            <path d={arcPath(C, C, rPalOut, rPalIn, start, start + 30)}
              fill={p.isMing ? "url(#mingGrad)" : p.isShen ? "rgba(244,114,182,0.22)" : selected ? "rgba(167,139,250,0.28)" : "rgba(255,255,255,0.35)"}
              stroke={selected ? "#d946ef" : "#dfb8f0"} strokeWidth={selected ? 1.8 : 0.8} />
            <text x={bx} y={by} fontSize="17" fontWeight="700" fill={p.isMing ? "#b45309" : "#6d28d9"}
              textAnchor="middle" dominantBaseline="middle" className="serif">{p.branch}</text>
            {p.name && (
              <text x={nx} y={ny} fontSize="11.5" fill="#9a5fc0" textAnchor="middle" dominantBaseline="middle"
                transform={`rotate(${labelAngle(mid)} ${nx} ${ny})`} className="serif">
                {p.name}{p.isMing ? " ★" : p.isShen ? " ·身" : ""}
              </text>
            )}
          </g>
        );
      })}

      <circle cx={C} cy={C} r={rPalIn} fill="rgba(255,255,255,0.55)" stroke="#e5c3f2" strokeWidth="0.8" />
      <circle cx={C} cy={C} r={rInner} fill="none" stroke="#eccdf7" strokeWidth="0.8" />

      {/* 命宫三方四正线 + 命度线 */}
      {chart && (() => {
        const mingLon = chart.ming.lon;
        const [mx, my] = polar(C, C, rInner, mingLon);
        return (
          <g stroke="#c084fc" strokeWidth="0.9" opacity="0.75">
            {[90, 120, 180, 240, 270].map((off) => {
              const [x, y] = polar(C, C, rInner, mingLon + off);
              return <line key={off} x1={mx} y1={my} x2={x} y2={y} strokeDasharray={off === 180 ? "" : "3 3"} />;
            })}
            <circle cx={C} cy={C} r={rInner} fill="none" />
          </g>
        );
      })()}
      {chart && (() => {
        const [x1, y1] = polar(C, C, 34, chart.ming.lon);
        const [x2, y2] = polar(C, C, rPalOut, chart.ming.lon);
        return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#d9a441" strokeWidth="2" strokeDasharray="5 3" />;
      })()}

      {/* 十一曜 */}
      {stars.map((s) => {
        const lon = displayLon.get(s.key) ?? s.lon;
        const rr = displayR.get(s.key) ?? rStar;
        const [x, y] = polar(C, C, rr, lon);
        const [lx1, ly1] = polar(C, C, rPalIn, s.lon);
        const [lx2, ly2] = polar(C, C, rr + 14, lon);
        const selected = selectedStar === s.key;
        const color = ELEMENT_COLOR[s.element] ?? "#7c3aed";
        return (
          <g key={s.key} onClick={() => onSelectStar?.(s.key)} style={{ cursor: onSelectStar ? "pointer" : "default" }}>
            <line x1={lx1} y1={ly1} x2={lx2} y2={ly2} stroke={color} strokeWidth="0.8" opacity="0.55" />
            <circle cx={x} cy={y} r={selected ? 15 : 13} fill={selected ? color : "#fff"} stroke={color} strokeWidth="1.6" />
            <text x={x} y={y + 1} fontSize="13" fontWeight="700" fill={selected ? "#fff" : color}
              textAnchor="middle" dominantBaseline="middle" className="serif">{s.short}</text>
            {s.retro && <text x={x + 11} y={y - 10} fontSize="9" fill="#e05252" textAnchor="middle">逆</text>}
          </g>
        );
      })}

      {/* 中心 */}
      <circle cx={C} cy={C} r={compact ? 40 : 46} fill="rgba(255,255,255,0.9)" stroke="#f0c6ec" strokeWidth="1" />
      <text x={C} y={C - 12} fontSize="16" fontWeight="700" fill="#6d28d9" textAnchor="middle" className="serif">本命星盘</text>
      <text x={C} y={C + 6} fontSize="9" letterSpacing="2" fill="#b18fc9" textAnchor="middle">QIZHENG · SIYU</text>
      <text x={C} y={C + 24} fontSize="11.5" fill="#c026d3" textAnchor="middle" className="serif">
        {chart ? `${chart.ming.branch}宫立命 · ${chart.ming.xiuFull}` : "七政四余"}
      </text>
    </svg>
  );
}

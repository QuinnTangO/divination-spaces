import { SPREADS, cardById, type SpreadKey, type TarotCard } from "../../../../server/src/domains/tarot/cards";
import type { ApiResponse } from "@hatch/space-sdk/client";
import { api } from "./api";

type Reading = ApiResponse<typeof api, "listHistory">["readings"][number];

const domainOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
};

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

export async function generateReadingImage(reading: Reading, followups: Reading["followups"]): Promise<Blob> {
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

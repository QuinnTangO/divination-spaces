// 六爻确定性排盘引擎最小测试集：bun test server/src/liuyao.test.ts
// 期望值按传统纳甲筮法手工核对（八宫世应、纳甲、六亲、伏神、干支交节、晚子时）。
import { describe, expect, test } from "bun:test";
import {
analyzeChart, buildChart, chartToText, hexName, pillarsAt, solarTermInstant,
} from "./liuyao";

const AT = new Date("2026-12-20T12:00:00+08:00"); // 丙午年 庚子月 戊辰日 戊午时

describe("八宫世应与纳甲六亲", () => {
test("乾为天：本宫世上爻应三爻，纳甲甲子寅辰壬午申戌", () => {
const c = buildChart([7, 7, 7, 7, 7, 7], AT);
expect(c.benName).toBe("乾为天");
expect(c.palace).toBe("乾宫");
expect(c.stage).toBe("本宫");
expect(c.shi).toBe(6);
expect(c.ying).toBe(3);
expect(c.lines.map((l) => l.najia)).toEqual(["甲子", "甲寅", "甲辰", "壬午", "壬申", "壬戌"]);
expect(c.lines.map((l) => l.liuqin)).toEqual(["子孙", "妻财", "父母", "官鬼", "兄弟", "父母"]);
expect(c.bianName).toBeNull();
});

test("坤为地：纳甲乙未巳卯癸丑亥酉", () => {
const c = buildChart([8, 8, 8, 8, 8, 8], AT);
expect(c.benName).toBe("坤为地");
expect(c.lines.map((l) => l.najia)).toEqual(["乙未", "乙巳", "乙卯", "癸丑", "癸亥", "癸酉"]);
expect(c.lines.map((l) => l.liuqin)).toEqual(["兄弟", "父母", "官鬼", "兄弟", "妻财", "子孙"]);
});

test("泽火革：坎宫四世，世四应初，四爻动变水火既济", () => {
const c = buildChart([7, 8, 7, 9, 7, 8], AT);
expect(c.benName).toBe("泽火革");
expect(c.bianName).toBe("水火既济");
expect(c.palace).toBe("坎宫");
expect(c.stage).toBe("四世");
expect(c.shi).toBe(4);
expect(c.ying).toBe(1);
expect(c.lines.map((l) => `${l.liuqin}${l.najia}${l.element}`)).toEqual([
"子孙己卯木", "官鬼己丑土", "兄弟己亥水", "兄弟丁亥水", "父母丁酉金", "官鬼丁未土",
]);
expect(c.lines[3]?.changed).toMatchObject({ liuqin: "父母", najia: "戊申", element: "金"});
});

test("天地否：子孙不上卦，伏于初爻之下（甲子水）", () => {
const c = buildChart([8, 8, 8, 7, 7, 7], AT);
expect(c.benName).toBe("天地否");
expect(c.palace).toBe("乾宫");
expect(c.lines[0]?.fushen).toBe("子孙 甲子水");
});

test("六十四卦名互不重复", () => {
const names = new Set<string>();
for (let n = 0; n < 64; n++) {
names.add(hexName([0, 1, 2, 3, 4, 5].map((i) => (n >> i) & 1)));
}
expect(names.size).toBe(64);
});
});

describe("chartToText 给 AI 的卦盘文本", () => {
test("世应标记不丢失（P0 回归）", () => {
const text = chartToText("测试", "事业", buildChart([7, 8, 7, 9, 7, 8], AT));
expect(text).toContain("四爻 玄武 兄弟 丁亥水 阳（老阳动） ");
expect(text).toContain("初爻 勾陈 子孙 己卯木 阳 ");
});

test("只有 marks 没有 states 的爻也拼接标记（P0 回归）", () => {
// 泽火革五爻父母丁酉金：states 为空、marks 有桃花；初爻 marks 有卦身
const c = buildChart([7, 8, 7, 9, 7, 8], AT);
expect(c.lines[4]?.states).toEqual([]);
expect(c.lines[4]?.marks).toContain("桃花");
const text = chartToText("测试", "事业", c);
expect(text).toContain("状态:桃花");
expect(text).toContain("状态:卦身");
});
});

describe("干支四柱：交节时刻与晚子时", () => {
test("2026 立春交节时刻约 2 月 4 日凌晨（北京时间）", () => {
const lichun = solarTermInstant(2026, 315);
const bj = new Date(lichun.getTime() + 8 * 3600_000);
expect(bj.getUTCMonth()).toBe(1);
expect(bj.getUTCDate()).toBe(4);
expect(bj.getUTCHours()).toBeGreaterThanOrEqual(3);
expect(bj.getUTCHours()).toBeLessThanOrEqual(5);
});

test("立春交节前后年柱月建不同（同日凌晨 vs 上午）", () => {
const before = pillarsAt(new Date("2026-02-04T02:00:00+08:00"));
const after = pillarsAt(new Date("2026-02-04T06:00:00+08:00"));
expect(before.year).toBe("乙巳");
expect(before.monthBranch).toBe("丑");
expect(after.year).toBe("丙午");
expect(after.monthBranch).toBe("寅");
expect(after.month).toBe("庚寅");
});

test("大雪交节当日亥月转子月", () => {
expect(pillarsAt(new Date("2026-12-07T00:30:00+08:00")).monthBranch).toBe("亥");
expect(pillarsAt(new Date("2026-12-07T12:00:00+08:00")).monthBranch).toBe("子");
});

test("23 时晚子时换日：日柱进次日，时支仍子", () => {
const before = pillarsAt(new Date("2026-12-20T22:59:00+08:00"));
const after = pillarsAt(new Date("2026-12-20T23:01:00+08:00"));
const nextDay = pillarsAt(new Date("2026-12-21T00:01:00+08:00"));
expect(before.day).toBe("戊辰");
expect(after.day).toBe("己巳");
expect(after.hour).toBe("甲子");
expect(after.day).toBe(nextDay.day);
expect(after.hour).toBe(nextDay.hour);
expect(after.dateLabel).toContain("2026-12-20 23:01");
});

test("旬空随日柱：戊辰日旬空戌亥", () => {
const p = pillarsAt(AT);
expect([p.year, p.month, p.day, p.hour]).toEqual(["丙午", "庚子", "戊辰", "戊午"]);
expect(p.xunKong).toEqual(["戌", "亥"]);
});
});

describe("用神与应期候选", () => {
test("事业取官鬼，两现取舍并给应期候选", () => {
const a = analyzeChart(buildChart([7, 8, 7, 9, 7, 8], AT), "事业");
expect(a.yongshenLabel).toContain("官鬼");
expect(a.yongshenDesc).toContain("二爻 官鬼 己丑土");
expect(a.yingqi.length).toBeGreaterThan(0);
expect(a.yingqi.map((y) => y.rule)).toContain("静衰逢值");
});
});

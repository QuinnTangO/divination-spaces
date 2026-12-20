// 七政四余排盘引擎金标准回归测试。
// 金标准生辰为虚构测试生辰（非任何真人），期望值由当前引擎实测锁定，
// 并以已知历表事实交叉校验（2000-01-01 太阳在摩羯约10°、1990-06-15 太阳在双子约23.7°）。
// 改动排盘口径（安命/宿界/四余/庙旺/大限）导致本测试失败时，须先确认是口径变更而非 bug，再更新期望值并在提交说明中写明。
import { describe, expect, test } from "bun:test";
import { buildChart, buildFlowYear, type BirthInput } from "../server/src/domains/qizheng/qizheng";

const CASE_A: BirthInput = {
  birthDate: "2000-01-01", birthTime: "12:00", tzOffsetMin: 480,
  lat: 39.9, lon: 116.4, gender: "男", frame: "回归", hourMode: "真太阳时",
};
const CASE_B: BirthInput = {
  birthDate: "1990-06-15", birthTime: "08:30", tzOffsetMin: 480,
  lat: 35.41, lon: 116.59, gender: "女", frame: "回归", hourMode: "真太阳时",
};

const star = (c: ReturnType<typeof buildChart>, name: string) => {
  const s = c.stars.find((x) => x.name === name);
  if (!s) throw new Error(`缺曜 ${name}`);
  return s;
};

describe("金标准 A：2000-01-01 12:00 北京 回归制真太阳时", () => {
  const chart = buildChart(CASE_A);
  test("命身三主与四柱", () => {
    expect(chart.ming.branch).toBe("戌");
    expect(chart.ming.degreeInPalace).toBeCloseTo(10.03, 1);
    expect(chart.ming.xiuFull).toBe("壁水貐");
    expect(chart.ming.lordName).toBe("荧惑");
    expect(chart.ming.degreeLordName).toBe("辰星");
    expect(chart.shen.branch).toBe("卯");
    expect(chart.pillars).toEqual({ year: "己卯", month: "丙子", day: "戊午", hour: "戊午" });
    expect(chart.trueSolar.hourBranch).toBe("午");
  });
  test("十一曜落宫落宿", () => {
    const expected: [string, string, number, string][] = [
      ["太阳", "丑", 10.03, "斗木獬"], ["太阴", "卯", 9.31, "亢金龙"],
      ["岁星", "戌", 25.24, "奎木狼"], ["荧惑", "子", 27.71, "虚日鼠"],
      ["镇星", "酉", 10.4, "娄金狗"], ["太白", "寅", 1.16, "房日兔"],
      ["辰星", "丑", 1.37, "箕水豹"], ["紫炁", "辰", 9.47, "轸水蚓"],
      ["月孛", "寅", 23.32, "尾火虎"], ["罗睺", "午", 5.06, "井木犴"],
      ["计都", "子", 5.06, "牛金牛"],
    ];
    expect(chart.stars).toHaveLength(11);
    for (const [name, branch, degree, xiuFull] of expected) {
      const s = star(chart, name);
      expect(s.branch).toBe(branch);
      expect(s.degreeInPalace).toBeCloseTo(degree, 1);
      expect(s.xiuFull).toBe(xiuFull);
    }
    // 罗计恒对宫
    expect(star(chart, "罗睺").degreeInPalace).toBeCloseTo(star(chart, "计都").degreeInPalace, 6);
  });
  test("格局、大限、西洋参考与流年", () => {
    expect(chart.patterns.map((p) => p.name)).toEqual(["恩星照命", "命主得地"]);
    expect(chart.daxian[0]).toMatchObject({ palaceName: "命宫", branch: "戌", years: 13.3, startAge: 0, endAge: 13.3 });
    expect(chart.western.sun.sign).toBe("摩羯");
    expect(chart.western.sun.degree).toBeCloseTo(10.03, 1);
    expect(chart.western.moon.sign).toBe("天蝎");
    const flow = buildFlowYear(CASE_A, chart, 2026);
    expect(flow.ganzhi).toBe("丙午");
    expect(flow.taiSui).toEqual({ branch: "午", palaceName: "男女" });
    expect(flow.xiaoxian).toEqual({ palaceName: "兄弟", branch: "申" });
    expect(flow.nominalAge).toBe(27);
  });
});

describe("金标准 B：1990-06-15 08:30 济宁 回归制真太阳时", () => {
  const chart = buildChart(CASE_B);
  test("命身三主与四柱", () => {
    expect(chart.ming.branch).toBe("未");
    expect(chart.ming.degreeInPalace).toBeCloseTo(23.67, 1);
    expect(chart.ming.xiuFull).toBe("井木犴");
    expect(chart.ming.lordName).toBe("太阴");
    expect(chart.ming.degreeLordName).toBe("岁星");
    expect(chart.shen.branch).toBe("亥");
    expect(chart.pillars).toEqual({ year: "庚午", month: "壬午", day: "辛亥", hour: "壬辰" });
  });
  test("十一曜落宫与庙旺", () => {
    const expected: [string, string, string][] = [
      ["太阳", "申", "平"], ["太阴", "亥", "平"], ["岁星", "未", "旺"],
      ["荧惑", "戌", "乐"], ["镇星", "丑", "庙/乐"], ["太白", "酉", "乐"],
      ["辰星", "申", "乐"], ["紫炁", "申", "庙"], ["月孛", "卯", "平"],
      ["罗睺", "子", "陷"], ["计都", "午", "陷"],
    ];
    for (const [name, branch, dignity] of expected) {
      const s = star(chart, name);
      expect(s.branch).toBe(branch);
      expect(s.dignity.join("/")).toBe(dignity);
    }
    expect(chart.western.sun.sign).toBe("双子");
    expect(chart.western.sun.degree).toBeCloseTo(23.67, 1);
    expect(chart.daxian[0]).toMatchObject({ palaceName: "命宫", branch: "未", years: 17.9 });
  });
  test("恒星制与回归制命宫差一宫（口径差异锁定）", () => {
    const sidereal = buildChart({ ...CASE_B, frame: "恒星", hourMode: "钟表时" });
    expect(sidereal.ming.branch).toBe("申");
    expect(sidereal.frameOffset).toBeGreaterThan(23);
    expect(sidereal.frameOffset).toBeLessThan(25);
    // 宿位不随口径变（以距星定界）
    expect(sidereal.ming.xiuFull).toBe(chart.ming.xiuFull);
  });
});

describe("引擎不变量", () => {
  test("十二宫齐全、命宫唯一、大限连续覆盖", () => {
    const chart = buildChart(CASE_B);
    expect(chart.palaces).toHaveLength(12);
    expect(chart.palaces.filter((p) => p.isMing)).toHaveLength(1);
    expect(chart.palaces.filter((p) => p.isShen)).toHaveLength(1);
    expect(chart.daxian).toHaveLength(12);
    for (let i = 1; i < chart.daxian.length; i++) {
      expect(chart.daxian[i]!.startAge).toBeCloseTo(chart.daxian[i - 1]!.endAge, 1);
    }
    // 同输入同盘（确定性）
    expect(buildChart(CASE_B)).toEqual(chart);
  });
});

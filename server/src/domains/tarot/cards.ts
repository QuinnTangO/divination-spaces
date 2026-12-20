// 78 张塔罗牌库：22 大阿卡纳 + 56 小阿卡纳。牌义为通用塔罗知识简述，
// 解读时另行联网查证，页面牌义库与解读兜底共用此数据。
export interface TarotCard {
  id: string;
  name: string;
  en: string;
  arcana: "major" | "wands" | "cups" | "swords" | "pentacles";
  numeral: string;
  symbol: string;
  keywords: string[];
  upright: string;
  reversed: string;
}

const M = (
  id: string, name: string, en: string, numeral: string, symbol: string,
  keywords: string[], upright: string, reversed: string,
): TarotCard => ({ id, name, en, arcana: "major", numeral, symbol, keywords, upright, reversed });

export const MAJORS: TarotCard[] = [
  M("fool", "愚者", "The Fool", "0", "🕊", ["新开始", "自由", "冒险"], "带着好奇踏出第一步，不被经验束缚，适合开启新旅程。", "冲动冒进或迟迟不敢出发，先看清脚下的路。"),
  M("magician", "魔术师", "The Magician", "I", "✦", ["行动力", "资源", "创造"], "手边资源齐备，主动出手就能把想法变成现实。", "计划落不了地，或能力被用错了地方。"),
  M("high-priestess", "女祭司", "The High Priestess", "II", "☽", ["直觉", "静观", "秘密"], "答案在安静处，先听内心的声音，不必急着表态。", "忽略直觉，或被表象信息误导。"),
  M("empress", "女皇", "The Empress", "III", "♛", ["丰盛", "滋养", "感官"], "滋养与被滋养的时期，关系与生活都在生长。", "过度付出或依赖，先照顾好自己。"),
  M("emperor", "皇帝", "The Emperor", "IV", "♜", ["秩序", "掌控", "责任"], "建立规则与边界，稳扎稳打地推进。", "控制欲过强或秩序崩塌，需要重新立规矩。"),
  M("hierophant", "教皇", "The Hierophant", "V", "⛪", ["传统", "指引", "承诺"], "遵循成熟经验与承诺，向可信的人请教。", "被旧规矩困住，或对权威盲从。"),
  M("lovers", "恋人", "The Lovers", "VI", "♥", ["选择", "吸引", "价值观"], "心与价值观一致的选择，关系里有真诚的吸引。", "选择摇摆，或关系价值观不一致。"),
  M("chariot", "战车", "The Chariot", "VII", "♞", ["意志", "推进", "胜利"], "靠意志力整合方向，全力推进可获进展。", "方向拉扯、失控，先稳住节奏。"),
  M("strength", "力量", "Strength", "VIII", "🦁", ["温柔", "耐心", "内在力量"], "以柔克刚，耐心与包容比强硬更有效。", "自我怀疑或情绪失控，先安抚自己。"),
  M("hermit", "隐者", "The Hermit", "IX", "🏮", ["独处", "反思", "寻找"], "暂时退一步独处反思，答案在内在探索里。", "过度孤立，或逃避该面对的问题。"),
  M("wheel", "命运之轮", "Wheel of Fortune", "X", "☸", ["转机", "周期", "机遇"], "局势正在转动，顺势抓住出现的机会。", "时机未到或运势起伏，忌逆势硬推。"),
  M("justice", "正义", "Justice", "XI", "⚖", ["公平", "因果", "决断"], "以事实与公平做决定，种什么因得什么果。", "偏颇或逃避责任，需要直面后果。"),
  M("hanged-man", "倒吊人", "The Hanged Man", "XII", "🙃", ["暂停", "换视角", "等待"], "主动暂停、换个角度看，等待本身有价值。", "无谓的拖延与牺牲，该动起来了。"),
  M("death", "死神", "Death", "XIII", "🦋", ["结束", "蜕变", "放下"], "一个阶段真正结束，放下才能迎来新生。", "抗拒改变，旧事拖着不肯落幕。"),
  M("temperance", "节制", "Temperance", "XIV", "🏺", ["平衡", "调和", "耐心"], "调和对立面，细水长流地把事情做到平衡。", "失衡与急躁，先把节奏放慢。"),
  M("devil", "恶魔", "The Devil", "XV", "⛓", ["束缚", "欲望", "执念"], "看清是什么在绑住你，执念与诱惑需要被命名。", "开始挣脱束缚，松绑的时机到了。"),
  M("tower", "高塔", "The Tower", "XVI", "⚡", ["突变", "打破", "真相"], "旧结构被打破虽突然，却让真相浮现。", "勉强维持摇摇欲坠的局面，变化被推迟。"),
  M("star", "星星", "The Star", "XVII", "★", ["希望", "疗愈", "灵感"], "低潮之后的修复与希望，一点一点重新相信。", "失望太久不敢期待，先把期待缩小到可做到的事。"),
  M("moon", "月亮", "The Moon", "XVIII", "☾", ["不安", "梦境", "潜意识"], "信息不明、情绪放大，先别急着下结论。", "迷雾渐散，隐藏的事开始显形。"),
  M("sun", "太阳", "The Sun", "XIX", "☀", ["喜悦", "成功", "活力"], "明朗坦荡的好状态，适合展示与庆祝。", "喜悦打折或过度乐观，仍需脚踏实地。"),
  M("judgement", "审判", "Judgement", "XX", "🎺", ["觉醒", "召唤", "复盘"], "复盘过去、响应内心的召唤，做出升级选择。", "自我批判过重，或迟迟不肯翻篇。"),
  M("world", "世界", "The World", "XXI", "🌍", ["圆满", "完成", "整合"], "一个周期圆满完成，成果值得被确认。", "收尾未完成，差最后一步整合。"),
];

const SUITS = [
  { key: "wands" as const, name: "权杖", en: "Wands", symbol: "🪄", theme: "行动、热情与事业推进" },
  { key: "cups" as const, name: "圣杯", en: "Cups", symbol: "🏆", theme: "情感、关系与内心感受" },
  { key: "swords" as const, name: "宝剑", en: "Swords", symbol: "🗡", theme: "思维、沟通与抉择" },
  { key: "pentacles" as const, name: "星币", en: "Pentacles", symbol: "🪙", theme: "金钱、工作与现实生活" },
];

const RANKS: Array<[string, string, string, string, string]> = [
  // [中文, 英文, 关键词, 正位, 逆位]
  ["王牌", "Ace", "新机会", "一颗新的种子出现，适合启动。", "机会延迟或没接住，先调整状态。"],
  ["二", "Two", "平衡选择", "在两个方向之间权衡，需要做决定。", "犹豫不决或平衡被打破。"],
  ["三", "Three", "初步成果", "初步成果显现，合作与扩展有空间。", "计划受阻或合作不顺。"],
  ["四", "Four", "稳定", "局面趋于稳定，适合守成与休整。", "停滞或不安稳，需要松动。"],
  ["五", "Five", "冲突变化", "出现摩擦与变化，考验应对方式。", "冲突缓和，或回避问题。"],
  ["六", "Six", "和谐进展", "事情向和谐方向进展，付出有回应。", "进展不均，付出与回报失衡。"],
  ["七", "Seven", "评估坚持", "评估现状、守住立场，坚持有意义。", "信心动摇或策略需要调整。"],
  ["八", "Eight", "加速行动", "节奏加快，专注投入会有回报。", "忙乱无序或被卡住。"],
  ["九", "Nine", "接近完成", "接近目标，仍需最后一程的耐心。", "疲惫焦虑，先恢复再冲刺。"],
  ["十", "Ten", "圆满收尾", "一个阶段的收尾与承担，结果显现。", "负担过重或收尾拖沓。"],
  ["侍从", "Page", "学习消息", "带着好奇学习，新消息或新尝试。", "消息延迟或不够成熟。"],
  ["骑士", "Knight", "主动追求", "主动出击、追求目标，行动力强。", "急躁冒进或行动停滞。"],
  ["王后", "Queen", "滋养洞察", "以成熟洞察滋养局面，内在稳定。", "情绪化或过度操心。"],
  ["国王", "King", "掌控领导", "成熟掌控局面，适合做主导决定。", "控制欲或权威失衡。"],
];

export const MINORS: TarotCard[] = SUITS.flatMap((suit) =>
  RANKS.map(([zh, en, kw, up, rev], i) => ({
    id: `${suit.key}-${i + 1}`,
    name: `${suit.name}${zh}`,
    en: `${en} of ${suit.en}`,
    arcana: suit.key,
    numeral: zh,
    symbol: suit.symbol,
    keywords: [kw, suit.theme.split("、")[0] ?? suit.theme],
    upright: `${suit.name}主${suit.theme}。${up}`,
    reversed: `${suit.name}主${suit.theme}。${rev}`,
  })),
);

export const ALL_CARDS: TarotCard[] = [...MAJORS, ...MINORS];
const deckById = new Map(ALL_CARDS.map(card => [card.id, card]));
export function cardById(id: string): TarotCard {
  const card = deckById.get(id);
  if (!card) throw new Error('无法识别这张塔罗牌，请核对记录');
  return card;
}

export const SPREADS = {
  threeGuide: {
    name: "3张+方向牌",
    desc: "短视频常用抽法：先抽3张看事态脉络，最后1张方向牌收尾指引",
    positions: ["第一张", "第二张", "第三张", "方向牌"],
  },
  single: { name: "单牌指引", desc: "一张牌看当下最需要的指引", positions: ["指引"] },
  yesno: { name: "是或否", desc: "快速看一件事的倾向", positions: ["倾向"] },
  decision: { name: "决策二选一", desc: "两个选项各自的得失与建议", positions: ["选项A的好处", "选项A的代价", "选项B的好处", "选项B的代价", "综合建议"] },
  three: { name: "三牌时间线", desc: "过去、现在、未来的脉络", positions: ["过去", "现在", "未来"] },
  mindBodySpirit: { name: "身心灵", desc: "身体、头脑与心灵的状态", positions: ["身体", "头脑", "心灵"] },
  love: { name: "爱情十字", desc: "你、对方与这段关系的走向", positions: ["你", "对方", "关系现状", "阻碍", "走向"] },
  career: { name: "事业发展", desc: "现状、机会、挑战与下一步", positions: ["现状", "机会", "挑战", "行动", "结果"] },
  problem: { name: "问题解决", desc: "拆解问题并找到突破口", positions: ["问题核心", "成因", "隐藏因素", "突破口", "结果"] },
  relationship: { name: "关系牌阵", desc: "两个人各自的状态与共同课题", positions: ["你的状态", "对方状态", "你的期待", "对方期待", "共同课题", "阻碍", "走向"] },
  pentagram: { name: "五芒星", desc: "五元素视角看整体局面", positions: ["火·行动", "水·情感", "风·思维", "土·现实", "灵·核心"] },
  horseshoe: { name: "马蹄牌阵", desc: "从过去到结果的七步全景", positions: ["过去", "现在", "隐藏影响", "阻碍", "环境", "建议", "结果"] },
  celtic: {
    name: "凯尔特十字",
    desc: "最经典的十牌全盘分析",
    positions: ["现状", "挑战", "潜意识", "过去", "目标", "未来", "自我态度", "环境影响", "希望与恐惧", "结果"],
  },
  zodiac: {
    name: "黄道十二宫",
    desc: "十二个生活领域逐一检视",
    positions: ["自我", "金钱", "沟通", "家庭", "恋爱创造", "健康工作", "伴侣合作", "深层转变", "远行信念", "事业地位", "朋友愿景", "潜意识"],
  },
  year: {
    name: "全年运势",
    desc: "未来十二个月加年度主题",
    positions: ["第1个月", "第2个月", "第3个月", "第4个月", "第5个月", "第6个月", "第7个月", "第8个月", "第9个月", "第10个月", "第11个月", "第12个月", "年度主题"],
  },
} as const;
export type SpreadKey = keyof typeof SPREADS;

export const DIRECTIONS = ["感情", "事业", "财运", "综合"] as const;

export const STYLES = ["全盘合成", "结构化逐张", "叙事", "快速答案", "深挖追问"] as const;
export type ReadingStyle = (typeof STYLES)[number];
export const STYLE_DESC: Record<ReadingStyle, string> = {
  "全盘合成": "把所有牌合成一个连贯结论",
  "结构化逐张": "结论简短，逐张拆解更细",
  "叙事": "像讲一个故事一样串起牌面",
  "快速答案": "一句话先给答案，要点式",
  "深挖追问": "结论之外抛出值得深挖的问题",
};

/* ---------- 牌面详情：元素 / 占星 / 数字学 / 象征（全中文） ---------- */
export interface CardDetail {
  element: string;
  astro: string;
  numerology: string;
  symbolism: string;
  suitLabel: string;
  isCourt: boolean;
}

const MAJOR_DETAIL: Record<string, [string, string, string, string]> = {
  fool: ["风", "天王星", "0 · 无限潜能与起点", "悬崖边的旅人带着小包袱，脚边的小狗提醒他看路——纯真与冒险并存。"],
  magician: ["风", "水星", "1 · 意志与开创", "桌上摆齐四元素工具，一手指向天、一手指向地——把想法落地为现实。"],
  "high-priestess": ["水", "月亮", "2 · 直觉与二元", "坐在黑白两柱之间，手持卷轴——未说出口的智慧与潜意识。"],
  empress: ["土", "金星", "3 · 生长与丰盛", "坐在麦田与森林前，头戴星冠——滋养、感官与大自然的丰饶。"],
  emperor: ["火", "白羊座", "4 · 结构与稳定", "坐在石座上俯瞰山峦——规则、边界与父性的秩序。"],
  hierophant: ["土", "金牛座", "5 · 传承与教导", "向信徒传授教义——传统、仪式与可信的指引。"],
  lovers: ["风", "双子座", "6 · 和谐与选择", "天使之下的两人与两棵树——价值观一致的选择与吸引。"],
  chariot: ["水", "巨蟹座", "7 · 意志与推进", "驾驭黑白两只斯芬克斯——整合相反力量向前冲。"],
  strength: ["火", "狮子座", "8 · 力量与耐心", "女子温柔地合上狮子的嘴——以柔克刚的内在力量。"],
  hermit: ["土", "处女座", "9 · 内省与寻找", "提灯站在雪山之巅——独处中寻找自己的光。"],
  wheel: ["火", "木星", "10 · 周期与转机", "命运之轮转动，四角生物守望——运势的起落与时机。"],
  justice: ["风", "天秤座", "11 · 公平与因果", "一手持剑一手持天平——事实、责任与平衡的裁决。"],
  "hanged-man": ["水", "海王星", "12 · 暂停与换视角", "倒吊在树上却神情安详——主动等待，换个角度看世界。"],
  death: ["水", "天蝎座", "13 · 结束与蜕变", "白马骑士走过，太阳在远方升起——结束之后是新生。"],
  temperance: ["火", "射手座", "14 · 调和与耐心", "天使在两杯之间倒水，一脚踏水一脚踏地——平衡的艺术。"],
  devil: ["土", "摩羯座", "15 · 束缚与欲望", "被链条拴住的两人，链子其实松松地挂着——执念可以被松开。"],
  tower: ["火", "火星", "16 · 突变与真相", "闪电击中高塔，王冠坠落——旧结构崩塌，真相浮现。"],
  star: ["风", "水瓶座", "17 · 希望与疗愈", "女子在星空下向池塘与大地倒水——低潮后的修复与灵感。"],
  moon: ["水", "双鱼座", "18 · 潜意识与不安", "月光下两塔之间小路蜿蜒，狗与狼对月长嚎——迷雾中的直觉。"],
  sun: ["火", "太阳", "19 · 喜悦与成功", "孩童骑白马在向日葵前——明朗、坦荡与生命力。"],
  judgement: ["火", "冥王星", "20 · 觉醒与召唤", "天使吹响号角，人们从棺中起身——复盘过去，响应召唤。"],
  world: ["土", "土星", "21 · 圆满与整合", "舞者在月桂花环中，四角四元素守望——一个周期的圆满完成。"],
};

const SUIT_DETAIL: Record<string, { element: string; astro: string; symbolism: string; label: string }> = {
  wands: { element: "火", astro: "火象星座（白羊/狮子/射手）", symbolism: "发芽的木杖象征行动力、热情与事业的推进。", label: "权杖 · 火" },
  cups: { element: "水", astro: "水象星座（巨蟹/天蝎/双鱼）", symbolism: "盛满水的圣杯象征情感、关系与内心的感受。", label: "圣杯 · 水" },
  swords: { element: "风", astro: "风象星座（双子/天秤/水瓶）", symbolism: "锋利的宝剑象征思维、沟通、真相与抉择。", label: "宝剑 · 风" },
  pentacles: { element: "土", astro: "土象星座（金牛/处女/摩羯）", symbolism: "刻着五芒星的金币象征金钱、工作与现实生活。", label: "星币 · 土" },
};

const RANK_NUM: Record<string, string> = {
  "王牌": "1 · 种子与新机会", "二": "2 · 平衡与选择", "三": "3 · 初步成果", "四": "4 · 稳定与守成",
  "五": "5 · 冲突与变化", "六": "6 · 和谐与进展", "七": "7 · 评估与坚持", "八": "8 · 加速与专注",
  "九": "9 · 接近完成", "十": "10 · 圆满与收尾", "侍从": "宫廷牌 · 学习与消息",
  "骑士": "宫廷牌 · 行动与追求", "王后": "宫廷牌 · 滋养与洞察", "国王": "宫廷牌 · 掌控与领导",
};

export function cardDetail(card: TarotCard): CardDetail {
  if (card.arcana === "major") {
    const d = MAJOR_DETAIL[card.id] ?? ["风", "—", card.numeral, ""];
    return { element: d[0], astro: d[1], numerology: d[2], symbolism: d[3], suitLabel: "大阿卡纳", isCourt: false };
  }
  const suit = SUIT_DETAIL[card.arcana] ?? SUIT_DETAIL.wands!;
  const isCourt = ["侍从", "骑士", "王后", "国王"].includes(card.numeral);
  return {
    element: suit.element,
    astro: suit.astro,
    numerology: RANK_NUM[card.numeral] ?? card.numeral,
    symbolism: suit.symbolism,
    suitLabel: suit.label,
    isCourt,
  };
}

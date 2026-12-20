import { ALL_CARDS, type TarotCard } from '../server/src/domains/tarot/cards';

export type Drawn = { cardId: string; reversed: boolean; position: string; pickedIndex?: number };
export type Stage = 'shuffle' | 'gather' | 'pick' | 'deal' | 'reveal' | 'done';

// 跳过动效只走到下一个需要操作者的阶段，绝不选牌、改牌或发起解读。
export function skipMotion(stage: Stage): Stage {
  return stage === 'shuffle' || stage === 'gather' ? 'pick' : stage === 'pick' ? 'pick' : 'done';
}

export function dailyCard(dateKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Number.isFinite(Date.parse(dateKey)) ||
      new Date(dateKey).toISOString().slice(0, 10) !== dateKey) throw new Error('日期无效');
  let hash = 0;
  for (const ch of dateKey) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return { cardId: ALL_CARDS[hash % ALL_CARDS.length]!.id, reversed: hash % 4 === 0 };
}

export function cardsAt(deck: readonly Drawn[], indices: readonly number[], positions: readonly string[]): Drawn[] {
  if (indices.length > positions.length || new Set(indices).size !== indices.length) throw new Error('选牌位置有误');
  return indices.map((pickedIndex, order) => {
    const card = deck[pickedIndex];
    if (!Number.isInteger(pickedIndex) || !card || !positions[order]) throw new Error('选牌位置有误');
    return { ...card, pickedIndex, position: positions[order]! };
  });
}

export function verifyDraw(cards: readonly Drawn[], positions: readonly string[], seed: string, digital: boolean) {
  if (positions.length !== cards.length || cards.some((card, i) => card.position !== positions[i])) throw new Error('牌位与牌阵不匹配，请重新抽牌');
  if (new Set(cards.map(card => card.cardId)).size !== cards.length) throw new Error('同一张牌不能重复出现，请重新抽牌');
  if (!digital) {
    if (cards.some(card => card.pickedIndex !== undefined)) throw new Error('实体录入不应含有选牌位置');
    return;
  }
  if (!seed.trim() || cards.some(card => card.pickedIndex === undefined)) throw new Error('请使用完整的洗牌种子和选牌位置');
  const replayed = cardsAt(gsrShuffle(seed), cards.map(card => card.pickedIndex!), positions);
  if (replayed.some((card, i) => card.cardId !== cards[i]!.cardId || card.reversed !== cards[i]!.reversed)) {
    throw new Error('牌面与洗牌种子不一致，请重新抽牌');
  }
}

/* ---------- 真洗牌模拟：Gilbert–Shannon–Reeds 模型 ----------
   抽牌与解读严格分离：牌序只由洗牌算法决定（约10次 riffle + 切牌），
   AI 只读抽到的牌、绝不选牌。种子可复现同一副牌序。 */
function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function gsrShuffle(seedStr: string): Drawn[] {
  const rand = mulberry32(hashSeed(seedStr));
  let deck: TarotCard[] = [...ALL_CARDS];
  for (let riffle = 0; riffle < 10; riffle++) {
    // GSR：按二项分布切成两叠，再按剩余张数比例随机落牌合并
    let cut = 0;
    for (let i = 0; i < deck.length; i++) if (rand() < 0.5) cut++;
    let left = deck.slice(0, cut);
    let right = deck.slice(cut);
    const merged: TarotCard[] = [];
    while (left.length > 0 || right.length > 0) {
      const takeLeft = right.length === 0 || (left.length > 0 && rand() < left.length / (left.length + right.length));
      const next = takeLeft ? left.shift() : right.shift();
      if (next) merged.push(next);
    }
    deck = merged;
  }
  // 切牌
  const cutAt = Math.floor(rand() * deck.length);
  deck = [...deck.slice(cutAt), ...deck.slice(0, cutAt)];
  // 正逆位同样由种子决定，可复现
  return deck.map((c) => ({ cardId: c.id, reversed: rand() < 0.3, position: "" }));
}

import { expect, mock, spyOn, test } from 'bun:test';
import { getTableName } from 'drizzle-orm';
import * as tables from '../server/src/schema';
import type { Ctx } from '../tools/local/sdk';
import { gsrShuffle, cardsAt } from '../shared/tarot';
import { SPREADS } from '../server/src/domains/tarot/cards';

// Stub only Muse's definition/transport boundary. The handlers, Zod schemas,
// calculations and Drizzle migration journal all come from the unified Space.
mock.module('@hatch/space-sdk', () => import('../tools/local/sdk'));
mock.module('@hatch/space-sdk/client', () => import('../tools/local/client'));
const { createLocalRuntime } = await import('../tools/local/runtime');
const { Actions } = await import('../server/src/actions');

test('the combined registry exposes each domain handler once under its own prefix', async () => {
  const domains = {
    tarot: (await import('../server/src/domains/tarot/actions')).Actions,
    liuyao: (await import('../server/src/domains/liuyao/actions')).Actions,
    qizheng: (await import('../server/src/domains/qizheng/actions')).Actions,
  };
  for (const [prefix, handlers] of Object.entries(domains)) {
    for (const [name, handler] of Object.entries(handlers)) {
      expect(Reflect.get(Actions, prefix + '_' + name)).toBe(handler);
      expect(Object.hasOwn(Actions, name)).toBe(false);
    }
  }
});

test('all client facades send their own action prefix and preserve request fields', async () => {
  const domains = {
    tarot: (await import('../client/src/domains/tarot/api')).api,
    liuyao: (await import('../client/src/domains/liuyao/api')).api,
    qizheng: (await import('../client/src/domains/qizheng/api')).api,
  };
  const transport = spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ result: {} }));
  try {
    for (const [prefix, api] of Object.entries(domains)) {
      for (const [name, send] of Object.entries(api)) {
        // Observe only the wire payload; real schemas are exercised below.
        transport.mockResolvedValueOnce(Response.json({ result: {} }));
        const args = { question: '测试映射', id: 17 };
        const action = prefix + '_' + name;
        expect(Object.hasOwn(Actions, action)).toBe(true);
        await Reflect.apply(send, undefined, [args]);
        const [uri, init] = transport.mock.calls.at(-1)!;
        expect(uri).toBe('./actions');
        expect(JSON.parse(String(init?.body))).toEqual({ action, args });
      }
    }
  } finally { transport.mockRestore(); }
});

test('migrations match the namespaced schema, including the tarot parent/child relation', async () => {
  const { client } = await createLocalRuntime();
  try {
    const actual = await client.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name");
    const names = actual.rows.map(row => String(row.name));
    const expected = Object.values(tables).map(getTableName);
    expect(expected).toEqual(expect.arrayContaining([
      'tarot_readings', 'tarot_followups', 'tarot_card_meaning_cache', 'tarot_custom_spreads',
      'tarot_daily_draws', 'liuyao_readings', 'qizheng_profiles',
    ]));
    expect(new Set(expected).size).toBe(expected.length);
    for (const name of expected) expect(names).toContain(name);
    expect(names).not.toContain('readings');
    expect(names).not.toContain('profiles');
    const refs = await client.execute('PRAGMA foreign_key_list(tarot_followups)');
    expect(refs.rows[0]).toMatchObject({ table: 'tarot_readings', from: 'reading_id', on_delete: 'CASCADE' });
  } finally { client.close(); }
});

test('the three histories round-trip with overlapping ids; tarot retries and deletion stay local', async () => {
  const search = mock(async (_query: string) => ({ content: { results: [
    { title: '星星牌义', url: 'https://example.org/star', snippet: '希望与疗愈' },
  ] } }));
  const prompts: string[] = [];
  const inference: Ctx['inference'] = {
    async complete(prompt, { schema }) {
      prompts.push(prompt);
      const replies = [
        { needsBackground: false, subjects: [], focus: '' },
        { conclusion: '星星代表希望。', perCard: [{ position: '指引', cardName: '星星', text: '保持耐心。' }],
          advice: '分步推进。', tags: ['希望'], background: { needed: false, subjects: [], overview: '', timeline: [], gaps: [] } },
        '先列出一个可行的小目标。',
      ];
      for (const reply of replies) {
        const parsed = schema.safeParse(reply);
        if (parsed.success) return parsed.data;
      }
      throw new Error('Unexpected inference contract');
    },
  };
  const { call, client } = await createLocalRuntime('file::memory:', { inference, tool: { web_search: search } });
  try {
    const cast = { question: '新的工作适合吗？', category: '事业', lines: [7, 8, 7, 8, 7, 7], castAt: '2025-04-02T08:00:00+08:00' };
    const birth = { name: '测试档案', gender: '女', birthDate: new Date(Date.UTC(2001, 0, 1)).toISOString().slice(0, 10), birthTime: '12:00', lat: 39.9, lon: 116.4 };
    const tarot = { question: '如何开始？', direction: '综合', spread: 'single', source: '实体录入',
      cards: [{ cardId: 'star', reversed: false, position: '指引' }], clientRequestId: 'single-1' };
    const liuyao = await call('liuyao_createReading', cast);
    const qizheng = await call('qizheng_createProfile', birth);
    const first = await call('tarot_interpret', tarot);
    expect([liuyao.result.reading.id, qizheng.result.profile.id, first.result.reading.id]).toEqual([1, 1, 1]);
    expect(liuyao.result.reading.chart.benName).toBe('风火家人');
    expect(liuyao.result.reading.createdAt).toBe(new Date(cast.castAt).toISOString());
    expect(qizheng.result.profile.chart.stars).toHaveLength(11);
    expect(qizheng.result.profile.chart.palaces).toHaveLength(12);
    expect(first.invalidated).toBe(true);
    expect(search).toHaveBeenCalled();
    expect(first.result.reading.sources[0]?.url).toBe('https://example.org/star');
    expect(prompts.some(p => p.includes('希望与疗愈') && p.includes(tarot.question))).toBe(true);
    const requestCount = prompts.length;
    expect((await call('tarot_interpret', tarot)).result).toEqual(first.result);
    expect(prompts).toHaveLength(requestCount);
    const follow = await call('tarot_followUp', { readingId: 1, question: '第一步是什么？' });
    const listed = await call('tarot_listHistory', {});
    expect(listed.result.readings).toEqual([{ ...first.result.reading, followups: [follow.result] }]);
    await call('tarot_deleteReading', { id: 1 });
    expect((await call('tarot_listHistory', {})).result.readings).toEqual([]);
    expect((await client.execute('SELECT id FROM tarot_followups')).rows).toHaveLength(0);
    expect((await call('liuyao_listReadings', {})).result.readings).toEqual([liuyao.result.reading]);
    expect((await call('qizheng_listProfiles', {})).result.profiles).toEqual([qizheng.result.profile]);
  } finally { client.close(); }
});

test('requests with the wrong domain shape or invalid lines fail before writes', async () => {
  const { call, client } = await createLocalRuntime();
  try {
    await expect(call('liuyao_createReading', { question: '测试', category: '其他', lines: [6, 7, 8, 9, 10, 7] })).rejects.toThrow('lines');
    await expect(call('qizheng_createProfile', { question: '测试', category: '其他', lines: [7, 7, 7, 7, 7, 7] })).rejects.toThrow();
    expect((await call('liuyao_listReadings', {})).result.readings).toEqual([]);
    expect((await call('qizheng_listProfiles', {})).result.profiles).toEqual([]);
  } finally { client.close(); }
});

/** 一个按 schema 形态应答的推理桩：覆盖三域的背景识别、解读与追问契约。 */
function smartInference(): Ctx['inference'] {
  return {
    async complete(prompt, { schema }) {
      const tarotPerCard = [...prompt.matchAll(/牌位「([^」]+)」：([^（]+)（/g)].map((match) => ({
        position: match[1]!.trim(), cardName: match[2]!.trim(), text: `围绕${match[2]!.trim()}的牌面分析。`,
      }));
      const candidates: unknown[] = [
        { needsBackground: false, subjects: [], focus: "" },
        { hasSpecific: false, entities: [], queries: ["测试背景"] },
        { entities: [], queries: ["测试背景"] },
        {
          conclusion: "由牌面推出：稳步推进。", perCard: tarotPerCard.length
            ? tarotPerCard
            : [{ position: "指引", cardName: "星星", text: "保持耐心。" }],
          advice: "先做一件小事。", tags: ["希望"],
          background: { needed: false, subjects: [], overview: "", timeline: [], gaps: [] },
        },
        {
          conclusion: "卦象整体可成。", trend: "先难后易。", yongshen: "取官鬼为用。", wangshuai: "用神得月建。",
          dongbian: "动爻回头生。", shiying: "世应相生。", lines: [], yingqi: "应期在辰日。",
          advice: "按部就班。", background: "未查到具体公开背景。",
        },
        {
          conclusion: "命盘以命宫为主。", mingShen: "命主得地。", palaces: [], stars: [], xianYun: "当前大限平稳。",
          advice: "稳中求进。", background: "未查到具体公开背景。",
        },
        { answer: "继续按原判断推进。" },
        "继续按原判断推进。",
      ];
      for (const candidate of candidates) {
        const parsed = schema.safeParse(candidate);
        if (parsed.success) return parsed.data;
      }
      throw new Error("Unexpected inference contract");
    },
  };
}

test('digital tarot draw sends pickedIndex and verifies seed, cards and positions end to end', async () => {
  const { call, client } = await createLocalRuntime('file::memory:', {
    inference: smartInference(),
    tool: { web_search: async () => ({ content: { results: [] } }) },
  });
  try {
    const seed = "DIGITAL-SEED-2026";
    const deck = gsrShuffle(seed);
    const positions = SPREADS.threeGuide.positions;
    const picks = [0, 17, 42, 77];
    const cards = cardsAt(deck, picks, positions);
    expect(cards.map((card) => card.pickedIndex)).toEqual(picks);
    const args = {
      question: "数字抽牌链路是否完整？", direction: "综合", spread: "threeGuide",
      spreadName: SPREADS.threeGuide.name, style: "全盘合成", shuffleSeed: seed,
      source: "抽牌", cards, clientRequestId: "digital-flow-1",
    };
    const first = await call("tarot_interpret", args);
    expect(first.result.reading.cards.map((card) => card.pickedIndex)).toEqual(picks);
    expect(first.result.reading.interpretation.perCard).toHaveLength(4);
    // 重试同一 clientRequestId 不新增记录
    const retry = await call("tarot_interpret", args);
    expect(retry.result.reading.id).toBe(first.result.reading.id);
    const history = await call("tarot_listHistory", { query: "数字抽牌" });
    expect(history.result.total).toBe(1);
    const follow = await call("tarot_followUp", { readingId: first.result.reading.id, question: "下一步呢？" });
    expect(follow.result.answer.length).toBeGreaterThan(0);

    // 篡改种子/牌面/索引、重复选牌都必须被服务端或共享算法拒绝
    await expect(call("tarot_interpret", { ...args, shuffleSeed: "TAMPERED", clientRequestId: "bad-1" }))
      .rejects.toThrow("牌面与洗牌种子不一致");
    const tamperedCards = cards.map((card, index) => index === 0 ? { ...card, reversed: !card.reversed } : card);
    await expect(call("tarot_interpret", { ...args, cards: tamperedCards, clientRequestId: "bad-2" }))
      .rejects.toThrow("牌面与洗牌种子不一致");
    const missingIndex = cards.map(({ pickedIndex: _drop, ...card }) => card);
    await expect(call("tarot_interpret", { ...args, cards: missingIndex, clientRequestId: "bad-3" }))
      .rejects.toThrow("请使用完整的洗牌种子和选牌位置");
    expect(() => cardsAt(deck, [0, 0, 1, 2], positions)).toThrow("选牌位置有误");
  } finally { client.close(); }
});

test('OpenAI-compatible provider uses the client config only for that request and parses fenced JSON', async () => {
  const { call, client } = await createLocalRuntime('file::memory:', {
    inference: smartInference(),
    tool: { web_search: async () => ({ content: { results: [] } }) },
  });
  const transport = spyOn(globalThis, "fetch").mockImplementation((async (input: URL | RequestInfo, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("provider.example.com")) {
      expect(init?.headers).toMatchObject({ Authorization: "Bearer sk-test-provider-key" });
      const body = JSON.parse(String(init?.body));
      const prompt = String(body.messages?.at(-1)?.content ?? "");
      let reply: unknown = { needsBackground: false, subjects: [], focus: "" };
      if (prompt.includes("perCard")) {
        const cards = [...prompt.matchAll(/牌位「([^」]+)」：([^（]+)（/g)].map((match) => ({
          position: match[1]!.trim(), cardName: match[2]!.trim(), text: "来自自定义模型的牌面分析。",
        }));
        reply = {
          conclusion: "由自定义模型给出的牌面结论。", perCard: cards, advice: "一步一步来。", tags: ["测试"],
          background: { needed: false, subjects: [], overview: "", timeline: [], gaps: [] },
        };
      }
      return Response.json({ choices: [{ message: { content: "```json\n" + JSON.stringify(reply) + "\n```" } }] });
    }
    throw new Error("unexpected fetch " + url);
  }) as typeof fetch);
  try {
    const seed = "PROVIDER-SEED";
    const deck = gsrShuffle(seed);
    const positions = SPREADS.single.positions;
    const cards = cardsAt(deck, [5], positions);
    const result = await call("tarot_interpret", {
      question: "自定义模型能否工作？", direction: "综合", spread: "single",
      spreadName: SPREADS.single.name, style: "快速答案", shuffleSeed: seed, source: "抽牌",
      cards, clientRequestId: "provider-1",
      provider: { mode: "openai", baseUrl: "https://provider.example.com/v1", apiKey: "sk-test-provider-key", model: "demo-model" },
    });
    expect(result.result.reading.question).toBe("自定义模型能否工作？");
    expect(transport).toHaveBeenCalled();
    const body = JSON.parse(String(transport.mock.calls[0]?.[1]?.body));
    expect(body.model).toBe("demo-model");
    expect(body.response_format).toEqual({ type: "json_object" });
  } finally { transport.mockRestore(); client.close(); }
});

test('backup export/import is versioned, deduplicated and preserves cross-domain records', async () => {
  const services = { inference: smartInference(), tool: { web_search: async () => ({ content: { results: [] } }) } };
  const source = await createLocalRuntime('file::memory:', services);
  const target = await createLocalRuntime('file::memory:', services);
  try {
    const cast = await source.call('liuyao_createReading', { question: '备份测试', category: '事业', lines: [7, 8, 7, 8, 7, 7] });
    const birth = await source.call('qizheng_createProfile', { name: '备份档案', gender: '女', birthDate: '2000-02-02', birthTime: '08:30', lat: 31.2, lon: 121.5, tzOffsetMin: 480 });
    const seed = 'BACKUP-SEED';
    const deck = gsrShuffle(seed);
    const positions = SPREADS.single.positions;
    const tarot = await source.call('tarot_interpret', {
      question: '备份塔罗', direction: '综合', spread: 'single', spreadName: SPREADS.single.name,
      style: '全盘合成', shuffleSeed: seed, source: '抽牌', cards: cardsAt(deck, [3], positions),
      clientRequestId: 'backup-1',
    });
    expect(tarot.result.reading.id).toBe(1);
    const domains: Record<string, unknown> = {};
    for (const domain of ['tarot', 'liuyao', 'qizheng'] as const) {
      const page = await source.call('app_exportBackup', { domain, offset: 0, limit: 100 });
      domains[domain] = domain === 'tarot'
        ? { readings: page.result.records, customSpreads: page.result.aux?.customSpreads ?? [], dailyDraws: page.result.aux?.dailyDraws ?? [] }
        : domain === 'liuyao' ? { readings: page.result.records } : { profiles: page.result.records };
    }
    const backup = { format: 'divination-spaces-backup', version: 1, exportedAt: new Date().toISOString(), domains };
    const validation = await target.call('app_validateBackup', { backup });
    expect(validation.result.ok, JSON.stringify(validation.result.errors)).toBe(true);
    const imported = await target.call('app_importBackup', { backup });
    expect(imported.result.ok).toBe(true);
    expect(imported.result.imported['tarot.readings']).toBe(1);
    expect(imported.result.imported['liuyao.readings']).toBe(1);
    expect(imported.result.imported['qizheng.profiles']).toBe(1);
    expect((await target.call('liuyao_listReadings', {})).result.readings[0]?.question).toBe('备份测试');
    expect((await target.call('qizheng_listProfiles', {})).result.profiles[0]?.name).toBe('备份档案');
    expect((await target.call('tarot_listHistory', {})).result.readings[0]?.question).toBe('备份塔罗');
    const again = await target.call('app_importBackup', { backup });
    expect(again.result.imported['tarot.readings'] ?? 0).toBe(0);
    expect(again.result.skipped['tarot.readings']).toBe(1);
    expect(cast.result.reading.id).toBe(1);
    expect(birth.result.profile.id).toBe(1);
  } finally { source.client.close(); target.client.close(); }
});

test('re-interpreting liuyao or switching qizheng frame archives versions without overwriting silently', async () => {
  const { call, client } = await createLocalRuntime('file::memory:', {
    inference: smartInference(),
    tool: { web_search: async () => ({ content: { results: [] } }) },
  });
  try {
    const cast = await call('liuyao_createReading', { question: '版本测试', category: '事业', lines: [7, 8, 7, 8, 7, 7] });
    const first = await call('liuyao_interpret', { id: cast.result.reading.id, length: 'brief', mode: 'najia' });
    expect(first.result.reading.revision).toBe(1);
    const second = await call('liuyao_interpret', { id: cast.result.reading.id, length: 'brief', mode: 'wenzi' });
    expect(second.result.reading.revision).toBe(2);
    expect(second.result.reading.versions).toHaveLength(1);
    expect(second.result.reading.versions?.[0]?.kind).toBe('interpret');
    const archivedRevision = second.result.reading.versions?.[0]?.revision ?? 0;
    const restored = await call('liuyao_restoreVersion', { id: cast.result.reading.id, revision: archivedRevision });
    expect(restored.result.reading.revision).toBe(3);

    const birth = await call('qizheng_createProfile', { name: '版本星盘', gender: '男', birthDate: '1999-09-09', birthTime: '12:00', lat: 39.9, lon: 116.4 });
    await call('qizheng_interpret', { id: birth.result.profile.id, question: '事业如何？', length: 'brief' });
    const switched = await call('qizheng_updateFrame', { id: birth.result.profile.id, frame: '恒星' });
    expect(switched.result.profile.revision).toBe(2);
    expect(switched.result.profile.versions).toHaveLength(1);
    expect(switched.result.profile.versions?.[0]?.kind).toBe('frame');
    expect(switched.result.profile.interpretation).toBeNull();
    const archivedProfileRevision = switched.result.profile.versions?.[0]?.revision ?? 0;
    const restoredProfile = await call('qizheng_restoreVersion', { id: birth.result.profile.id, revision: archivedProfileRevision });
    expect(restoredProfile.result.profile.frame).toBe('回归');
    expect(restoredProfile.result.profile.interpretation).not.toBeNull();
  } finally { client.close(); }
});

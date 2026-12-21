# 六爻预测

浅紫粉梦幻风的六爻纳甲占卦应用：写下问题、选类别，五种方式起卦（亲手摇三钱、一键摇、时间起卦、手动录入已有卦、拈签），确定性排盘引擎装卦（八宫世应、纳甲、六亲、六神、旬空、伏神、月卦身、神煞、进退神、回头生克、三合、入墓、日冲四态），AI 以卦象为主（约七成）解读、联网背景只作次要参照（约三成），卦例存档可搜索与复盘，可生成 1080px 问题答案长图（落款「青棠 · 仅供娱乐」）。

六爻为传统文化中的占卜方法，本项目内容仅供文化参考与娱乐，不构成医疗、法律、投资等专业建议。

## 结构

```
client/src/App.tsx        单页应用（起卦/卦例/卦象/我的四页签、卦盘、长图 Canvas 绘制）
client/src/classics.ts    《周易》卦辞爻辞数据（见下方来源许可）
client/src/theme.css      浅紫粉主题与动画
server/src/liuyao.ts      确定性纳甲排盘引擎（零依赖，AI 只解读不改盘）
server/src/liuyao.test.ts 引擎最小测试集
server/src/actions.ts     服务端动作（存档、AI 解读/追问、今日干支、复盘）
server/src/schema.ts      readings 表（Drizzle）
drizzle/                  数据库迁移
space.json                Muse 空间元数据
```

## 排盘口径

- 爻值：6 老阴动、7 少阳、8 少阴、9 老阳动，初爻→上爻。
- 干支四柱按北京时间：年以立春、月建以十二节的**实际交节时刻**分界，交节时刻由太阳视黄经天文公式求解（Meeus 低精度太阳位置，误差约 0.01°，折合时刻约一刻钟内），不是固定日期近似。
- **23 时晚子时换日**：23:00 起日柱进次日，时支仍为子，时干随次日日干起。
- 手动录入已有卦可选**原起卦时间**，干支按当时装卦；不选则按现在。
- 用神/原忌仇/应期候选由引擎确定性计算（静旺逢冲、静衰逢值、动而逢合、出空填实、破而逢合、入墓逢冲等），解读须引用。

## 运行与测试

本应用是 Muse TypeScript 空间，依赖 `@hatch/space-sdk`（`package.json` 里是 Muse 本地路径 `file:/opt/hatch/...`），在 Muse 之外克隆后**不能直接 `bun install` 跑起全栈**；需要 Muse 运行时，或把 SDK 的动作/数据库/推理接口替换为自己的后端。

排盘引擎本身零依赖，可独立测试与复用：

```bash
bun test server/src/liuyao.test.ts   # 或 bun run test
```

测试覆盖：乾坤纳甲六亲、泽火革世应与变卦、伏神、六十四卦名唯一、给 AI 的卦盘文本世应/marks 标记、立春/大雪交节前后月建、晚子时换日、旬空、用神与应期候选。

在 Muse 内构建与类型检查：

```bash
bun run typecheck
```

## 数据与隐私

卦例存在本地 `app.db`（含个人问题与解读），已在 `.gitignore` 中排除，**不要提交**；`audits/` 截图、构建产物（`.space-build*`、`client/dist*`）同样不入库。仓库只应包含源码、迁移与文档。

## 参考来源与许可

排盘逻辑按传统纳甲筮法自实现，功能与版式参考下列开源项目思路（规则标签、经文卡、复盘、长图等），未整站照搬：

| 来源 | 用途 | 许可/说明 |
| --- | --- | --- |
| [yaomancy/liuyao-engine](https://github.com/yaomancy/liuyao-engine) | 确定性排盘引擎思路 | Apache-2.0 |
| [woniu336/liuyao](https://github.com/woniu336/liuyao) | 神煞、月卦身、派生状态、经文卡、字数档 | 见其仓库 |
| [1eakkkk/liuyao-tool](https://github.com/1eakkkk/liuyao-tool) | 规则标签、盘解读联动、复制排盘、长图、复盘 | MIT |
| [Seanding1998/liuyao-frv](https://github.com/Seanding1998/liuyao-frv) | 纳甲断卦方法论 | 见其仓库 |
| [manpoai/ask-yi-i-ching](https://github.com/manpoai/ask-yi-i-ching) | `client/src/classics.ts` 卦辞爻辞数据整理 | CC BY 4.0，经文为《周易》原文（公有领域） |
| [Derek-Zhang888/liuyao-workbench](https://github.com/derek-zhang888/liuyao-workbench/blob/HEAD/README.md) | 应期/复盘闭环思路 | 见其仓库 |
| [命之经纬 · 断法与用神](https://mingge.org/compendium/liuyao/duanfa) | 原忌仇、应期取法 | 网页参考 |
| [《增删卜易》卷之二原文](https://luckclub.cn/liuyao/002/005/) | 卦象页卦例研读出处（要点转述） | 古籍原文 |

断法遵《增删卜易》，装卦遵《卜筮正宗》，兼参《黄金策》；AI 解读时联网查古籍规则交叉核对并附来源链接，盘面信息以引擎为准、AI 不得改盘。

本仓库以根目录 [LICENSE](../LICENSE)（MITNC-1.0）发布；上表各来源的署名要求仍须遵守（尤其 CC BY 4.0 的经文数据署名）。

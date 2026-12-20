# 星语塔罗 · 塔罗抽牌

Muse 网页空间（TypeScript）：直接提问、亲手抽卡，AI 以牌面为主解读——先给结论（每句标注支持它的牌），再逐张讲含义；问到具体人物/事件时多渠道深查背景（百科、新闻、公众号、短视频、微博、粉丝整理、节目采访）作简短次要核实，区分已证实/公开说法/粉丝传闻。

解读为自我反思与娱乐参考，不替代医疗、法律、财务等专业意见。分享长图落款「青棠 · 仅供娱乐」。

## 功能

- 默认「3张+方向牌」抽法（短视频常用），另有 14 种牌阵 + 自创牌阵；解读方向可选（默认综合）、5 种解读风格。
- 真洗牌：Gilbert–Shannon–Reeds 模型约 10 次 riffle + 切牌，正逆位由种子决定；种子可填入复现同一副牌序。抽牌与解读严格分离，AI 不选牌；也支持实体牌录入。
- 首页高级选项（方向/牌阵/风格/洗牌种子）默认折叠，只露提问、洗牌与今日一牌。
- 解读分阶段进度提示；提交带幂等键（`clientRequestId`），连点/重试只生成一条记录。
- 牌义多渠道检索（中文牌义/英文原典/关键词专题）带 30 天缓存（`card_meaning_cache` 表，key=牌+正逆位+方向）；追问复用原解读已查证背景，只有引入新人物/事件才重新深查。
- 78 张牌义库（点任意牌看元素/占星/数字学/象征）、今日一牌、历史记录、追问、日记复盘统计。
- 生成问题答案长图：纯前端 Canvas 绘制 1080px 宽高清 PNG（问题、牌面、结论、逐张解释、背景核实、追问），可保存/分享/长按存相册。

## 结构

- `client/src/App.tsx` — 全部界面（浅紫粉梦幻风、底栏五页签、长图绘制）
- `client/src/theme.css` — 主题与牌背/动画样式
- `server/src/actions.ts` — 服务端动作：`getDaily` / `revealDaily` / `interpret` / `followUp` / `listHistory` / `deleteReading` / 自创牌阵增删 / `diaryStats`
- `server/src/cards.ts` — 78 张牌库、牌阵、风格与牌详情推导（客户端共用）
- `server/src/schema.ts` + `drizzle/*.sql` — 数据表与迁移（readings / followups / daily_draws / custom_spreads / card_meaning_cache）
- `DATA-PLAN.md` — 数据来源与历次编辑决策记录（已脱敏）

## 运行说明

这是 Muse 平台的 TypeScript 空间，依赖 `@hatch/space-sdk`（`package.json` 中为本地文件路径）提供的动作运行时、`ctx.db`、`ctx.inference`（AI 解读）与 `ctx.tool.web_search`（联网查证）。在 Muse 内由平台构建发布；在外部环境直接 `bun install` 会因 SDK 本地路径失败，需替换为平台提供的 SDK 包后才能独立运行。

个人数据存于本地 `app.db`（含全部解读记录），已在 `.gitignore` 中排除，**不要提交到仓库**；审计截图（`audits/`）与构建产物同样排除。

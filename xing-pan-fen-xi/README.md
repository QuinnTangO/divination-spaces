# 星盘分析（七政四余）

中国传统七政四余（果老星宗）本命星盘：输入出生年月日时、出生地区、性别，确定性排十一曜落十二宫、二十八宿，命宫 / 命度 / 身宫与三主、庙旺、恩用仇难、十干化曜、格局、洞微大限与流年；国外太阳 / 月亮 / 上升星座只作明确标注的参考小节。AI 解读以星盘为主（约七成）、联网背景为次（约三成），可生成 1080px 问题答案长图（落款「青棠 · 仅供娱乐」，长图默认隐藏出生时分脱敏）。

本项目是 Muse TypeScript Web Artifact（React 客户端 + 类型化 server actions + SQLite），浅紫粉梦幻风，底栏五等分中间凸起。

## 结构

- `client/src/App.tsx` — 首页排盘表单 / 星盘 / 行限 / 档案 / 说明五页
- `client/src/Wheel.tsx` — 星盘轮盘（十二宫、二十八宿外环、十一曜、命度线）
- `client/src/share.ts` — 1080px 问题答案长图生成（含生辰脱敏开关）
- `client/src/cities.ts` — 内置城市经纬度表
- `server/src/qizheng.ts` — 确定性排盘引擎（自实现，口径见下）
- `server/src/actions.ts` — 档案增删、排盘、流年、AI 解读与追问
- `server/src/schema.ts` + `drizzle/` — 生辰档案表与迁移
- `tests/qizheng.golden.test.ts` — 金标准生辰回归测试

## 排盘口径（流派差异明示）

- 安命：果老卯法「时加太阳，数至卯」；命度与太阳宫内同度（同络）；太阴安身；十二宫自命宫逆布。
- 回归制 / 恒星制双口径可切换（恒星制以角宿一定界减岁差约 24°），默认回归制。
- 二十八宿：传统宿度（周天 365.25 度），以角宿一（Spica）距星定界并随岁差移动。
- 四余：罗睺取月亮平升交点、计都取平降交点、月孛取平远地点、紫炁依《七政算内篇》均速模型。
- 庙旺依《星学大成》庙旺喜乐歌；恩用仇难以度主五行为我；化曜依十干化曜表。
- 行限：洞微大限歌诀定数 + 命宫年数浮动 10–20 年；小限一岁起命宫逐岁逆布。
- 生时支默认按出生地真太阳时（经度差 + 均时差），可切换钟表时；星位取出生实际瞬间。
- AI 只解读引擎算定的盘面，不得改盘；古籍规则与问题背景联网检索并附来源。

参考（只核对口径，未复制代码）：[Brhiza/mingyu](https://github.com/Brhiza/mingyu)（MIT）、[命格宇宙七政四余](https://mingge.org/natal/qizheng)、《张果星宗》《果老星宗》《星学大成》。

## 开发与测试

```bash
bun install
bun run test       # 金标准生辰回归测试（tests/）
bun run typecheck  # 客户端 + 服务端类型检查
```

### 依赖说明（脱离 Muse 环境时）

`package.json` 里有两条 Muse 本地路径依赖，公开 / 外部环境需替换为 npm 版本：

| 依赖 | Muse 环境内 | 外部环境 |
| --- | --- | --- |
| `astronomy-engine`（日月五星地心视黄经，MIT） | 本地 tgz 文件路径 | `"astronomy-engine": "2.1.19"`（npm 官方版本） |
| `@hatch/space-sdk`（actions / 客户端运行时） | 本地 tgz 文件路径 | Muse 专有 SDK，无公开 npm 版；脱离 Muse 运行时需自行替换 actions 层与客户端 RPC |

其余依赖（react、@tanstack/react-query、drizzle-orm、zod、tailwindcss 等）均为 npm 公开版本。

## 数据与隐私

- 生辰档案存于本地 `app.db`（含姓名、生辰、地区、盘面、解读），已在 `.gitignore` 中排除，**绝不提交到仓库**；审计截图（`audits/`）同样排除。
- 分享长图默认隐藏出生完整时分（只显示时辰），可在生成前手动关闭脱敏。

仅供娱乐 · 传统文化参考。

# 星象典藏 · divination-spaces

根目录是统一的 Muse TypeScript Space（平台版本 33，slug 为 divination-spaces）。原三个子目录只用于保留旧版源码，统一版不从它们导入模块。首页、塔罗、六爻、星盘和设置通过导航切换；同一会话内保留各自草稿和盘面。首页只在设备上记住上次使用的术数，可在设置中关掉。

## 本地运行

使用 Node.js 22 和 npm。在项目根目录执行：

    node tools/setup.mjs
    node tools/check.mjs
    node tools/preview.mjs

打开 http://127.0.0.1:4173/ 。预览使用独立的开发数据库，支持实际抽牌、起卦和星盘计算；不模拟 Muse 的在线解读或联网搜索。详见 [本地联调说明](tools/README.md)。

## 在 Muse 内导入

在项目根目录执行 python3 tools/package-space.py，得到 dist/divination-spaces-muse.zip。将该源码包交给 Muse，让 Space builder 按根 space.json 导入为一个新的 TypeScript Space，安装其原生 SDK，执行根 drizzle 迁移、类型检查、构建和预览。不要把本地开发桩、原三个目录或旧数据库放入新空间。此压缩包是源码，不是已发布或经过平台签名的成品。

服务端注册 31 个动作（27 个领域动作 + 模型测试与备份导入导出），保留 ctx.inference.complete 和 ctx.tool.web_search；七张表按领域分开。星盘 astronomy-engine 2.1.19 的发行包校验值与旧锁文件一致。新 Space 使用新 slug，从空库开始，不会自动读取三个旧 Space 的个人数据。

## 已交付功能

- **星象典藏视觉**：首页、塔罗、六爻、星盘、结果、记录、设置、空态和错误态统一为午夜靛紫、暖纸白、香槟金与朱砂；塔罗酒红、六爻松青、星盘蓝银。塔罗抽牌按三屏稿实现洗牌、聚拢、亲手从 78 张中选牌、依序发牌、3D 翻面与轻粒子；可跳过洗牌、跳过揭晓、尊重减少动态效果，并清理定时器。
- **数字抽牌校验**：客户端复用 `shared/tarot.ts` 的 GSR 洗牌与 `cardsAt`，数字抽牌提交原始 0–77 `pickedIndex` 与原种子；服务端保留 `verifyDraw` 重放，实体录入不带索引。集成测试覆盖固定种子、逐卡解读、历史、追问、重试幂等与篡改拒绝。
- **全局模型设置**：设置页可在 Muse 原生与 OpenAI Chat Completions 兼容服务之间切换；Base URL / Key / 模型保存在浏览器 localStorage，不写入数据库、备份或日志。服务端 `withProvider` 只替换本次请求的推理能力，保留 db、web_search 与 invalidateQueries；支持 Bearer、`/v1` 或完整 `/chat/completions`、fenced JSON、Zod 校验、超时、401/429/5xx 可读错误与公网 HTTPS/内网阻断。
- **记录备份与迁入**：`app_exportBackup` / `app_validateBackup` / `app_importBackup` 按领域分页导出 `divination-spaces-backup` v1 JSON，导入先完整校验再追加，按稳定 importKey 去重，保留塔罗父子关系与自创牌阵引用。`legacy-export/export_legacy.py` 可只读旧 Space 的 `app.db` 生成同格式文件，三种旧 Space 可合并到同一份备份。
- **历史与质量**：塔罗历史分页搜索与坏记录提示；六爻复用服务端 `analyzeChart` 消除双份规则；六爻/星盘重新解读、切换口径、追问与恢复均先归档 `versions`，以 revision 条件更新避免覆盖；星盘档案分页检索、城市搜索、真实日期/时间校验、夏令时提示与时辰不详提醒；长图与分享模块按需载入。

## 当前交付边界

[三屏设计稿](docs/design/index.html)和[抽牌交互样稿](docs/design/ritual.html)可直接在本地打开，正式应用已按确认稿实施。Muse 平台构建、真实推理/联网搜索、以及本机缺少的原生 builder 仍需平台侧验收；本地预览使用独立 SQLite，不模拟 Muse 在线推理。测试以 `node tools/check.mjs` 为准（29 passed / 0 failed）。

## 旧版参考

三个占卜空间源码（浅紫粉梦幻风）：

- `ta-luo-chou-pai/` 塔罗抽牌：默认 3 张+方向牌、真洗牌种子可复现、牌面为主约七成解读、1080px 青棠长图
- `liu-yao-yu-ce/` 六爻预测：确定性纳甲排盘、亲手摇三钱、卦象为主约七成解读、1080px 青棠长图
- `xing-pan-fen-xi/` 星盘分析：中国七政四余果老星宗为主，国外星座仅作参考小节

各子目录 README 说明结构、口径与外部运行替换步骤（`@hatch/space-sdk`、web_search/inference 为 Muse 平台能力，外部需自行实现/mock）。个人记录数据库与审计截图已排除，不进仓库。

## 开源协议

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)

本项目以 **MIT + NO CLAUDE License（MITNC-1.0）** 发布，全文见 [LICENSE](./LICENSE)。除 Anthropic 及其关联方外，其他人可自由使用、修改、分发和商用；Anthropic 及相关方（含 Claude、Claude Code 等工具）不得使用本项目，包括抓取、训练、评测与蒸馏。该协议属于 source-available，不是 OSI 认可的开源协议。

第三方参考与数据署名要求（如《周易》经文数据的 CC BY 4.0）见 [liu-yao-yu-ce/README.md](liu-yao-yu-ce/README.md) 的「参考来源与许可」一节。

---
spec: '01-00-unified-divination-space'
scene: '00-default'
created: '2026-12-20'
---

# 01-00 Unified Divination Space - 设计

## L0 摘要

单一 Muse 根宿主承载三个领域模块，统一 action 路由、provider adapter、导航和设置，同时保留领域数据命名空间。

## L1 概览

### 架构思路

将原三个 Space 作为聚合工程的领域模块。根级 space.json 指向唯一 client entry 和 server ActionsModule；客户端使用单一类型化 action client，领域动作带稳定前缀。统一 completion adapter 支持 Muse inference 与用户自配 OpenAI-compatible API，领域背景搜索继续调用 Muse web_search。

先交付三屏稿锁视觉，再把主要 screen 迁入统一切换器。三个领域的计算逻辑与历史语义保持独立。

### 主要模块

- client/shell：统一首页、导航、设置、provider 配置、备份导入导出。
- client/domains/tarot、liuyao、qizheng：领域 UI、局部交互、抽牌/排盘结果。
- server/domains：领域 action 与服务逻辑。
- server/shared/ai：provider adapter、JSON 解析和错误映射。
- server/shared/backup：领域校验、版本识别和幂等导入/导出。
- drizzle：合并后的领域命名空间 schema 与迁移。

### 关键决策

| 决策 | 倾向 | 状态 |
| --- | --- | --- |
| 聚合交付 | 单一 Muse Space | 用户已明确 |
| provider secret | 请求经 Muse server action，不存 DB/日志 | 用户已明确 |
| 视觉 | 星象典藏；先三屏稿确认 | 用户已明确 |

## L2 详情

### 模块详细设计

#### D-01 Muse manifest 与领域聚合

- 保留原三个目录作为来源模块，新增根级聚合 space.json、client、server 与 drizzle。
- 通过领域 namespace registry 将 tarot_、liuyao_、qizheng_ actions 映射到原 handler。若 SDK 不支持 ActionsModule 组合，则用薄 defineAction wrapper 调用领域服务。
- SQLite 表分别使用 tarot_readings、liuyao_readings、qizheng_profiles 等明确前缀；塔罗关联表也统一前缀。
- Muse entry 指向 client/dist/index.html。平台 builder 验证优先于本地 bundle 验证。

#### D-02 UI shell 和分阶段视觉

- 首页显示塔罗、六爻、七政四余三张领域入口；工作区保留固定返回/切换器；设置含 provider 和数据备份。
- 三屏稿：聚合首页、领域工作区、塔罗抽牌流程。定稿后建立午夜靛紫、暖纸白、香槟金、朱砂 tokens；三领域配置独立 accents。
- 抽牌分 shuffle、gather、deal、reveal 阶段；牌张运动使用 transform/opacity；算法抽牌状态不依赖动画完成。提供立即揭晓。prefers-reduced-motion 时跳过轨迹/粒子并保留清晰结果。
- 浏览器验收覆盖 390px 与桌面宽度。

#### D-03 Provider adapter

- localStorage 保存 provider、baseUrl、apiKey、model；设置仅在浏览器读写。领域 action 将 runtime credentials 传入 adapter。
- Muse adapter 调 ctx.inference.complete；OpenAI-compatible adapter 用服务端 fetch 请求 baseUrl 拼接 chat/completions，携带 model、messages、JSON object 格式提示和 Bearer Key。
- Base URL 校验 HTTP(S)、hostname 与长度；请求设置 AbortSignal timeout 并禁用 redirect。错误映射不回显 Key。
- 从 choices[0].message.content 提取 JSON，处理外层 fenced JSON，再由调用点 Zod schema 校验。
- 不记录请求正文、Authorization header、完整响应或用户问题；Key 不进 Drizzle。

#### D-04 数据迁移

- Backup envelope 为 format=divination-spaces-backup、version=1、exportedAt 和按领域数组；可只包含选定领域。
- 导入前完整校验 DTO、日期与嵌套 JSON；导出支持分页，导入分批。
- 稳定来源 ID 形成 importKey 唯一标识，缺失时对规范化业务载荷做 hash 去重；重复导入跳过，不覆盖旧记录。
- dry validation 返回计数及行号错误；批量写入反馈成功/失败结果。

#### D-05 高优先级优化与质量门

- 塔罗安全解析历史 JSON、未知 cardId 显式报错、校验 daily reveal 与牌阵、历史分页/搜索。
- 六爻将 analyzeChart 移到 client/server 同源模块；追问并发写用 revision 或条件更新防止丢失。
- 星盘将档案与多次解读/追问历史分开保存；验证日期、未知时刻、城市坐标和时区。
- 拆分大页面组件，牌义/经典卦例/分享图按需加载。
- 测试覆盖领域路由、纯计算、mock provider HTTP、导入导出幂等和 viewport smoke。

### 数据模型

- Tarot：tarot_readings、tarot_followups、tarot_card_meaning_cache、tarot_daily_draws、tarot_custom_spreads。
- Liuyao：liuyao_readings，附导入标识/修订字段。
- Qizheng：qizheng_profiles、qizheng_interpretations。
- provider 配置不入数据库，备份和配置分开。

### 接口契约

- Action namespace：tarot_*、liuyao_*、qizheng_*、app_exportBackup、app_importBackup、app_testProvider。
- provider completion 接受 system、prompt、schema 和 timeout，返回 schema 校验通过的数据。
- 未知备份版本拒绝导入；分页 limit 设置上限。

### 错误处理

- provider HTTP、timeout、JSON parse、schema validation 错误分别映射；UI 保留输入并可重试。
- 损坏历史项显示读取失败，不伪造默认牌/盘。
- 导入先校验，不合法行不写入；日志只含行号、字段和错误类型，不含 Key。

### 测试策略

- 单测：namespace、六爻共用规则、塔罗 seed/reveal、结构化 JSON parser。
- mock HTTP：正常/fenced JSON、401/429/500、timeout、畸形 payload、Key 不泄漏。
- 导入导出：roundtrip、拒绝坏 schema、保留时间、重复导入不重复。
- Muse builder 检查 manifest、依赖和 client/server 输出；没有 builder 时记录未执行并跑可用本地测试。
- 浏览器 viewport smoke 检查 390px/desktop 导航、滚动、无横向溢出、动画 skip/reduced-motion。

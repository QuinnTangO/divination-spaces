---
spec: 01-00-unified-divination-space
scene: 00-default
status: in-progress
priority: P1
created: '2026-12-20'
updated: '2026-12-20'
---

# 01-00 Unified Divination Space - 需求

## L0 摘要

把 Muse 上的塔罗、六爻和七政四余星盘整合为单一可切换 Space，先建立统一入口，再经设计稿确认完成视觉改版，最后增加 BYOK 与记录迁移/高优先级优化。

## L1 概览

### 目标

用户在一个 Muse Space 内可切换三种占卜能力，并继续使用其原有领域功能、数据语义及 Muse 推理/搜索；界面采用确认后的星象典藏设计；用户可全局选择 Muse provider 或自配 OpenAI-compatible endpoint。

### 用户故事

- 作为 Muse 使用者，我希望从单一入口进入塔罗、六爻或七政四余星盘，以便无需打开三个独立 Space。
- 作为模型 API 使用者，我希望配置兼容 endpoint、Key 与模型，以便所有类型的解读和追问都调用自己的模型。
- 作为有既存占卜记录的使用者，我希望按领域备份和迁入统一 Space，以便保留个人历史。

### 范围

**包含**：
- 三套领域 UI/计算/action 聚合与独立记录隔离。
- 根级 Muse Space 清单、统一导航和全局设置。
- 三屏设计稿、精致星象典藏视觉及沉浸塔罗抽牌动画。
- Muse inference / 自定义 OpenAI-compatible completion 适配；Muse web_search 保持提供搜索。
- 三领域版本化 JSON 备份/导入及去重。
- 记录历史/输入校验、分析模块复用、页面按需加载和回归测试。

**不包含**：
- 重写术数排盘规则、增加新的占卜流派或搜索 provider。
- 将用户个人数据库、审计截图提交到 Git。
- 自动连接用户未指定的第三方模型服务。

## L2 详情

### 详细需求

#### F-01 Muse 聚合 Space
- WHEN 用户打开聚合 Space THEN 首页显示三类入口并可相互切换，且每种功能原有主要交互仍可用。
- WHEN 三领域 action/schema 加入统一宿主 THEN action 名、SQL 表名与关联表名不冲突；历史按领域隔离。
- WHEN 用户构建/安装 Space THEN 根级 Muse manifest 与唯一 entry 指向聚合 client/server，而非任一旧子项目。

#### F-02 视觉设计与塔罗动效
- WHEN 视觉实施开始 THEN 先给首页、工作区、抽牌过程三屏稿供用户选择，再按确认稿实施。
- WHEN 用户抽塔罗 THEN 可见洗牌、聚拢、逐张发牌和翻面揭晓，动效可跳过并尊重减少动态效果偏好。
- WHEN 用户在约 390px 宽屏使用任一页面 THEN 页面无横向溢出，主要操作可见、可点击，导航稳定。

#### F-03 API provider
- WHEN provider 设为 Muse THEN 所有领域继续通过 Muse inference 解读/追问，web_search 行为不变。
- WHEN provider 设为 OpenAI-compatible THEN 三领域解读和追问通过服务端 adapter 调用用户设置的 Base URL、Key 和模型，统一设置全局生效。
- WHEN 用户保存设置 THEN 配置留存在浏览器本地，Key 不写数据库或日志；请求错误、超时或无效 JSON 呈现明确错误。
- WHEN completion 返回 fenced JSON THEN adapter 可提取并校验结构化对象；无效输出返回可解释错误。

#### F-04 备份与导入
- WHEN 用户导出一种或全部领域记录 THEN 下载带版本号的 JSON 备份并保留记录时间、字段和领域标记。
- WHEN 用户导入备份 THEN 按领域和 schema 校验并保留可兼容记录；重复导入不产生重复记录；错误项说明原因。

#### F-05 优先级优化
- WHEN 重读历史/JSON THEN 坏记录被容错处理且不静默回退到错误牌或错误档案。
- WHEN 六爻客户端与服务端执行分析 THEN 共用同一规则模块或由同一测试用例证明输出无漂移。
- WHEN 星盘用户创建/编辑档案 THEN 日期、出生时刻、城市坐标及时区输入经过校验；多轮解读不覆盖旧解读记录。
- WHEN 历史条目较多 THEN 列表分页/搜索，牌义、经典卦例和分享图按需载入。

### 非功能性需求

- 性能：动效在移动端不阻塞输入；大牌义/例题/长图模块懒加载；列表采用分页或等价分批加载。
- 兼容性：Muse platformVersion 33、TypeScript/Bun runtime；自定义服务遵循 OpenAI Chat Completions-compatible 格式。
- 可访问性：减少动态效果时取消非必要运动；触控目标可用；状态与错误有文字表达。

### 边界与依赖

依赖 Muse @hatch/space-sdk、ctx.db、ctx.inference、ctx.tool.web_search 与 Space builder。星盘现有 astronomy-engine 依赖记录为 Muse 环境绝对路径 tgz，需验证 builder 可解析性或提供可移植来源。个人数据库不在源码仓库；旧数据通过原 Space 导出并导入聚合 Space。

### 验收标准

- [ ] 根 manifest、client entry、server action module 与单一 typed action client 构成一个聚合 Space；Muse builder 检查通过。
- [ ] 三类主要用户流程可从统一入口访问，领域数据隔离。
- [ ] 三屏设计稿已提交并由用户选定；星象典藏 UI 和塔罗抽卡动效按稿实现。
- [ ] Muse 与自定义 OpenAI-compatible 模式分别通过解读、追问和错误路径验证；Key 不落库/日志。
- [ ] JSON 备份可按领域导入、导出并去重。
- [ ] 六爻与星盘现有测试及新增聚合、迁移、provider 测试通过；390px UI 无横溢。

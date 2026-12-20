---
title: 'divination-spaces'
created: '2026-12-20'
---

# divination-spaces

## L0 摘要

将 Muse 上的塔罗、六爻与七政四余星盘整合为一个可切换的 Space，并完善自定义模型接入、记录迁移与移动体验。

## L1 概览

### 项目目标

在保留三个术数领域独立计算逻辑、功能与历史记录语义的前提下，提供统一的 Muse Space 入口；支持 Muse 原生推理和用户自配 OpenAI-compatible API，并以精致、移动端友好的界面呈现。

### 核心用户

- 在 Muse 中调用塔罗、六爻和七政四余星盘能力的使用者。
- 希望切换自有 OpenAI-compatible 模型 API 的使用者。

### 当前阶段

- 已从 GitHub 克隆三个原始 Space，正设计并实施统一入口。
- 现有 Space 数据库位于 Muse 运行环境，仓库只包含源代码和迁移文件。

## L2 详情

### 背景

原仓库包含 `ta-luo-chou-pai`、`liu-yao-yu-ce`、`xing-pan-fen-xi` 三个分别安装的 Muse TypeScript Space。它们使用 `@hatch/space-sdk` typed actions、Muse inference/web search 和各自的 Drizzle schema。统一项目降低来回切换成本，同时保留既有领域体验和数据语义。

### 范围

**包含**：
- 聚合 Muse Space 入口与三类功能切换。
- 统一 API provider 配置（Muse 或自定义 OpenAI-compatible endpoint）。
- 按领域隔离的历史数据以及 JSON 导入导出。
- 统一视觉、塔罗抽卡动效和移动端体验。
- 高优先级数据校验、页面拆分和测试改进。

**不包含**：
- 更换或重写三种术数计算/排盘规则。
- 在本仓库放入用户个人数据库、历史记录或审计截图。
- 新增联网搜索服务商（自定义 API 仅承担解读与追问）。

### 关键约束

- Muse Space 由 `space.json`、`client/`、`server/`、Drizzle schema/migrations 和 `@hatch/space-sdk` 构成；合并需遵守平台打包契约。
- 三个子 Space 的 action 名称和 SQL 表名存在冲突，聚合前需做领域命名空间隔离。
- API Key 不写入数据库或日志；浏览器本地记住配置，并通过服务端 action 代理请求。
- 先提交三屏设计稿供操作者确认，再实施完整样式改版。
- 原有浅紫粉和导航允许重新设计，用户已选定星象典藏方向及沉浸仪式抽卡动效。

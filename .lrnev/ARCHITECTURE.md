---
title: 'divination-spaces Architecture'
created: '2026-12-20'
---

# divination-spaces 架构

## L0 摘要

以单一 Muse TypeScript Space 为宿主，承载三套独立领域 UI/actions/Drizzle 数据，并提供统一入口、provider adapter 与迁移能力。

## L1 概览

### 技术栈

- TypeScript、React 19、Bun 1.3.10、Vite/esbuild 项目构建脚本。
- Muse `@hatch/space-sdk`、typed actions、`ctx.db` 和 `ctx.inference`/`ctx.tool.web_search`。
- Drizzle ORM + SQLite、Zod 4、TanStack Query。
- 塔罗牌库、六爻排盘引擎、七政四余计算与 astronomy-engine。

### 主要模块

- `ta-luo-chou-pai/`：牌库、牌阵、抽牌、解读、追问、历史与分享图。
- `liu-yao-yu-ce/`：起卦与纳甲引擎、古籍/背景检索、解读、记录和复盘。
- `xing-pan-fen-xi/`：七政四余排盘、城市坐标、档案、行限、解读与分享图。
- 计划新增聚合 shell：负责首页、导航、统一设置和跨领域记录备份；聚合 actions 负责领域路由及模型调用适配。

### 数据流

React 页面 → 领域 typed action → 领域计算与 Drizzle 表 → Muse inference/web search 或用户配置的 OpenAI-compatible completion → Zod 结构校验 → UI。自定义 API Key 从浏览器设置本地读取并作为请求参数传至 Muse action，不落数据库。

## L2 详情

### 目录结构

仓库根目录当前含 `README.md`、`OPTIMIZATION.md` 与三个独立 Space 子目录。每个子目录有 `space.json`、`client/`、`server/src/actions.ts`、`server/src/schema.ts`、`drizzle/`、`package.json` 与 Bun lock。合并后的根入口和聚合构建形态需按 Muse `space.json`/build 契约验证后定型。

### 关键设计约束

- 聚合包中只允许一个根 `space.json`；既有 `client/dist/index.html` 作为 Muse entry 的惯例须保留或由验证过的统一构建产物替代。
- ActionsModule 键名应带 `tarot`、`liuyao`、`astrology` 领域前缀；记录表使用不同 SQLite 表名或兼容的领域数据存储。
- 导入导出使用有版本字段的 JSON，并逐领域校验和去重。
- 外部 API 采用 OpenAI Chat Completions-compatible 协议；Muse web_search 保持原状。
- 视觉样式必须遵循操作者确认的三屏设计稿，支持减少动态效果偏好。

### 外部依赖

Muse `/opt/hatch/.../space-sdk.tgz` 和用户 Muse 运行时；其余包括 React、TanStack Query、Drizzle ORM、Zod、`astronomy-engine` 和现有领域依赖。当前部分依赖路径为 Muse 专属文件路径，不应误认为可在任意环境直接解析。

---

## 维护说明

- **更新时机**：跨项目架构约束/技术栈变化时更新（与 global 级 ADR 联动）。
- 无专用更新工具：直接编辑正文；大改后重新 `summarize_save`。

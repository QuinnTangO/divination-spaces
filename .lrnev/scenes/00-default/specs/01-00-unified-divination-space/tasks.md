---
spec: '01-00-unified-divination-space'
scene: '00-default'
created: '2026-12-20'
---

# 01-00 Unified Divination Space - 任务清单

> 任务由 lrnev `task_create` 工具创建，不要手编。
> 状态机：pending → in_progress → completed / failed；blocked 可回 in_progress；failed 可回 pending 重试。

## 阶段 1

<!-- FILL: 使用 task_create 追加任务；任务会以 `### T-XXX 标题 <!-- lrnev-task: ... -->` 形式追加到这里 -->

## 验收标准（整体）

- <!-- FILL: 按本 Spec 调整整体验收清单 -->
- [ ] 所有任务完成
- [ ] 单元测试通过
- [ ] 集成测试通过

### T-001 建立单一 Muse 聚合入口和命名空间隔离 <!-- lrnev-task: status=completed, created=2026-12-20T06:15:03.514Z, updated=2026-12-20T07:10:36.605Z -->
<!-- lrnev-task-history: [{"from":"pending","to":"in_progress","at":"2026-12-20T06:20:36.673Z"},{"from":"in_progress","to":"completed","at":"2026-12-20T07:10:36.605Z"}] -->

聚合三个 Muse Space 的 manifest/client/actions/schema，并建立统一可切换入口和表/action 命名空间。

**验收**：
- 根级 space.json 指向唯一聚合 client/server
- 统一入口显示并切换塔罗、六爻、七政四余星盘
- action 与 SQL 表名不冲突且领域数据隔离

### T-002 交付三屏视觉与可交互抽牌预览 <!-- lrnev-task: status=completed, created=2026-12-20T06:24:05.295Z, updated=2026-12-20T07:10:36.671Z, validates=F-02 -->
<!-- lrnev-task-history: [{"from":"pending","to":"in_progress","at":"2026-12-20T06:24:05.673Z"},{"from":"in_progress","to":"completed","at":"2026-12-20T07:10:36.671Z"}] -->

### T-003 选稿后统一全量界面与塔罗动效 <!-- lrnev-task: status=completed, created=2026-12-20T06:24:05.400Z, updated=2026-12-20T09:15:39.018Z, validates=F-02 -->
<!-- lrnev-task-history: [{"from":"pending","to":"in_progress","at":"2026-12-20T07:10:36.737Z"},{"from":"in_progress","to":"completed","at":"2026-12-20T09:15:39.018Z","reason":"星象典藏视觉与塔罗 78 张抽牌仪式已完成，历史分页/搜索与切页回归修复，390px 与桌面预览通过"}] -->

### T-004 接入全局模型设置与服务端适配器 <!-- lrnev-task: status=completed, created=2026-12-20T06:24:05.470Z, updated=2026-12-20T09:15:39.095Z, validates=F-03 -->
<!-- lrnev-task-history: [{"from":"pending","to":"in_progress","at":"2026-12-20T07:10:36.803Z"},{"from":"in_progress","to":"completed","at":"2026-12-20T09:15:39.095Z","reason":"全局 Muse/OpenAI 兼容模型设置、服务端适配器与错误路径已接入并通过集成测试"}] -->

### T-005 增加三领域备份和旧版迁入 <!-- lrnev-task: status=completed, created=2026-12-20T06:24:05.540Z, updated=2026-12-20T09:15:39.164Z, validates=F-04 -->
<!-- lrnev-task-history: [{"from":"pending","to":"in_progress","at":"2026-12-20T07:10:36.868Z"},{"from":"in_progress","to":"completed","at":"2026-12-20T09:15:39.164Z","reason":"分页导出/校验/追加导入、去重、父子重映射与旧 Space 只读导出脚本已交付并通过跨库回导测试"}] -->

### T-006 高优先级优化、验证与交付 <!-- lrnev-task: status=completed, created=2026-12-20T06:24:05.609Z, updated=2026-12-20T09:15:39.232Z, validates=F-05 -->
<!-- lrnev-task-history: [{"from":"pending","to":"in_progress","at":"2026-12-20T07:10:36.934Z"},{"from":"in_progress","to":"completed","at":"2026-12-20T09:15:39.232Z","reason":"历史版本/revision 并发保护、六爻分析复用、星盘校验与档案编辑分页、懒加载与打包验收完成"}] -->

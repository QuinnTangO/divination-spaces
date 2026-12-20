# 本地联调（不发布 Muse Space）

使用 Node.js 22 和 npm，在仓库根目录运行：

```sh
node tools/setup.mjs
node tools/check.mjs
node tools/preview.mjs
```

依赖只安装到忽略提交的 .preview/deps 下。仓库根没有 node_modules 时，安装器为它创建相对软链接，使 TypeScript 和 Bun 都能解析同一份包。安装器不更改 Muse 的 package.json 或 bun.lock。首次安装需要访问 npm，之后预览和计算测试可离线运行。根依赖变化后重新运行安装器。

预览位于 http://127.0.0.1:4173，可用 PORT=4174 node tools/preview.mjs 改端口。只监听回环地址，代码变化后重启服务。开发数据写入单独的 .preview/preview.sqlite；本地测试使用内存数据库，不会打开已安装 Space 的个人数据库。

开发模式保留真实的领域动作、Zod 请求/响应校验、Drizzle 迁移、SQLite 和计算逻辑，仅替代平台 SDK 边界。Muse 原生推理与联网检索在此环境明确不可用，不生成虚构回答或检索来源。测试使用的服务桩不会注入预览应用。生产发布、原生能力及安全区偏移仍须通过 Muse builder 验证。

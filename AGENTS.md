# AGENTS.md

Inkpage 是一个在线 Word 文档工作区：SolidStart 2 + pnpm + TypeScript。编辑器在浏览器运行，文档保存在 IndexedDB；Nitro 负责服务托管与可选的 `.doc` 转换端点。

详细开发规则、架构和验证方法见项目 skill `.agents/skills/inkpage/SKILL.md`。修改编辑器 schema、DOCX 导入/导出、分页预览、页面设置或持久化时，先加载 `inkpage` skill。

## 常用命令

```bash
pnpm dev
pnpm typecheck
pnpm build
PORT=3104 node .output/server/index.mjs
```

## 硬约束

- 使用 pnpm；不要切换包管理器或手改 `pnpm-lock.yaml`。
- 保持 `ssr: false`。编辑器、IndexedDB 和 docx-preview 依赖客户端渲染；恢复 SSR 前必须解决 hydration。
- 文档默认本地优先，不擅自加入账号、云端同步或数据库。
- UI 只负责展示与交互；业务逻辑放在 `hooks/`、`stores/`、`services/`、`lib/`，不要把 DOCX 解析/生成塞回组件。
- `.doc` 的完整转换只是可选增强，不要求运行环境安装 LibreOffice。
- 不声称支持 Word 的所有功能；能力边界以 README 为准。
- 不提交 `.output`、`node_modules`、`.cache`、临时样例或调试路由。

## 完成标准

- 代码改动后运行 `pnpm typecheck` 和 `pnpm build`。
- UI 改动用真实浏览器走通工作区、编辑器、预览；不要只看截图。
- 按逻辑拆分 Git 提交，保持 `git status` 干净。

# AGENTS.md

Inkpage 是一个在线办公工作区：Word 文档与 PowerPoint 演示文稿。SolidStart 2 + pnpm workspace + TypeScript。编辑器在浏览器运行，文档与演示保存在 IndexedDB；Nitro 负责服务托管与可选的 `.doc` 转换端点。

仓库是 monorepo：`apps/web` 是应用壳层，`packages/core` 放文档与幻灯片逻辑，`packages/ui` 放设计令牌与基础组件，`packages/doc-render` 放纸张与 Word 分页渲染，`packages/ppt-render` 放幻灯片画布、预览与放映渲染。依赖方向为 `web → doc-render / ppt-render → ui/core`。

详细开发规则、架构和验证方法见项目 skill `.agents/skills/inkpage/SKILL.md`。修改 Word 编辑器 schema、DOCX 导入/导出、分页预览、页面设置、持久化，或幻灯片模型、版式、主题、PPTX 导入/导出、放映时，先加载 `inkpage` skill。

## 常用命令

```bash
pnpm dev
pnpm typecheck
pnpm build
PORT=3104 pnpm start
```

## 硬约束

- 使用 pnpm；不要切换包管理器或手改 `pnpm-lock.yaml`。
- 保持 `ssr: false`。编辑器、IndexedDB 和 docx-preview 依赖客户端渲染；恢复 SSR 前必须解决 hydration。
- 文档默认本地优先，不擅自加入账号、云端同步或数据库。
- 遵守包边界：Word 模型、DOCX、Tiptap 逻辑放 `packages/core`；幻灯片模型、主题、版式、演示模板与 PPTX 导入/导出放 `packages/core/src/slides`；基础组件与设计令牌放 `packages/ui`；纸张画布与 Word 分页预览放 `packages/doc-render`；幻灯片静态渲染、可编辑画布、缩略图、整体预览与放映放 `packages/ppt-render`；路由、hooks、stores 与工作区/两类编辑器壳层留在 `apps/web`。`packages/*` 不得反向依赖 `apps/web`。
- UI 只负责展示与交互；业务逻辑放 `packages/core` 或 `apps/web/src/hooks`、`stores`，不要把 DOCX / PPTX 解析或生成塞回组件。
- 幻灯片元素列表与缩略图使用 Solid `Index` 而非 `For`：每次输入都会替换元素对象，`For` 会重建正在编辑的 contenteditable 并丢失光标。
- 幻灯片尺寸以 pt 存储、渲染用 `cqw` 等比缩放；PPTX 中的线/装饰形状允许 0.05% 细尺寸，不要套用文本框的最小尺寸。
- `.pptx`/`.pptm` 是当前唯一支持的 PowerPoint 输入；旧版二进制 `.ppt` 必须明确提示另存为 `.pptx`，不要假装支持。
- `.doc` 的完整转换只是可选增强，不要求运行环境安装 LibreOffice。
- 不声称支持 Word 或 PowerPoint 的所有功能；能力边界以 README 为准。
- 不提交 `.output`、`node_modules`、`.cache`、临时样例或调试路由。

## 完成标准

- 代码改动后运行 `pnpm typecheck` 和 `pnpm build`。
- UI 改动用真实浏览器走通工作区、Word 编辑器与演示编辑器；演示至少覆盖编辑、自动保存、新增幻灯片、切换版式/主题、备注编辑、整体预览与放映。
- 演示导出后用 `unzip -t` 与 XML 解析检查 `ppt/presentation.xml`、`ppt/slides/*.xml`；再导入一次导出的文件与一份真实 `.pptx` 样本。
- 按逻辑拆分 Git 提交，保持 `git status` 干净。

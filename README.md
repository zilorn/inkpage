# Inkpage · 在线 Word 工作区

![Inkpage 工作区](docs/workspace.png)

![Inkpage 编辑器](docs/editor.png)

一个以 SolidStart 2 + pnpm + TypeScript 构建的在线 Word 文档工作区。它提供工作区首页、文档管理、A4 页面编辑、格式排版、自动保存、Word 分页预览，以及 `.docx` 导入/导出与 `.doc` 兼容导入。

## 功能

- **工作区首页**：最近文档、全文搜索、文档统计、模板库、导入 Word、重命名/复制/删除/下载。
- **侧栏文档菜单**：在侧边栏「最近文档」上右键（或点 ⋯）即可打开、重命名、创建副本、下载 `.docx` 与删除；工作区与编辑器共用同一套操作。
- **文档编辑**：标题/正文/引用样式，字体、字号、颜色、高亮、粗斜体、下划线、删除线、上下标、对齐、缩进、行距、列表、查找替换、撤销重做。
- **右键菜单**：在正文、表格、图片与链接上直接右键，完成剪切/复制/粘贴、常用格式、增删行列、合并拆分、插入表格（网格选尺寸）、图片、分页符与链接操作。
- **页面能力**：A4/Letter/A3/Legal/B5/自定义纸张、横竖向、页边距、页眉页脚、首页不同、页码、分页符、Word 目录域。
- **插入**：表格（增删行列、合并拆分、表头）、图片（可拖放/缩放）、链接、分隔线、日期。
- **Word 预览**：用真实的 OOXML 导出结果 + `docx-preview` 渲染分页，纸张、页边距、页眉页脚与导出文件一致；预览端回填 PAGE 域页码。
- **保存**：IndexedDB 自动保存（约 900ms 防抖），手动保存、离开页面时落盘；无账号、无云端上传。
- **导出**：`.docx`（原生 OOXML）、`.doc`（Word 兼容 HTML，命名 .doc）、打印/导出 PDF。
- **界面**：响应式工作区 + 编辑器、可折叠侧边栏、Ribbon、浅色/深色主题、专注模式、Toast 通知。

## 技术栈与分层

- **SolidStart 2 / Solid 1.9 兼容运行时、Vite 8、Nitro、TypeScript、pnpm**
- **Tiptap 3 / ProseMirror**：编辑内核
- **docx**：浏览器端 OOXML 生成
- **mammoth**：`.docx` → HTML
- **docx-preview**：分页预览
- **jszip**：DOCX 页面设置与页眉页脚解析
- **word-extractor**：服务端 `.doc` 文本回退
- 界面使用原生 CSS 设计系统 + `lucide-solid`

主要目录：

```
src/
  components/
    ui/          基础组件：Button、Modal、Popover、Field、Toast、Dialogs
    workspace/   工作区：AppRail、TopBar、DocumentCard、DocumentContextMenu、
                 DocumentActionDialogs、TemplateCard、WorkspaceHome
    editor/      编辑器：EditorWorkspace、Ribbon、PageCanvas、PreviewCanvas、
                 FindReplace、PageSetup、LinkDialog、TableToolbar、Stats
      ribbon/    各功能区选项卡与 Ribbon 控件
  hooks/         会话、编辑器实例、文档库、文档操作、预览、快捷键、主题
  lib/           页面模型、编辑器扩展、导入/导出、DOCX 元数据、工具函数
  services/      文件导出服务
  stores/        文档库与主题状态
  routes/        `/` 工作区、`/doc/[id]` 编辑器、`/api/doc-convert`
  styles/        设计令牌、基础、UI、工作区、编辑器、打印样式
```

## 启动

```bash
pnpm install
pnpm dev
# http://localhost:3000
```

生产构建：

```bash
pnpm typecheck
pnpm build
PORT=3000 node .output/server/index.mjs
```

> 当前为**客户端渲染的在线工作区**（`ssr: false`），API 路由由 Nitro 提供。这是为了让 IndexedDB 文档工作区、Tiptap 和 docx 预览保持一致的浏览器状态。

## `.doc` 兼容说明

- `.docx` / `.docm`：Mammoth 导入正文、图片、标题、列表和表格；JSZip 额外读取纸张、页边距、页眉页脚、页码域。
- 旧版二进制 `.doc`：
  - 若服务器检测到 **LibreOffice**，优先精转为 `.docx` 再导入（完整度最高）。设置 `LIBREOFFICE_PATH`，或安装 `soffice` / `libreoffice`。
  - 未安装时，服务端使用 `word-extractor` 回退为**文本兼容导入**，并明确提示版式会简化。
  - 前端也支持 Word 兼容 HTML、RTF 伪装的 `.doc` 文件。
- `.doc` 导出为 Word 可打开的兼容 HTML 格式（扩展名 `.doc`），不是二进制 OLE `.doc`；高保真请使用 `.docx`。

## 已实现与边界

**可以放心使用的：** 常规报告、提案、信函、会议纪要、带表格/图片/页眉页脚的文档，导入 `.docx` 后继续编辑并导出 Word。

**暂不承诺 Word 桌面版的全部能力：** 修订模式、批注、脚注尾注、分栏、复杂域（交叉引用/题注）、公式编辑器、嵌入 OLE 对象、宏/VBA、数字签名、受保护文档。DOCX 导入对复杂样式采用 Mammoth 语义转换，可能与 Word 的像素级版式有差异；预览端不执行 Word 域代码，因此 PAGE 页码做了预览专用回填。

## 关于 Hopper

没有使用 Hopper 或任何反编译手段。Word 的 `.docx` 是公开的 OOXML 标准，`docx`/`mammoth`/`docx-preview` 已覆盖所需格式能力；没有可合法反编译的 Word 二进制被带入本项目。旧版 `.doc` 通过公开的 OLE 解析库与可选 LibreOffice 转换处理。

## 数据与安全

- 文档保存在浏览器 IndexedDB，并镜像小份数据到 localStorage；不会上传到服务器。
- `.doc` 转换端点限制 30 MB、45 秒超时、临时目录隔离并清理；仅用于格式转换。
- 导入 HTML 会移除脚本、事件属性、`javascript:` URL，并限制内联样式白名单。
- 图片以 data URL 嵌入文档，导出时嵌入 DOCX；大图片会增大文档体积。

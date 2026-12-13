# Inkpage · 在线 Word 与演示文稿工作区

![Inkpage 工作区](docs/workspace.png)

![Inkpage 编辑器](docs/editor.png)

![Inkpage 演示文稿编辑器](docs/deck.png)

一个以 pnpm workspace 管理、SolidStart 2 + TypeScript 构建的在线办公工作区，同时支持 Word 文档与 PowerPoint 演示文稿。它提供统一的工作区首页、文档管理、A4 页面编辑、分页预览，以及 16:9 / 4:3 幻灯片编辑、主题与版式、放映模式，并支持 `.docx` / `.pptx` 导入与 `.docx` / `.pptx` 导出。

## 功能

- **工作区首页**：最近文档、演示文稿、全文搜索、统计、Word / 演示模板、导入文件、重命名/复制/删除/下载。
- **侧栏菜单**：在「最近文档」「最近演示」上右键（或点 ⋯）即可打开、重命名、创建副本、下载与删除；工作区、Word 编辑器和演示编辑器共用同一套操作。
- **文档编辑**：标题/正文/引用样式，字体、字号、颜色、高亮、粗斜体、下划线、删除线、上下标、对齐、缩进、行距、列表、查找替换、撤销重做。
- **右键菜单**：在正文、表格、图片与链接上直接右键，完成剪切/复制/粘贴、常用格式、增删行列、合并拆分、插入表格（网格选尺寸）、图片、分页符与链接操作。
- **页面能力**：A4/Letter/A3/Legal/B5/自定义纸张、横竖向、页边距、页眉页脚、首页不同、页码、分页符、Word 目录域。
- **插入**：表格（增删行列、合并拆分、表头）、图片（可拖放/缩放）、链接、分隔线、日期、公式（LaTeX 编辑，导出为 Word 原生公式）。
- **Word 预览**：用真实的 OOXML 导出结果 + `docx-preview` 渲染分页，纸张、页边距、页眉页脚与导出文件一致；预览端回填 PAGE 域页码。
- **保存**：IndexedDB 自动保存（约 900ms 防抖），手动保存、离开页面时落盘；无账号、无云端上传。
- **演示编辑（预览版）**：左侧幻灯片缩略图导航，画布内直接编辑文字与项目符号，插入/拖放图片，插入矩形、圆角矩形、椭圆与线条并设置填充色，拖动与缩放元素，切换版式与主题，新建/复制/删除/排序幻灯片。
- **演示能力**：16:9 与 4:3 画布、6 套主题、6 种版式、逐页幻灯片编号、主题/纯色/图片背景、可编辑的讲者备注（导入保留并导出）。
- **放映与预览**：滚动预览全部幻灯片，end-to-end 放映模式（方向键 / 空格 / Esc），要求所见即所得；按幻灯片实际页面尺寸打印或导出 PDF。
- **PowerPoint 导入导出**：`.pptx` 语义导入文字、项目符号、图片、表格、背景与备注；原生生成 `.pptx`（文字、项目符号、图片、形状、背景、页码与备注）。
- **导出**：Word `.docx`（原生 OOXML）、`.doc`（Word 兼容 HTML，命名 .doc）、PowerPoint `.pptx`、打印/导出 PDF。
- **界面**：响应式工作区 + 两类编辑器、可折叠侧边栏、Ribbon / 演示工具栏、浅色/深色主题、专注模式、Toast 通知。

## 技术栈与仓库结构

- **SolidStart 2 / Solid 1.9 兼容运行时、Vite 8、Nitro、TypeScript、pnpm**
- **Tiptap 3 / ProseMirror**：编辑内核
- **docx**：浏览器端 OOXML 生成
- **mammoth**：`.docx` → HTML
- **docx-preview**：Word 分页预览
- **KaTeX**：公式编辑时的实时排版（导出走 OMML，不写死像素）
- **pptxgenjs**：浏览器端 PowerPoint OOXML 生成
- **jszip**：DOCX 页面设置、页眉页脚与 PPTX 包解析
- **word-extractor**：服务端 `.doc` 文本回退
- 界面使用原生 CSS 设计系统 + `lucide-solid`

仓库使用 pnpm workspace 管理，按职责拆成应用、逻辑、界面与渲染四层：

```
apps/
  web/                     @inkpage/web · SolidStart 应用
    src/routes/            `/` 工作区、`/doc/[id]` Word 编辑器、`/deck/[id]` 演示编辑器、`/api/doc-convert`
    src/components/        工作区与两类编辑器壳层：Rail、Ribbon、演示工具栏、对话框、右键菜单
    src/hooks/             文档/演示会话与文档库、编辑器实例、快捷键、主题
    src/stores/            文档库、演示库、主题、侧栏状态
    src/styles/            基础、工作区、编辑器壳层、演示壳层与应用打印样式
packages/
  core/                    @inkpage/core · 文档与演示模型
    src/types.ts           Word 文档、页面与导入/导出类型
    src/page.ts            纸张、边距、单位换算
    src/docx-*.ts          DOCX 导入/导出与元数据解析
    src/editor*.ts         Tiptap 扩展与编辑命令
    src/context-menu.ts    右键菜单模型
    src/slides/            幻灯片模型、主题、版式、演示模板、PPTX 导入/导出
    src/storage.ts         IndexedDB 持久化（文档与演示，DB v2）
    src/export.ts          浏览器下载封装
  ui/                      @inkpage/ui · 设计系统
    src/Button.tsx …       Button、Modal、Popover、Field、Toast、Dialogs
    src/styles/            tokens.css 与 ui.css
  doc-render/              @inkpage/doc-render · Word 渲染
    src/PageCanvas.tsx     编辑态纸张画布
    src/PreviewCanvas.tsx  Word 分页预览
    src/styles/            纸张、预览与打印样式
  ppt-render/              @inkpage/ppt-render · 演示渲染
    src/SlideSurface.tsx   幻灯片静态渲染（预览、缩略图、放映共用）
    src/SlideCanvas.tsx    可编辑画布：选择、拖动、缩放与文字编辑
    src/DeckPreview.tsx    全部幻灯片预览与打印布局
    src/Presenter.tsx      全窗口放映模式
    src/styles/            幻灯片、预览、放映与打印样式
```

依赖方向：`apps/web` → `doc-render` / `ppt-render` → `ui` + `core`；`ui` 与 `core` 互不依赖。包内以 TypeScript 源码被 Vite 直接编译，无需先单独构建。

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
PORT=3000 pnpm start
```

> 根目录脚本会转发到 `@inkpage/web`；只操作应用时也可使用 `pnpm --filter @inkpage/web <script>`。生产构建输出位于 `apps/web/.output`。

> 当前为**客户端渲染的在线工作区**（`ssr: false`），API 路由由 Nitro 提供。这是为了让 IndexedDB 本地工作区、Tiptap、docx 预览与 PPTX 解析/生成保持一致的浏览器状态。

## `.doc` 兼容说明

- `.docx` / `.docm`：Mammoth 导入正文、图片、标题、列表和表格；JSZip 额外读取纸张、页边距、页眉页脚、页码域。
- 旧版二进制 `.doc`：
  - 若服务器检测到 **LibreOffice**，优先精转为 `.docx` 再导入（完整度最高）。设置 `LIBREOFFICE_PATH`，或安装 `soffice` / `libreoffice`。
  - 未安装时，服务端使用 `word-extractor` 回退为**文本兼容导入**，并明确提示版式会简化。
  - 前端也支持 Word 兼容 HTML、RTF 伪装的 `.doc` 文件。
- `.doc` 导出为 Word 可打开的兼容 HTML 格式（扩展名 `.doc`），不是二进制 OLE `.doc`；高保真请使用 `.docx`。

## PowerPoint 支持与边界

- **`.pptx` 导入**：用 JSZip 读取 OOXML 包，按 `presentation.xml` 的 `r:id` 顺序解析每页；保留文本框位置、字号、颜色、对齐、项目符号、图片、形状、表格（转为文本行）、纯色/渐变/图片背景与讲者备注。分组会递归并复合坐标变换；备注可在编辑器的「备注」面板中继续修改。
- **原生 `.pptx` 导出**：用 `pptxgenjs` 生成真实 OOXML，写入文字、项目符号、图片、形状、背景、幻灯片页码与备注；字体以字体名写入，打开文件时由 PowerPoint 查找或替换。
- **语义而非像素级**：复杂效果、母版占位符继承、主题字体、艺术字、图表、SmartArt、音频/视频、动画与切换不会重建；遇到图表/SmartArt 会提示已跳过，EMF/WMF 矢量图同样跳过。
- **形状与图片背景**：支持矩形、圆角矩形、椭圆与线条，填充色可改；图片背景支持 PNG / JPEG / GIF / WebP，最大 8 MB。旋转、组合、渐变/阴影填充与自由曲线不提供编辑。
- **旧版 `.ppt`**：二进制格式暂不支持，导入时会明确提示先另存为 `.pptx`。
- **预览**：演示预览直接渲染原生幻灯片模型；`.pptx` 导出后再次导入会保留文字、版式、颜色与项目符号，但页码会变成静态文本，渐变背景以主色近似。

## 已实现与边界

**可以放心使用的：** 常规报告、提案、信函、会议纪要、带表格/图片/页眉页脚的文档，导入 `.docx` 后继续编辑并导出 Word；产品发布、季度汇报、课程课件等文字/图片型演示，可新建、导入 `.pptx`、放映与导出。

**暂不承诺 Word 桌面版的全部能力：** 修订模式、批注、脚注尾注、分栏、复杂域（交叉引用/题注）、嵌入 OLE 对象、宏/VBA、数字签名、受保护文档。DOCX 导入对复杂样式采用 Mammoth 语义转换，可能与 Word 的像素级版式有差异；预览端不执行 Word 域代码，因此 PAGE 页码做了预览专用回填。

公式用 LaTeX 书写，导出为 Word 原生公式（OMML），支持分式、根式、上下标、求和、积分、括号与希腊字母；矩阵、多行对齐等结构会退化为线性排版。导入 `.docx` 时 Mammoth 不解析 OMML，文档中的 Word 公式会被跳过并在导入提示中说明。

**暂不承诺 PowerPoint 桌面版的全部能力：** 动画、切换效果、图表、SmartArt、媒体、母版与多版式继承、批注/修订、嵌入对象、宏与数字签名。PPTX 导入按文本框与原始 EMU 坐标重建，复杂占位符继承与主题映射会简化；文字按段落保存（不保留逐字符富文本），演示预览与导出的字体度量也可能与 PowerPoint 存在差异。

## 关于 Hopper

没有使用 Hopper 或任何反编译手段。Word 的 `.docx` 是公开的 OOXML 标准，`docx`/`mammoth`/`docx-preview` 已覆盖所需格式能力；没有可合法反编译的 Word 二进制被带入本项目。旧版 `.doc` 通过公开的 OLE 解析库与可选 LibreOffice 转换处理。

## 数据与安全

- Word 文档与演示文稿都保存在浏览器 IndexedDB，并镜像小份数据到 localStorage；不会上传到服务器。演示文稿中的图片以 data URL 保存。
- `.doc` 转换端点限制 30 MB、45 秒超时、临时目录隔离并清理；仅用于格式转换。
- 导入 HTML 会移除脚本、事件属性、`javascript:` URL，并限制内联样式白名单。
- 图片以 data URL 嵌入文档，导出时嵌入 DOCX；大图片会增大文档体积。

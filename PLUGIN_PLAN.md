# VS Code HTTP Client 插件需求与方案

本文档给出一个“类似 Postman 的 VS Code 插件”的功能清单、开发计划与架构设计，重点覆盖 HTTP 请求基础能力、分组管理、本地存储与扩展能力。面向实现落地与后续迭代。

## 1. 目标与范围

- 目标：在 VS Code 内提供完整 HTTP 请求调试体验，降低上下文切换成本，支持从简单请求到团队协作的进阶场景。
- 核心价值：与代码同屏、可版本化、自动化复用、可扩展。
- 形态：VS Code Extension（TypeScript），前端 Webview + 后端 Extension Host。

## 2. 功能清单（详细）

### 2.1 HTTP 请求基础能力

- 请求方法：GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS。
- URL 解析与编辑：变量占位、自动补全、最近历史。
- Query Params 编辑器：键值对表格、重复 key、禁用/启用单行。
- Headers 编辑器：常见 Header 模板，重复 key 支持，排序。
- Body：
  - raw：JSON、XML、Text、GraphQL。
  - form-data：文本 + 文件。
  - x-www-form-urlencoded。
  - binary（文件上传）。
- Auth：
  - Basic、Bearer、API Key（Header/Query）。
  - OAuth2（授权码/客户端凭证）基础能力。
- 代理与证书：
  - HTTP/HTTPS 代理配置。
  - 自定义 CA 证书、跳过 TLS 校验（显式提示风险）。
- Cookies：自动收集与请求携带，支持手工编辑。
- 超时与重试：重试次数、指数退避策略。
- 断点/失败可视化：网络错误、DNS、TLS、超时区分提示。

### 2.2 响应查看与调试

- 状态码、耗时、大小、响应头展示。
- 响应体格式化：JSON/XML/HTML/Text 高亮与折叠。
- 预览模式：HTML 渲染预览（沙箱隔离）。
- 下载响应体：保存为文件。
- 测试结果区：断言通过/失败统计。

### 2.3 分组与组织

- Collection（集合）与 Folder（文件夹）层级管理。
- 请求拖拽排序、复制、批量移动。
- 收藏/置顶/最近访问。
- 环境（Environment）：
  - 变量定义（全局/环境/请求级覆盖）。
  - 变量安全标记（敏感信息隐藏）。

### 2.4 本地存储与版本化

- 工作区存储：
  - 以 `.HttpShot/` 目录保存（JSON/YAML）。
  - 可纳入 Git 版本控制。
- 全局存储：用户级数据（最近请求、缓存）。
- 导入导出：Postman Collection（v2.1）、cURL、OpenAPI（部分）。
- 自动备份与恢复。

### 2.5 批量与自动化

- Runner：按顺序运行集合/文件夹。
- 断言：
  - 状态码、Header、JSONPath、响应时间。
  - 可扩展自定义脚本。
- 变量提取：从响应中提取并注入环境变量。
- 结果报告：摘要统计、失败明细、导出报告（HTML/JSON）。

### 2.6 扩展能力（高级）

- 预请求/后置脚本（沙箱 JS）。
- 插件内“模板”系统：
  - 常用请求模板。
  - 变量模板（如 `{{baseUrl}}`）。
- OpenAPI Sync：
  - 从 OpenAPI 生成请求集合。
  - 将集合导出为 OpenAPI（基础）。
- 录制模式：从 curl 命令导入、从日志生成请求。
- 团队协作（后续可选）：
  - 通过 Git 合并。
  - 远端同步（需后端服务，暂不在 MVP）。

## 3. 用户体验与交互设计

- 侧边栏视图：
  - Collections / Environments / History 标签页。
- 编辑区：
  - Tabs 形式打开请求。
  - 变量提示与校验。
- 响应区：
  - 与编辑区上下分栏。
  - 切换“格式化 / 原始 / 预览”。
- 命令面板：
  - 发送请求、创建集合、切换环境等快捷命令。
- 右键菜单：
  - 复制为 cURL、导出请求、创建测试等。

## 4. 技术架构设计

### 4.1 总体架构

- Extension Host（Node.js）：
  - 请求执行（HTTP/HTTPS）。
  - 本地存储与文件管理。
  - 脚本沙箱执行。
- Webview UI：
  - 请求编辑器、响应查看器。
  - 侧边栏树状结构展示。
- 通信：
  - `postMessage` 双向通信。
  - 事件驱动（请求发送、响应完成、状态更新）。

### 4.2 主要模块

- Request Engine：
  - URL/变量解析、请求构建。
  - 请求发送、重试、超时。
- Storage Manager：
  - Workspace Data（集合/请求/环境）。
  - User Data（历史/最近/缓存）。
- Environment Resolver：
  - 变量合并与优先级。
  - 敏感信息处理。
- Runner：
  - 批量运行、断言执行、报告生成。
- Script Sandbox：
  - JS 沙箱（如 vm2 或自研隔离）。
  - API 暴露（setEnv/getEnv/assert）。

### 4.3 数据模型（示例）

- Collection
  - id, name, folders[], requests[]
- Request
  - id, name, method, url, headers, body, auth, tests
- Environment
  - id, name, variables[]
- History
  - requestId, timestamp, responseSummary

## 5. 开发计划（里程碑）

### 5.1 MVP（第 1 阶段，4-6 周）

- 请求编辑器（方法、URL、Headers、Body）。
- 发送请求与响应展示。
- 本地存储（集合/请求保存）。
- 基础变量系统（全局/环境）。
- History 记录。

### 5.2 进阶（第 2 阶段，4-6 周）

- Collection/Folder 管理 UI。
- Auth（Basic/Bearer/API Key）。
- Import/Export（Postman/cURL）。
- Runner（简单批量）。
- JSON/XML 格式化与搜索。

### 5.3 高级（第 3 阶段，6-8 周）

- 断言与测试脚本。
- 变量提取。
- OAuth2。
- OpenAPI 导入。
- HTML 预览与报告导出。

## 6. 风险与对策

- 沙箱安全：脚本执行需严格隔离，限制 API 与超时。
- 性能：大响应体处理需懒加载与分段渲染。
- 兼容性：Node/VS Code API 版本差异需适配。
- UI 复杂度：Webview 与状态同步需明确事件协议。

## 7. 可选扩展方向

- 请求快照与回放。
- 多人协作（远端同步）。
- 代理插件生态（Webhook、Mock Server）。
- 结合 REST/GraphQL Schema 自动生成请求。

---

如需继续，我可以在此基础上补充：
- 详细技术选型（UI 框架、状态管理、请求库）。
- MVP 的具体任务拆解与燃尽图计划。
- 与现有 VS Code HTTP 插件的差异化策略。

## 8. UI 框架与状态管理方案（选型）

### 8.1 方案结论（推荐）

- UI 框架：React + Vite（Webview 端），配合 VS Code Webview API。
- 状态管理：Zustand（轻量全局状态）+ React Query（异步请求与缓存）。
- 组件库：自建轻量组件 + VS Code Webview UI Toolkit（必要场景）。
- 样式方案：CSS Modules 或 vanilla-extract（可维护性更好）。

### 8.2 选择理由

- React 生态成熟，适合复杂编辑器交互与可视化。
- Vite 启动快、构建快，适合频繁迭代。
- Zustand API 简洁，避免 Redux 复杂性，适合中小规模状态。
- React Query 更适合处理异步状态（历史、导入导出、Runner 结果）。
- UI Toolkit 能保持与 VS Code 风格一致，同时保留自定义扩展空间。


### 8.4 Extension Host 侧技术

- Node.js 原生 https/http + undici。
- 本地存储：workspaceState + `.HttpShot/` 文件目录。
- 脚本执行：vm2 或自研限制运行时。

## 9. MVP 任务拆分与时间线（4-6 周）

### 9.1 阶段划分

- Week 1：基础工程与通信链路
- Week 2：请求编辑器与发送
- Week 3：响应展示与历史记录
- Week 4：本地存储与环境变量
- Week 5-6：缓冲期与体验优化

### 9.2 任务拆解（可执行粒度）

#### Week 1 基础工程与通信

- 初始化 extension 项目与 Webview 前端工程。
- 打通 Extension Host 与 Webview 通信（postMessage）。
- 定义消息协议（SendRequest/Response/Save/Load）。
- 搭建 UI 基础布局：侧边栏 + 编辑区 + 响应区。

#### Week 2 请求编辑器与发送

- 请求编辑器：Method、URL、Query、Headers、Body。
- 请求发送（Request Engine MVP）。
- 响应元信息展示（状态码、耗时、大小）。
- 错误处理：超时、DNS、TLS 基础提示。

#### Week 3 响应与历史

- 响应体格式化（JSON/XML/Text）。
- 响应区切换（格式化/原始）。
- History 记录（用户级）。
- 最近请求与快速复用。

#### Week 4 本地存储与环境变量

- Collection/Request 保存到 `.HttpShot/`。
- Environment 变量系统（全局/环境）。
- 变量注入到 URL、Headers、Body。
- 导入导出基础（JSON）。

#### Week 5-6 体验优化与补齐

- 编辑器易用性优化（复制、禁用行、排序）。
- 请求测试基本断言（状态码/时间）。
- UI 细节打磨（加载态、错误态、空态）。
- 文档与示例数据集。

### 9.3 MVP 验收标准

- 可创建/保存/编辑/发送请求。
- 响应清晰展示并支持格式化。
- 支持基础变量环境与历史记录。
- 数据可落地保存到工作区并可版本化。

## 10. 推荐方案落地结构（架构 + 文件 + 功能点）

以下基于：React + Vite（Webview），Zustand + React Query，VS Code Webview UI Toolkit + 自建组件，CSS Modules。

### 10.1 架构分层

- Extension Host（Node）：
  - 负责请求发送、文件存储、变量解析、脚本执行。
  - 与 Webview 双向通信（postMessage）。
- Webview App（React）：
  - 请求编辑器、响应展示、集合树、环境变量面板。
  - 状态管理：Zustand（本地 UI/业务状态）+ React Query（异步与缓存）。
- Shared Protocol：
  - 统一消息结构（command + payload）。
  - 约定请求/响应/存储事件的类型与数据格式。


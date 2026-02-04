# HTTP Client VS Code Extension

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   npm run webview:install
   ```

2. Build the extension:
   ```bash
   npm run compile
   npm run webview:build
   ```

3. Press F5 to open a new Extension Development Host window.

## Project Structure

- `src/extension/` - Extension Host (Node.js) code
- `src/webview/` - Webview frontend (React + Vite)
- `src/shared/` - Shared types and constants


运行方式
开发模式

# Terminal 1: 启动 Webview dev server
cd webview && npm run dev

# Terminal 2: 在 VSCode 中按 F5 启动 Extension Development Host
生产构建

npm run compile       # 编译 Extension
cd webview && npm run build    # 构建 Webview
下一步开发建议
完善 UI 组件：添加更多交互功能（新建请求、保存请求等）；适配暗黑模式
实现 HTTP 请求发送：连接 SendRequest 按钮到实际请求
添加环境变量编辑器：实现变量的增删改查
完善响应展示：添加 JSON 高亮、HTML 预览等
添加导入导出：支持 Postman Collection、cURL 等
项目已经具备了完整的架构基础，可以开始逐步实现具体的 HTTP 调试功能了！
# Gemini Context: HTTP Client VS Code Extension

## Project Overview

**Name:** HTTP Client (VS Code Extension)
**Purpose:** A comprehensive, Postman-like HTTP client integrated directly into VS Code.
**Goal:** Reduce context switching by providing a powerful interface for creating, sending, and managing HTTP requests within the editor.

### Architecture

The project follows a standard VS Code extension architecture with a split between the **Extension Host** (Node.js) and a **Webview** (frontend UI).

*   **Extension Host (`src/extension/`):**
    *   Runs in the VS Code Node.js environment.
    *   Handles "backend" logic: sending HTTP requests (via `undici`), file I/O (saving collections/environments to `.http-client/`), managing Tree Views, and interacting with VS Code APIs.
    *   Communicates with the Webview via `postMessage`.
*   **Webview (`webview/`):**
    *   A React application built with Vite.
    *   Provides the rich UI for the request editor, response viewer, and management interfaces.
    *   Uses **Zustand** for local state management and **React Query** for async data/caching.
*   **Communication:**
    *   A defined protocol (in `src/extension/messaging/protocol.ts` and `src/shared/types.ts`) governs the message passing between the two contexts.

## Directory Structure

*   `package.json`: Main extension manifest and scripts.
*   `src/`: Extension Host source code (TypeScript).
    *   `extension/`: Core extension logic.
        *   `activate.ts`: Entry point. Registers commands and views.
        *   `webviewPanel.ts`: Manages the webview lifecycle.
        *   `services/`: Business logic (RequestEngine, StorageService, etc.).
        *   `views/`: Tree Data Providers for the Sidebar.
        *   `messaging/`: Message handling logic.
    *   `shared/`: Types and constants shared between Extension and Webview (note: requires careful build config or symlinks/copying to be truly shared with `webview/src`).
*   `webview/`: The React frontend application.
    *   `src/`: React source code.
        *   `api/`: Bridges calls to the VS Code API.
        *   `components/`: UI components (Editor, Response, etc.).
        *   `store/`: Zustand stores.
    *   `vite.config.ts`: Vite build configuration.
*   `out/`: Compiled extension JavaScript (generated).
*   `PLUGIN_PLAN.md`: Detailed architecture design and roadmap.

## Building and Running

### Prerequisites
*   Node.js and npm.

### Setup
1.  Install extension dependencies:
    ```bash
    npm install
    ```
2.  Install webview dependencies:
    ```bash
    npm run webview:install
    ```

### Development Build
To run the extension in debug mode:

1.  **Compile Webview:**
    ```bash
    npm run webview:build
    ```
    *Note: The webview must be built into `webview/dist` (or similar output) for the extension to load it.*

2.  **Compile Extension:**
    ```bash
    npm run compile
    # OR for watch mode
    npm run watch
    ```

3.  **Launch:**
    Press `F5` in VS Code (using the "Extension" launch configuration) to open a new Extension Development Host window.

### Scripts
*   `vscode:prepublish`: Compiles the extension.
*   `compile`: Runs `tsc`.
*   `watch`: Runs `tsc -watch`.
*   `lint`: Runs ESLint.
*   `webview:build`: Builds the React app.
*   `webview:dev`: Runs the Vite dev server (mostly for standalone UI testing, if mocked).

## Development Conventions

*   **Language:** TypeScript is strictly used for both Extension and Webview.
*   **Style:** Follows standard ESLint rules configured in `.eslintrc.json`.
*   **Data Storage:** User collections, environments, and request history are stored as JSON/YAML files in a `.http-client/` directory within the user's workspace. This allows for version control of requests.
*   **State Management:**
    *   **Global/UI State:** Zustand.
    *   **Async/Data State:** React Query.
*   **UI Components:** Likely usage of VS Code Webview UI Toolkit for native look-and-feel (or custom components styled to match).

## Key Files for Context

*   `PLUGIN_PLAN.md`: **READ THIS FIRST** for architectural decisions and feature roadmap.
*   `src/extension/activate.ts`: Starting point for understanding extension command registration.
*   `webview/src/App.tsx`: Root of the React UI.
*   `src/extension/messaging/protocol.ts`: Definitions of messages passed between Extension and Webview.

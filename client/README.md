# Hybrid Classroom Client

The frontend application for the Hybrid Classroom system. It is built with React and Vite, utilizing `simple-peer` for WebRTC communication.

## Setup

1.  **Install dependencies**:
    ```bash
    npm install
    ```

2.  **Run Development Server**:
    ```bash
    npm run dev -- --host
    ```

## key Components

-   **`App.tsx`**: Main entry point handling routing or role selection.
-   **`services/DiscoveryService.ts`**: communicating with the signaling server via WebSockets.
-   **`services/P2PManager.ts`**: Manages `simple-peer` instances, handling signals, streams, and peer lifecycle.

## Configuration

-   **Signaling Server URL**: Ensure the client points to the correct WebSocket URL of your running signaling server (default: `ws://localhost:3000` or your LAN IP).
-   **VerbatimModuleSyntax**: This project uses strict type imports. Always use `import type { ... }` when importing interfaces like `Instance` from `simple-peer`.

## Build

To build for production:

```bash
npm run build
```

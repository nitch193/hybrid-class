# Hybrid Classroom Application

A real-time hybrid classroom solution enabling peer-to-peer video streaming and screen sharing between a teacher and students on a local network (LAN). This project uses a custom signaling server for peer discovery and WebRTC for direct media transport.

## Project Structure

- **`client/`**: The frontend application built with React, TypeScript, and Vite. Handles the UI for both Teachers and Students.
- **`signaling-server/`**: A lightweight Node.js/Express server using WebSockets. Handles peer discovery and signaling (SDP/ICE exchange).

## Features

- **Teacher-Student Roles**:
  - **Teacher**: Initiates sessions, shares screen/video to students. Acts as the P2P hub in the current topology.
  - **Student**: Joins the session, views the teacher's stream.
- **P2P Communication**: High-performance, low-latency video and data transmission using WebRTC (`simple-peer`).
- **Discovery Service**: Automated peer discovery via the signaling server.
- **Local Network Optimized**: Designed to function without internet access, purely on LAN.

## Tech Stack

| Component | Technology |
|-----------|------------|
| **Frontend** | React 19, TypeScript, Vite |
| **P2P** | simple-peer (WebRTC wrapper) |
| **Backend** | Node.js, Express, ws (WebSockets) |
| **Language** | TypeScript |

## Getting Started

### Prerequisites

- **Node.js**: v18.0.0 or higher.
- **npm**: v9.0.0 or higher.

### 1. Start the Signaling Server

The signaling server must be running for clients to find each other.

```bash
cd signaling-server
npm install
npx ts-node src/index.ts
```

- The server runs on **port 3000** by default (e.g., `http://localhost:3000`).

### 2. Start the Client

You can run multiple client instances to simulate a classroom (e.g., one Teacher and multiple Students).

```bash
cd client
npm install
npm run dev -- --host
```

- Access the client in your browser, typically at `http://localhost:5173`.
- The `--host` flag exposes the client on your local IP, allowing other devices on the LAN to connect.

## Usage

1. **Teacher**: Open the app and select/login as "Teacher". Grant camera/microphone permissions.
2. **Student**: Open the app on another device/tab and join as "Student".
3. The video stream should automatically establish once both peers are connected to the signaling server.

## Troubleshooting

- **Connection Failed**: Ensure both devices are on the same network. Check firewall settings to allow traffic on port 3000 (Signaling) and random high ports (WebRTC).
- **Video not appearing**: Ensure camera permissions are granted in the browser.
- **"Instance is a type" error**: If you encounter TS errors, ensure you are using `import type { Instance }` for `simple-peer` imports.
- **Mobile Support**: Students can join and view streams on mobile (Android/iOS). However, **Screen Sharing** via the browser is **only supported on Desktop/Laptop** (Windows, macOS, Linux, ChromeOS) due to mobile OS security restrictions. Mobile browsers do not support `getDisplayMedia`.

## Running on Wi-Fi / LAN

To use this app across multiple devices (e.g., Teacher PC and Student Laptops/Tablets) on the same Wi-Fi network:

1.  **Find the Teacher's IP Address**:
    - Run the client with `npm run dev -- --host` on the Teacher's machine.
    - Vite will display the Network IP, e.g., `https://192.168.1.5:5173`.

2.  **Connect Students**:
    - Open the browser on student devices.
    - Navigate to the Teacher's IP: `https://192.168.1.5:5173`.
    - **Accept Security Warnings**: Since we use self-signed certificates, the browser will warn you. Click "Advanced" -> "Proceed".
    - **IMPORTANT**: You might also need to open `https://192.168.1.5:8080` in a new tab and accept the warning there to allow the WebSocket connection.
    - The app will automatically detect the signaling server at `wss://192.168.1.5:8080`.
    - If needed, you can manually enter a different Signaling URL in the lobby.

3.  **Firewall**:
    - Ensure your computer's firewall allows incoming connections on ports `3000` (or `8080` if changed) and `5173`.

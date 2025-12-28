import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';
import https from 'https';
import fs from 'fs';
import path from 'path';

const app = express();
app.use(cors());

// Load certificates
const certsPath = path.join(__dirname, '../../certs');
const options = {
    key: fs.readFileSync(path.join(certsPath, 'key.pem')),
    cert: fs.readFileSync(path.join(certsPath, 'cert.pem'))
};

const server = https.createServer(options, app);
const wss = new WebSocketServer({ server });

const PORT = process.env.PORT || 8080;

interface ExtendedWebSocket extends WebSocket {
    id?: string;
    roomId?: string;
    isTeacher?: boolean;
}

// Map: RoomID -> Set<WebSocket>
const rooms = new Map<string, Set<ExtendedWebSocket>>();

wss.on('connection', (ws: ExtendedWebSocket) => {
    console.log('New connection');

    ws.on('message', (message: string) => {
        try {
            const data = JSON.parse(message);
            const { type, payload } = data;

            switch (type) {
                case 'join-room': {
                    const { roomId, userId, isTeacher } = payload;
                    ws.id = userId;
                    ws.roomId = roomId;
                    ws.isTeacher = isTeacher;

                    if (!rooms.has(roomId)) {
                        rooms.set(roomId, new Set());
                    }
                    const room = rooms.get(roomId)!;
                    room.add(ws);

                    console.log(`User ${userId} joined room ${roomId} (Teacher: ${isTeacher})`);

                    // Notify others in the room
                    room.forEach(client => {
                        if (client !== ws && client.readyState === WebSocket.OPEN) {
                            client.send(JSON.stringify({
                                type: 'user-joined',
                                payload: { userId, isTeacher }
                            }));
                        }
                    });

                    // Send list of existing users to the new user
                    const existingUsers = Array.from(room)
                        .filter(client => client !== ws)
                        .map(client => ({ userId: client.id, isTeacher: client.isTeacher }));

                    ws.send(JSON.stringify({
                        type: 'existing-users',
                        payload: { users: existingUsers }
                    }));
                    break;
                }

                case 'signal': {
                    const { targetId, signal } = payload;
                    // Find the target user in the room
                    if (ws.roomId && rooms.has(ws.roomId)) {
                        const room = rooms.get(ws.roomId)!;
                        for (const client of room) {
                            if (client.id === targetId && client.readyState === WebSocket.OPEN) {
                                client.send(JSON.stringify({
                                    type: 'signal',
                                    payload: {
                                        userId: ws.id, // Sender ID
                                        signal
                                    }
                                }));
                                break;
                            }
                        }
                    }
                    break;
                }

                case 'stream-quality-request': {
                    const { targetId, quality } = payload;
                    if (ws.roomId && rooms.has(ws.roomId)) {
                        const room = rooms.get(ws.roomId)!;
                        for (const client of room) {
                            if (client.id === targetId && client.readyState === WebSocket.OPEN) {
                                client.send(JSON.stringify({
                                    type: 'stream-quality-request',
                                    payload: {
                                        quality
                                    }
                                }));
                                break;
                            }
                        }
                    }
                    break;
                }
            }
        } catch (error) {
            console.error('Error processing message:', error);
        }
    });

    ws.on('close', () => {
        if (ws.roomId && rooms.has(ws.roomId)) {
            const room = rooms.get(ws.roomId)!;
            room.delete(ws);
            if (room.size === 0) {
                rooms.delete(ws.roomId);
            } else {
                // Notify others
                room.forEach(client => {
                    if (client.readyState === WebSocket.OPEN) {
                        client.send(JSON.stringify({
                            type: 'user-left',
                            payload: { userId: ws.id }
                        }));
                    }
                });
            }
        }
        console.log('Connection closed');
    });
});

server.listen(PORT, () => {
    console.log(`Signaling server running on port ${PORT}`);
});

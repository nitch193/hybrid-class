import { EventEmitter } from 'events';

export type User = {
    userId: string;
    isTeacher: boolean;
};

export class DiscoveryService extends EventEmitter {
    private ws: WebSocket | null = null;
    private userId: string;
    private roomId: string;
    private isTeacher: boolean;

    constructor(userId: string, roomId: string, isTeacher: boolean, signalingUrl: string = 'ws://localhost:8080') {
        super();
        this.userId = userId;
        this.roomId = roomId;
        this.isTeacher = isTeacher;
        this.connect(signalingUrl);
    }

    private connect(url: string) {
        this.ws = new WebSocket(url);

        this.ws.onopen = () => {
            console.log('Connected to Signaling Server');
            this.send({
                type: 'join-room',
                payload: {
                    userId: this.userId,
                    roomId: this.roomId,
                    isTeacher: this.isTeacher
                }
            });
            this.emit('connected');
        };

        this.ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            this.emit('message', data);

            if (data.type === 'user-joined') {
                this.emit('user-joined', data.payload);
            } else if (data.type === 'existing-users') {
                this.emit('existing-users', data.payload.users);
            } else if (data.type === 'user-left') {
                this.emit('user-left', data.payload);
            } else if (data.type === 'signal') {
                this.emit('signal', data.payload);
            } else if (data.type === 'stream-quality-request') {
                this.emit('stream-quality-request', data.payload);
            }
        };

        this.ws.onclose = () => {
            console.log('Disconnected from Signaling Server');
            this.emit('disconnected');
            // Reconnect logic could go here
        };
    }

    public send(data: any) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        }
    }

    public requestStreamQuality(targetId: string, quality: 'high' | 'low' | 'mute') {
        this.send({
            type: 'stream-quality-request',
            payload: {
                targetId,
                quality
            }
        });
    }

    public sendSignal(targetId: string, signal: any) {
        this.send({
            type: 'signal',
            payload: {
                targetId,
                signal
            }
        });
    }

    public close() {
        this.ws?.close();
    }
}

import SimplePeer, { type Instance } from 'simple-peer';
import { DiscoveryService } from './DiscoveryService';
import { EventEmitter } from 'events';

export class P2PManager extends EventEmitter {
    private adapter: DiscoveryService;
    private peers: Map<string, Instance> = new Map();
    private localStream: MediaStream | null = null;
    private isTeacher: boolean;

    constructor(isTeacher: boolean, adapter: DiscoveryService) {
        super();
        this.isTeacher = isTeacher;
        this.adapter = adapter;

        this.setupAdapterListeners();
    }

    private setupAdapterListeners() {
        this.adapter.on('user-joined', ({ userId, isTeacher }: { userId: string, isTeacher: boolean }) => {
            // If I am the teacher, I initiate connections to students.
            // If I am a student, I only connect to the teacher (or wait for teacher).
            // Actually, in a Star topology, usually the Hub (Teacher) or the new joiner initiates.
            // Let's say: Teacher initiates to everyone. Student initiates to Teacher?
            // "Teacher is the hub".

            // If I am Teacher, and a student joins, I initiate.
            if (this.isTeacher && !isTeacher) {
                this.createPeer(userId, true);
            }
            // If I am Student, and Teacher joins, I initiate? Or wait?
            // Usually easier if the established peer (initiator) is defined.
            // Let's say: The one who is "Teacher" always initiates connections to "Students".
            // If I am Student, and Teacher joins, I wait for offer?
            // But if I (Student) join, and Teacher is already there?
            // The Teacher receives 'user-joined', so Teacher initiates.

            // What if I (Teacher) join and Students are already there?
            // 'existing-users' event handles that.

            // If I am Student, and another Student joins? No connection (unless group work).
        });

        this.adapter.on('existing-users', (users: { userId: string, isTeacher: boolean }[]) => {
            users.forEach(user => {
                if (this.isTeacher && !user.isTeacher) {
                    this.createPeer(user.userId, true);
                } else if (!this.isTeacher && user.isTeacher) {
                    // I am student, found existing teacher. Wait for offer?
                    // Or should I initiate? Since Teacher initiates to new joiners, 
                    // Teacher should also initiate to existing students if Teacher just joined?
                    // Yes. So if I am Student, I just wait.
                }
            });
        });

        this.adapter.on('signal', ({ userId, signal }) => {
            if (this.peers.has(userId)) {
                this.peers.get(userId)!.signal(signal);
            } else {
                // Incoming signal from someone I don't have a peer for.
                // This means they initiated.
                this.createPeer(userId, false, signal);
            }
        });

        this.adapter.on('stream-quality-request', ({ quality }: { quality: 'high' | 'low' | 'mute' }) => {
            this.handleQualityRequest(quality);
        });
    }

    public setLocalStream(stream: MediaStream) {
        // If we already have a stream, remove it first
        if (this.localStream) {
            this.removeLocalStream();
        }

        this.localStream = stream;
        this.peers.forEach(peer => {
            try {
                peer.addStream(stream);
            } catch (e) { console.error('Error adding stream to peer:', e); }
        });
    }

    public removeLocalStream() {
        if (!this.localStream) return;

        const streamToRemove = this.localStream;
        this.peers.forEach(peer => {
            try {
                peer.removeStream(streamToRemove);
            } catch (e) { console.error('Error removing stream from peer:', e); }
        });
        this.localStream = null;
    }

    private createPeer(targetId: string, initiator: boolean, signal?: any) {
        const peer = new SimplePeer({
            initiator,
            stream: this.localStream || undefined,
            trickle: false
        });

        peer.on('signal', (data) => {
            this.adapter.sendSignal(targetId, data);
        });

        peer.on('stream', (stream) => {
            this.emit('stream', { userId: targetId, stream });
        });

        peer.on('error', (err) => {
            console.error('Peer error', err);
        });

        peer.on('close', () => {
            this.peers.delete(targetId);
            this.emit('user-disconnected', targetId);
        });

        if (signal) {
            peer.signal(signal);
        }

        this.peers.set(targetId, peer);
        return peer;
    }

    private async handleQualityRequest(quality: 'high' | 'low' | 'mute') {
        if (!this.localStream) return;

        const videoTrack = this.localStream.getVideoTracks()[0];
        if (!videoTrack) return;

        console.log(`Applying quality: ${quality}`);

        if (quality === 'mute') {
            videoTrack.enabled = false;
        } else {
            videoTrack.enabled = true;
            const constraints = quality === 'high'
                ? { width: 1280, height: 720, frameRate: 30 }
                : { width: 160, height: 120, frameRate: 30 }; // Thumbnail

            try {
                await videoTrack.applyConstraints(constraints);
            } catch (err) {
                console.error('Failed to apply constraints', err);
            }
        }
    }

    public requestQuality(targetId: string, quality: 'high' | 'low' | 'mute') {
        this.adapter.requestStreamQuality(targetId, quality);
    }
}

import { useState, useEffect, useRef } from 'react';
import './App.css';
import { DiscoveryService } from './services/DiscoveryService';
import { P2PManager } from './services/P2PManager';

const DEFAULT_SIGNALING_URL = `wss://${window.location.hostname}:8080`;
// In production, this would be the cloud URL.

type Role = 'teacher' | 'student';

function App() {
  const [joined, setJoined] = useState(false);
  const [userId, setUserId] = useState(`user-${Math.floor(Math.random() * 1000)}`);
  const [role, setRole] = useState<Role>('student');

  const [roomId, setRoomId] = useState('classroom-1');
  const [signalingUrl, setSignalingUrl] = useState(DEFAULT_SIGNALING_URL);

  const [streams, setStreams] = useState<{ [key: string]: MediaStream }>({});
  const [focusedPeerId, setFocusedPeerId] = useState<string | null>(null);

  const p2pRef = useRef<P2PManager | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const [isSharing, setIsSharing] = useState(false);

  const start = async () => {
    try {
      let stream: MediaStream | null = null;

      if (role === 'student') {
        if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
          try {
            stream = await navigator.mediaDevices.getDisplayMedia({
              video: {
                width: { ideal: 1280 }, // Fallback to constraints if possible
                height: { ideal: 720 },
                frameRate: { ideal: 30 }
              },
              audio: false
            });

            // Apply low-res constraints for students
            const track = stream.getVideoTracks()[0];
            try {
              await track.applyConstraints({ width: 160, height: 120, frameRate: 15 });
            } catch (e) { console.error('Error applying constraints:', e); }

            localStreamRef.current = stream;
          } catch (e) {
            console.error('Screen sharing canceled or failed:', e);
            alert('You must share your screen to join the class on Desktop.');
            return; // required for desktop
          }
        } else {
          // Mobile: Feature not supported
          console.log('Mobile device detected: Joining without screen share.');
          // Proceed to join without stream
        }
      }

      const discovery = new DiscoveryService(userId, roomId, role === 'teacher', signalingUrl);
      const p2p = new P2PManager(role === 'teacher', discovery);

      if (stream) {
        p2p.setLocalStream(stream);
      }

      p2p.on('stream', ({ userId, stream }: { userId: string, stream: MediaStream }) => {
        setStreams(prev => ({ ...prev, [userId]: stream }));
      });

      p2p.on('user-disconnected', (userId: string) => {
        setStreams(prev => {
          const newStreams = { ...prev };
          delete newStreams[userId];
          return newStreams;
        });
      });

      p2pRef.current = p2p;
      setJoined(true);

    } catch (err) {
      console.error('Error starting:', err);
      alert('Failed to get screen share or connect.');
    }
  };

  const toggleScreenShare = async () => {
    if (isSharing) {
      // Stop sharing
      p2pRef.current?.removeLocalStream();
      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      localStreamRef.current = null;
      setIsSharing(false);
    } else {
      // Start sharing
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        alert('Screen sharing is not supported on this device/browser.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: true, // Use default constraints first to maximize compatibility
          audio: false
        });

        // Handle stream ending via browser UI "Stop sharing" button
        stream.getVideoTracks()[0].onended = () => {
          p2pRef.current?.removeLocalStream();
          localStreamRef.current = null;
          setIsSharing(false);
        };

        localStreamRef.current = stream;

        p2pRef.current?.setLocalStream(stream);
        setIsSharing(true);
      } catch (err) {
        console.error('Error sharing screen:', err);
        alert(`Failed to share screen: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  };

  const handleFocus = (targetId: string) => {
    if (role !== 'teacher') return;

    if (focusedPeerId === targetId) {
      // Unfocus (return to grid)
      setFocusedPeerId(null);

      // Request everyone to go back to low/thumbnail?
      // Or just request this one to go back to low.
      p2pRef.current?.requestQuality(targetId, 'low');

      // Restore others?
      // If we had 50 students, we want them all 'low'.
      // When focusing one, others might be 'mute' or 'low'.
      // Let's say we set everyone to 'low' by default.
      Object.keys(streams).forEach(id => {
        p2pRef.current?.requestQuality(id, 'low');
      });

    } else {
      // Focus on targetId
      setFocusedPeerId(targetId);

      // 1. Target -> High
      p2pRef.current?.requestQuality(targetId, 'high');

      // 2. Others -> Mute/Low (1x1)
      Object.keys(streams).forEach(id => {
        if (id !== targetId) {
          // 'mute' saves most bandwidth
          p2pRef.current?.requestQuality(id, 'mute');
        }
      });
    }
  };

  return (
    <div className="App">
      {!joined ? (
        <div className="lobby">
          <h1>Hybrid Classroom P2P</h1>
          <div>
            <label>User ID:</label>
            <input value={userId} onChange={e => setUserId(e.target.value)} />
          </div>
          <div>
            <label>Signaling URL:</label>
            <input value={signalingUrl} onChange={e => setSignalingUrl(e.target.value)} />
          </div>
          <div>
            <label>Room:</label>
            <input value={roomId} onChange={e => setRoomId(e.target.value)} />
          </div>
          <div>
            <label>Role:</label>
            <select value={role} onChange={e => setRole(e.target.value as Role)}>
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
            </select>
          </div>
          <button onClick={start}>Join Class</button>
        </div>
      ) : (
        <div className={`classroom ${role}`}>
          <div className="controls-bar">
            <h2>{role === 'teacher' ? 'Teacher Dashboard' : 'Student View'}</h2>
            {role === 'teacher' && (
              <button onClick={toggleScreenShare} className="share-btn">
                {isSharing ? 'Stop Sharing' : 'Share Screen'}
              </button>
            )}
          </div>

          <div className={`remote-grid ${focusedPeerId ? 'has-focus' : ''}`}>
            {Object.entries(streams).map(([peerId, stream]) => (
              <div
                key={peerId}
                className={`video-wrapper ${focusedPeerId === peerId ? 'focused' : ''} ${focusedPeerId && focusedPeerId !== peerId ? 'hidden' : ''}`}
                onClick={() => handleFocus(peerId)}
              >
                <span className="peer-label">{peerId}</span>
                <VideoPlayer stream={stream} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const VideoPlayer = ({ stream }: { stream: MediaStream }) => {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && stream) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline />;
};

export default App;

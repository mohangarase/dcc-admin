import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Radio,
  Square,
  Users,
  RefreshCw,
  Camera,
  Clock,
  AlertCircle,
  Wifi,
} from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { resolveSocketOrigin } from '../api/client';

const FALLBACK_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

function formatDuration(seconds) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function LiveClassroomPage() {
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [iceServers, setIceServers] = useState(FALLBACK_ICE_SERVERS);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  // Form inputs for new live class
  const [title, setTitle] = useState('DCC Live Practical Class');
  const [description, setDescription] = useState('');

  // Media controls & device list
  const [videoDevices, setVideoDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [webcamEnabled, setWebcamEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [screenShareEnabled, setScreenShareEnabled] = useState(false);
  const [signalingMode, setSignalingMode] = useState('Connecting...');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Refs for WebRTC objects
  const localVideoRef = useRef(null);
  const localScreenRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const socketRef = useRef(null);
  const socketConnectedRef = useRef(false);
  const peersRef = useRef(new Map()); // peerId -> { pc, iceQueue, screenSenders }
  const activeSessionRef = useRef(null);
  const iceServersRef = useRef(FALLBACK_ICE_SERVERS);

  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  useEffect(() => {
    iceServersRef.current = iceServers;
  }, [iceServers]);

  const getStreamMeta = useCallback(() => {
    return {
      cameraStreamId: cameraStreamRef.current?.id || '',
      screenStreamId: screenStreamRef.current?.id || '',
    };
  }, []);

  const refreshVideoDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      setVideoDevices(cams);
      if (!selectedDeviceId && cams.length > 0) {
        setSelectedDeviceId(cams[0].deviceId);
      }
    } catch (_err) {
      // Permission might not be granted yet
    }
  }, [selectedDeviceId]);

  const fetchSessions = useCallback(async () => {
    try {
      const res = await adminApi.getLiveSessions();
      setSessions(res.sessions || []);
      if (Array.isArray(res.iceServers) && res.iceServers.length > 0) {
        setIceServers(res.iceServers);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load live sessions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshVideoDevices();
    fetchSessions();
  }, [refreshVideoDevices, fetchSessions]);

  // Live session elapsed clock
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'live') {
      setElapsedSeconds(0);
      return undefined;
    }
    const startMs = new Date(activeSession.startedAt || Date.now()).getTime();
    const updateClock = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [activeSession]);

  const syncMediaStateToServer = useCallback(
    async (sessionId, stateOverrides = {}) => {
      const payload = {
        webcamEnabled:
          typeof stateOverrides.webcamEnabled === 'boolean'
            ? stateOverrides.webcamEnabled
            : webcamEnabled,
        micEnabled:
          typeof stateOverrides.micEnabled === 'boolean'
            ? stateOverrides.micEnabled
            : micEnabled,
        screenShareEnabled:
          typeof stateOverrides.screenShareEnabled === 'boolean'
            ? stateOverrides.screenShareEnabled
            : screenShareEnabled,
        streamMeta: stateOverrides.streamMeta || getStreamMeta(),
      };

      if (socketRef.current && socketConnectedRef.current) {
        socketRef.current.emit('live:media-state', { sessionId, ...payload });
      }
      try {
        await adminApi.updateLiveMediaState(sessionId, payload);
      } catch (_err) {
        // Keep streaming even if transient sync fails
      }
    },
    [webcamEnabled, micEnabled, screenShareEnabled, getStreamMeta]
  );

  const emitSignalToStudent = useCallback(
    async (sessionId, toPeerId, type, payload) => {
      if (socketRef.current && socketConnectedRef.current) {
        if (type === 'offer') {
          socketRef.current.emit('live:offer', {
            sessionId,
            toPeerId,
            sdp: payload.sdp,
            streamMeta: getStreamMeta(),
          });
          return;
        }
        if (type === 'ice-candidate') {
          socketRef.current.emit('live:ice-candidate', {
            sessionId,
            toPeerId,
            candidate: payload.candidate,
          });
          return;
        }
      }
      // REST fallback (works on Vercel Serverless & when Socket.IO is unavailable)
      await adminApi.sendLiveSignal(sessionId, {
        fromPeerId: 'admin',
        toPeerId,
        type,
        payload:
          type === 'offer'
            ? { sdp: payload.sdp, streamMeta: getStreamMeta() }
            : { candidate: payload.candidate },
      });
    },
    [getStreamMeta]
  );

  const closePeerConnection = useCallback((peerId) => {
    const entry = peersRef.current.get(peerId);
    if (!entry) return;
    try {
      entry.pc.onicecandidate = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.close();
    } catch (_err) {
      // ignore
    }
    peersRef.current.delete(peerId);
  }, []);

  const closeAllPeers = useCallback(() => {
    for (const peerId of Array.from(peersRef.current.keys())) {
      closePeerConnection(peerId);
    }
  }, [closePeerConnection]);

  const sendOfferToPeer = useCallback(
    async (sessionId, peerId, peerEntry) => {
      try {
        const offer = await peerEntry.pc.createOffer();
        await peerEntry.pc.setLocalDescription(offer);
        await emitSignalToStudent(sessionId, peerId, 'offer', {
          sdp: peerEntry.pc.localDescription,
        });
      } catch (err) {
        setError(`WebRTC offer failed for student: ${err.message}`);
      }
    },
    [emitSignalToStudent]
  );

  const createPeerForViewer = useCallback(
    async (sessionId, peerId) => {
      if (!sessionId || !peerId) return;
      const existing = peersRef.current.get(peerId);
      if (existing && ['connected', 'connecting', 'new'].includes(existing.pc.connectionState)) {
        // Already exists; send fresh offer only if caller asks via renegotiation
        return;
      }
      if (existing) {
        closePeerConnection(peerId);
      }

      const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });
      const entry = { pc, iceQueue: [], screenSenders: [] };
      peersRef.current.set(peerId, entry);

      // Attach camera & mic tracks
      if (cameraStreamRef.current) {
        for (const track of cameraStreamRef.current.getTracks()) {
          pc.addTrack(track, cameraStreamRef.current);
        }
      }

      // Attach screen share tracks if currently active
      if (screenStreamRef.current) {
        for (const track of screenStreamRef.current.getTracks()) {
          const sender = pc.addTrack(track, screenStreamRef.current);
          entry.screenSenders.push(sender);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          emitSignalToStudent(sessionId, peerId, 'ice-candidate', {
            candidate: event.candidate,
          }).catch(() => {});
        }
      };

      pc.onconnectionstatechange = () => {
        if (['failed', 'closed'].includes(pc.connectionState)) {
          closePeerConnection(peerId);
        }
      };

      await sendOfferToPeer(sessionId, peerId, entry);
    },
    [closePeerConnection, emitSignalToStudent, sendOfferToPeer]
  );

  const handleViewerAnswer = useCallback(async (peerId, sdp) => {
    const entry = peersRef.current.get(peerId);
    if (!entry || !sdp) return;
    try {
      if (entry.pc.signalingState === 'have-local-offer') {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
        while (entry.iceQueue.length > 0) {
          const candidate = entry.iceQueue.shift();
          await entry.pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        }
      }
    } catch (_err) {
      // Ignore stale SDP answer
    }
  }, []);

  const handleViewerIceCandidate = useCallback(async (peerId, candidate) => {
    const entry = peersRef.current.get(peerId);
    if (!entry || !candidate) return;
    try {
      if (entry.pc.remoteDescription && entry.pc.remoteDescription.type) {
        await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
      } else {
        entry.iceQueue.push(candidate);
      }
    } catch (_err) {
      // Ignore malformed candidate
    }
  }, []);

  // Connect Socket.IO + REST fallback poller while a live session is active
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'live') {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        socketConnectedRef.current = false;
      }
      setSignalingMode('Standby');
      return undefined;
    }

    const sessionId = activeSession._id;
    const token = localStorage.getItem('dcc_admin_token');
    const socketOrigin = resolveSocketOrigin();

    const socket = io(`${socketOrigin}/live`, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 3,
      timeout: 5000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socketConnectedRef.current = true;
      setSignalingMode('Socket.IO WebRTC');
      socket.emit('live:join', { sessionId, peerId: 'admin' });
      syncMediaStateToServer(sessionId);
    });

    socket.on('connect_error', () => {
      socketConnectedRef.current = false;
      setSignalingMode('REST Polling WebRTC');
    });

    socket.on('disconnect', () => {
      socketConnectedRef.current = false;
      setSignalingMode('REST Polling WebRTC');
    });

    socket.on('live:participants', ({ participants: list }) => {
      if (Array.isArray(list)) setParticipants(list);
    });

    socket.on('live:viewer-joined', ({ peerId }) => {
      createPeerForViewer(sessionId, peerId);
    });

    socket.on('live:viewer-left', ({ peerId }) => {
      closePeerConnection(peerId);
    });

    socket.on('live:answer', ({ fromPeerId, sdp }) => {
      handleViewerAnswer(fromPeerId, sdp);
    });

    socket.on('live:ice-candidate', ({ fromPeerId, candidate }) => {
      handleViewerIceCandidate(fromPeerId, candidate);
    });

    // REST signal + participant polling keeps WebRTC working even on serverless backends
    let cancelled = false;
    const pollInterval = setInterval(async () => {
      if (cancelled || !activeSessionRef.current) return;
      try {
        const [sigRes, partRes] = await Promise.all([
          adminApi.pollLiveSignals(sessionId),
          adminApi.getLiveParticipants(sessionId),
        ]);
        if (cancelled) return;
        if (Array.isArray(partRes?.participants)) {
          setParticipants(partRes.participants);
        }
        const signals = sigRes?.signals || [];
        for (const sig of signals) {
          if (sig.type === 'viewer-joined') {
            await createPeerForViewer(sessionId, sig.fromPeerId);
          } else if (sig.type === 'viewer-left') {
            closePeerConnection(sig.fromPeerId);
          } else if (sig.type === 'answer') {
            await handleViewerAnswer(sig.fromPeerId, sig.payload?.sdp);
          } else if (sig.type === 'ice-candidate') {
            await handleViewerIceCandidate(sig.fromPeerId, sig.payload?.candidate);
          }
        }
      } catch (_err) {
        // Ignore transient poll errors
      }
    }, 1800);

    return () => {
      cancelled = true;
      clearInterval(pollInterval);
      socket.emit('live:leave');
      socket.disconnect();
      socketRef.current = null;
      socketConnectedRef.current = false;
    };
  }, [
    activeSession,
    closePeerConnection,
    createPeerForViewer,
    handleViewerAnswer,
    handleViewerIceCandidate,
    syncMediaStateToServer,
  ]);

  const stopLocalMediaStreams = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (localScreenRef.current) localScreenRef.current.srcObject = null;
    setScreenShareEnabled(false);
  }, []);

  useEffect(() => {
    return () => {
      closeAllPeers();
      stopLocalMediaStreams();
    };
  }, [closeAllPeers, stopLocalMediaStreams]);

  async function acquireCameraAndMic(deviceId = selectedDeviceId) {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera/Mic API is not supported in this browser or non-HTTPS origin.');
    }
    const videoConstraint = deviceId ? { deviceId: { exact: deviceId } } : true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      await refreshVideoDevices();
      return stream;
    } catch (_err) {
      // Fallback if camera or mic is missing
      try {
        const videoOnly = await navigator.mediaDevices.getUserMedia({ video: videoConstraint });
        await refreshVideoDevices();
        return videoOnly;
      } catch (_err2) {
        try {
          return await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (_err3) {
          return null;
        }
      }
    }
  }

  async function handleStartSession(e) {
    e.preventDefault();
    setError('');
    setStarting(true);

    try {
      const stream = await acquireCameraAndMic();
      if (stream) {
        cameraStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        const hasVideo = stream.getVideoTracks().length > 0;
        const hasAudio = stream.getAudioTracks().length > 0;
        setWebcamEnabled(hasVideo);
        setMicEnabled(hasAudio);
      } else {
        setWebcamEnabled(false);
        setMicEnabled(false);
      }

      const data = await adminApi.startLiveSession({
        title: title.trim() || 'DCC Live Practical Class',
        description: description.trim(),
        webcamEnabled: Boolean(stream?.getVideoTracks().length),
        micEnabled: Boolean(stream?.getAudioTracks().length),
        screenShareEnabled: false,
      });

      if (Array.isArray(data.iceServers)) setIceServers(data.iceServers);
      setActiveSession(data.session);
      setParticipants([]);
      await syncMediaStateToServer(data.session._id, {
        webcamEnabled: Boolean(stream?.getVideoTracks().length),
        micEnabled: Boolean(stream?.getAudioTracks().length),
        screenShareEnabled: false,
        streamMeta: { cameraStreamId: stream?.id || '', screenStreamId: '' },
      });
      await fetchSessions();
    } catch (err) {
      stopLocalMediaStreams();
      setError(err.response?.data?.message || err.message || 'Could not start live session');
    } finally {
      setStarting(false);
    }
  }

  async function handleResumeBroadcast(session) {
    setError('');
    try {
      const stream = await acquireCameraAndMic();
      if (stream) {
        cameraStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      }
      setWebcamEnabled(Boolean(stream?.getVideoTracks().length));
      setMicEnabled(Boolean(stream?.getAudioTracks().length));
      setActiveSession(session);
      await syncMediaStateToServer(session._id, {
        webcamEnabled: Boolean(stream?.getVideoTracks().length),
        micEnabled: Boolean(stream?.getAudioTracks().length),
        screenShareEnabled: false,
        streamMeta: { cameraStreamId: stream?.id || '', screenStreamId: '' },
      });
    } catch (err) {
      setError(err.message || 'Failed to resume broadcast');
    }
  }

  async function handleStopSession(sessionIdToStop) {
    const id = sessionIdToStop || activeSession?._id;
    if (!id) return;
    setError('');
    try {
      await adminApi.stopLiveSession(id);
      if (activeSession?._id === id) {
        closeAllPeers();
        stopLocalMediaStreams();
        setActiveSession(null);
        setParticipants([]);
      }
      await fetchSessions();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to stop live session');
    }
  }

  async function toggleWebcam() {
    const next = !webcamEnabled;
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = next;
      });
    }
    setWebcamEnabled(next);
    if (activeSession) {
      await syncMediaStateToServer(activeSession._id, { webcamEnabled: next });
    }
  }

  async function toggleMic() {
    const next = !micEnabled;
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = next;
      });
    }
    setMicEnabled(next);
    if (activeSession) {
      await syncMediaStateToServer(activeSession._id, { micEnabled: next });
    }
  }

  async function handleDeviceChange(newDeviceId) {
    setSelectedDeviceId(newDeviceId);
    if (!cameraStreamRef.current) return;

    try {
      const newCamStream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: newDeviceId } },
      });
      const newVideoTrack = newCamStream.getVideoTracks()[0];
      if (!newVideoTrack) return;
      newVideoTrack.enabled = webcamEnabled;

      const oldVideoTrack = cameraStreamRef.current.getVideoTracks()[0];
      if (oldVideoTrack) {
        cameraStreamRef.current.removeTrack(oldVideoTrack);
        oldVideoTrack.stop();
      }
      cameraStreamRef.current.addTrack(newVideoTrack);

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = cameraStreamRef.current;
      }

      // Seamlessly swap track in every active student RTCPeerConnection
      for (const entry of peersRef.current.values()) {
        const videoSender = entry.pc
          .getSenders()
          .find((s) => s.track && s.track.kind === 'video' && !entry.screenSenders.includes(s));
        if (videoSender) {
          await videoSender.replaceTrack(newVideoTrack);
        }
      }
    } catch (err) {
      setError(`Could not switch webcam: ${err.message}`);
    }
  }

  async function handleStopScreenShare() {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (localScreenRef.current) {
      localScreenRef.current.srcObject = null;
    }
    setScreenShareEnabled(false);

    const sessionId = activeSessionRef.current?._id;
    if (sessionId) {
      await syncMediaStateToServer(sessionId, {
        screenShareEnabled: false,
        streamMeta: { cameraStreamId: cameraStreamRef.current?.id || '', screenStreamId: '' },
      });

      for (const [peerId, entry] of peersRef.current.entries()) {
        for (const sender of entry.screenSenders) {
          try {
            entry.pc.removeTrack(sender);
          } catch (_err) {
            // ignore
          }
        }
        entry.screenSenders = [];
        await sendOfferToPeer(sessionId, peerId, entry);
      }
    }
  }

  async function handleStartScreenShare() {
    if (!activeSession) return;
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError('Screen sharing is not supported in this browser.');
      return;
    }
    setError('');
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always' },
        audio: false,
      });
      screenStreamRef.current = displayStream;
      if (localScreenRef.current) {
        localScreenRef.current.srcObject = displayStream;
      }
      setScreenShareEnabled(true);

      const [screenTrack] = displayStream.getVideoTracks();
      if (screenTrack) {
        screenTrack.onended = () => {
          handleStopScreenShare();
        };
      }

      const sessionId = activeSession._id;
      await syncMediaStateToServer(sessionId, {
        screenShareEnabled: true,
        streamMeta: {
          cameraStreamId: cameraStreamRef.current?.id || '',
          screenStreamId: displayStream.id,
        },
      });

      // Add screen track to all connected students and renegotiate
      for (const [peerId, entry] of peersRef.current.entries()) {
        for (const track of displayStream.getTracks()) {
          const sender = entry.pc.addTrack(track, displayStream);
          entry.screenSenders.push(sender);
        }
        await sendOfferToPeer(sessionId, peerId, entry);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'Screen sharing permission denied');
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Live Classroom Studio (WebRTC)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Broadcast your webcam, microphone, and PC screen directly to students in real time.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              activeSession
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${activeSession ? 'animate-pulse' : ''}`} />
            {activeSession ? `LIVE • ${formatDuration(elapsedSeconds)}` : 'Offline'}
          </span>
          {activeSession && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              <Wifi className="h-3.5 w-3.5" /> {signalingMode}
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!activeSession ? (
        <form onSubmit={handleStartSession} className="card p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600/10 text-brand-600">
              <Video className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Start a New Live Class Session
              </h2>
              <p className="text-xs text-slate-500">
                Students on the Web Portal will immediately see your live stream and join view-only.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="label">Class Title</label>
              <input
                type="text"
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. MS Excel Formulas & Practical"
                required
              />
            </div>

            <div>
              <label className="label">Webcam Device</label>
              <select
                className="input"
                value={selectedDeviceId}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
              >
                {videoDevices.length === 0 ? (
                  <option value="">Default System Camera</option>
                ) : (
                  videoDevices.map((cam, index) => (
                    <option key={cam.deviceId} value={cam.deviceId}>
                      {cam.label || `Camera ${index + 1}`}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="label">Topic / Description (Optional)</label>
            <input
              type="text"
              className="input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief notes about today's live session..."
            />
          </div>

          <div className="flex items-center gap-3">
            <button type="submit" disabled={starting} className="btn-primary">
              <Radio className="h-4 w-4" />
              {starting ? 'Starting Camera & Live Class...' : 'Start Live Session'}
            </button>
            <button type="button" onClick={refreshVideoDevices} className="btn-secondary">
              <RefreshCw className="h-4 w-4" /> Refresh Cameras
            </button>
          </div>
        </form>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Broadcast Stage & Controls */}
          <div className="lg:col-span-2 space-y-4">
            <div className="card p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {activeSession.title}
                  </h2>
                  {activeSession.description && (
                    <p className="text-xs text-slate-500">{activeSession.description}</p>
                  )}
                </div>
                <button
                  onClick={() => handleStopSession(activeSession._id)}
                  className="btn-danger"
                >
                  <Square className="h-4 w-4 fill-current" /> Stop Live Session
                </button>
              </div>

              {/* Video Previews */}
              <div
                className={`grid gap-4 ${screenShareEnabled ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}
              >
                <div className="relative overflow-hidden rounded-xl bg-slate-950 aspect-video border border-slate-800">
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className={`h-full w-full object-cover ${webcamEnabled ? '' : 'opacity-20'}`}
                  />
                  {!webcamEnabled && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400">
                      <VideoOff className="h-9 w-9 mb-2" />
                      <span className="text-xs font-medium">Webcam Turned Off</span>
                    </div>
                  )}
                  <span className="absolute left-3 top-3 rounded-md bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-white">
                    Admin Webcam Preview
                  </span>
                </div>

                {screenShareEnabled && (
                  <div className="relative overflow-hidden rounded-xl bg-slate-950 aspect-video border border-indigo-500/40">
                    <video
                      ref={localScreenRef}
                      autoPlay
                      muted
                      playsInline
                      className="h-full w-full object-contain"
                    />
                    <span className="absolute left-3 top-3 rounded-md bg-indigo-600/90 px-2.5 py-1 text-xs font-medium text-white">
                      PC Screen Share Preview
                    </span>
                  </div>
                )}
              </div>

              {/* Broadcast Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleWebcam}
                    className={webcamEnabled ? 'btn-secondary' : 'btn-danger'}
                  >
                    {webcamEnabled ? (
                      <>
                        <Video className="h-4 w-4" /> Webcam ON
                      </>
                    ) : (
                      <>
                        <VideoOff className="h-4 w-4" /> Webcam OFF
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={toggleMic}
                    className={micEnabled ? 'btn-secondary' : 'btn-danger'}
                  >
                    {micEnabled ? (
                      <>
                        <Mic className="h-4 w-4" /> Mic ON
                      </>
                    ) : (
                      <>
                        <MicOff className="h-4 w-4" /> Mic OFF
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={screenShareEnabled ? handleStopScreenShare : handleStartScreenShare}
                    className={screenShareEnabled ? 'btn-danger' : 'btn-primary'}
                  >
                    {screenShareEnabled ? (
                      <>
                        <MonitorOff className="h-4 w-4" /> Stop Screen Share
                      </>
                    ) : (
                      <>
                        <Monitor className="h-4 w-4" /> Share PC Screen
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-slate-400" />
                  <select
                    className="input py-1.5 text-xs w-48"
                    value={selectedDeviceId}
                    onChange={(e) => handleDeviceChange(e.target.value)}
                  >
                    {videoDevices.length === 0 ? (
                      <option value="">Default Camera</option>
                    ) : (
                      videoDevices.map((cam, idx) => (
                        <option key={cam.deviceId} value={cam.deviceId}>
                          {cam.label || `Camera ${idx + 1}`}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Connected Students Panel */}
          <div className="card p-4 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-brand-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Connected Students
                </h3>
              </div>
              <span className="rounded-full bg-brand-600/10 px-2.5 py-0.5 text-xs font-bold text-brand-600">
                {participants.length}
              </span>
            </div>

            <div className="mt-3 flex-1 space-y-2 max-h-[380px] overflow-y-auto">
              {participants.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Waiting for students to join the live classroom...
                </div>
              ) : (
                participants.map((student) => (
                  <div
                    key={student.peerId}
                    className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2.5 dark:border-slate-800"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {student.fullName}
                      </p>
                      <p className="text-xs text-slate-500">{student.mobile}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Watching
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manage Active & Past Live Sessions */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Live Sessions History &amp; Management
          </h3>
          <button onClick={fetchSessions} className="btn-secondary text-xs py-1.5 px-3">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500 py-4">Loading sessions...</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No live classroom sessions created yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                  <th className="py-2.5 pr-4">Title</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Started</th>
                  <th className="py-2.5 pr-4">Viewers</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sessions.map((s) => (
                  <tr key={s._id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{s.title}</p>
                      {s.description && <p className="text-xs text-slate-500">{s.description}</p>}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          s.status === 'live'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {s.status === 'live' ? 'LIVE' : 'Ended'}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {new Date(s.startedAt).toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                      {s.connectedCount || 0}
                    </td>
                    <td className="py-3 text-right space-x-2">
                      {s.status === 'live' && (
                        <>
                          {activeSession?._id !== s._id && (
                            <button
                              onClick={() => handleResumeBroadcast(s)}
                              className="btn-secondary text-xs py-1 px-2.5"
                            >
                              Broadcast
                            </button>
                          )}
                          <button
                            onClick={() => handleStopSession(s._id)}
                            className="btn-danger text-xs py-1 px-2.5"
                          >
                            Stop
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

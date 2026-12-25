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
  CheckCircle2,
  Eye,
  Trash2,
} from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { resolveSocketOrigin } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GradientLoader } from '../components/GradientLoader';

const FALLBACK_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-500/20';

const labelClass = 'mb-1.5 block text-xs font-semibold text-slate-700';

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
  const [confirmSession, setConfirmSession] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Form inputs
  const [title, setTitle] = useState('DCC Live Practical Class');
  const [description, setDescription] = useState('');

  // Media controls & preview
  const [videoDevices, setVideoDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [previewActive, setPreviewActive] = useState(false);
  const [webcamEnabled, setWebcamEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [screenShareEnabled, setScreenShareEnabled] = useState(false);
  const [signalingMode, setSignalingMode] = useState('Standby');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Refs for WebRTC
  const previewVideoRef = useRef(null);
  const localVideoRef = useRef(null);
  const localScreenRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const socketRef = useRef(null);
  const socketConnectedRef = useRef(false);
  const peersRef = useRef(new Map());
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
      // Ignore permission pending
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

  // Attach camera stream to whichever video element is mounted
  useEffect(() => {
    if (cameraStreamRef.current) {
      if (activeSession && localVideoRef.current) {
        localVideoRef.current.srcObject = cameraStreamRef.current;
      } else if (!activeSession && previewVideoRef.current && previewActive) {
        previewVideoRef.current.srcObject = cameraStreamRef.current;
      }
    }
  }, [activeSession, previewActive]);

  // Live duration clock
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
        return;
      }
      if (existing) {
        closePeerConnection(peerId);
      }

      const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });
      const entry = { pc, iceQueue: [], screenSenders: [] };
      peersRef.current.set(peerId, entry);

      if (cameraStreamRef.current) {
        for (const track of cameraStreamRef.current.getTracks()) {
          pc.addTrack(track, cameraStreamRef.current);
        }
      }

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

  // Connect Socket.IO + REST poller while live session is active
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
    if (previewVideoRef.current) previewVideoRef.current.srcObject = null;
    if (localScreenRef.current) localScreenRef.current.srcObject = null;
    setPreviewActive(false);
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

  async function handleTogglePreview() {
    setError('');
    if (previewActive) {
      stopLocalMediaStreams();
      return;
    }
    try {
      const stream = await acquireCameraAndMic();
      if (!stream) {
        setError('No webcam or microphone found. You can still start the class and share your PC screen.');
        return;
      }
      cameraStreamRef.current = stream;
      setPreviewActive(true);
      setWebcamEnabled(stream.getVideoTracks().length > 0);
      setMicEnabled(stream.getAudioTracks().length > 0);
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
      }
    } catch (err) {
      setError(err.message || 'Camera permission denied');
    }
  }

  async function handleStartSession(e) {
    e.preventDefault();
    setError('');
    setStarting(true);

    try {
      let stream = cameraStreamRef.current;
      if (!stream) {
        stream = await acquireCameraAndMic();
      }

      if (stream) {
        cameraStreamRef.current = stream;
        stream.getVideoTracks().forEach((t) => {
          t.enabled = webcamEnabled;
        });
        stream.getAudioTracks().forEach((t) => {
          t.enabled = micEnabled;
        });
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      }

      const finalCam = Boolean(stream?.getVideoTracks().length && webcamEnabled);
      const finalMic = Boolean(stream?.getAudioTracks().length && micEnabled);
      setWebcamEnabled(finalCam);
      setMicEnabled(finalMic);

      const data = await adminApi.startLiveSession({
        title: title.trim() || 'DCC Live Practical Class',
        description: description.trim(),
        webcamEnabled: finalCam,
        micEnabled: finalMic,
        screenShareEnabled: false,
      });

      if (Array.isArray(data.iceServers)) setIceServers(data.iceServers);
      setActiveSession(data.session);
      setParticipants([]);
      await syncMediaStateToServer(data.session._id, {
        webcamEnabled: finalCam,
        micEnabled: finalMic,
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
      const stream = cameraStreamRef.current || (await acquireCameraAndMic());
      if (stream) {
        cameraStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      }
      const hasCam = Boolean(stream?.getVideoTracks().length);
      const hasMic = Boolean(stream?.getAudioTracks().length);
      setWebcamEnabled(hasCam);
      setMicEnabled(hasMic);
      setActiveSession(session);
      await syncMediaStateToServer(session._id, {
        webcamEnabled: hasCam,
        micEnabled: hasMic,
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
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = cameraStreamRef.current;
      }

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
    <div className="animate-fade-up space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-brand-600">
            <Video className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Live Classroom Studio</h1>
            <p className="text-sm text-slate-500">
              Start a live WebRTC class with your Webcam, Mic &amp; PC Screen Share.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold ${
              activeSession
                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${activeSession ? 'animate-pulse text-rose-600' : ''}`} />
            {activeSession ? `LIVE • ${formatDuration(elapsedSeconds)}` : 'Studio Offline'}
          </span>

          {activeSession && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
              <Wifi className="h-3.5 w-3.5" /> {signalingMode}
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Setup Mode vs Active Studio Mode */}
      {!activeSession ? (
        <div className="space-y-6">
          {/* Quick Step Guide */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              {
                step: 'Step 1',
                title: 'Name Your Live Class',
                desc: 'Enter today’s topic and choose your webcam.',
              },
              {
                step: 'Step 2',
                title: 'Check Camera Preview',
                desc: 'Click Test Camera to verify your video & mic.',
              },
              {
                step: 'Step 3',
                title: 'Go Live for Students',
                desc: 'Students join from their portal & watch live.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-brand-600">
                  {item.step}
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Main Setup + Preview Card */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Form Column */}
            <form
              onSubmit={handleStartSession}
              className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
            >
              <div>
                <h2 className="text-lg font-bold text-slate-900">Class Setup &amp; Controls</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure your live session details and permissions before starting.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className={labelClass}>Class Title *</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. MS Excel Formulas & Practical"
                    required
                  />
                </div>

                <div>
                  <label className={labelClass}>Topic / Notes (Optional)</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Chapter 3 practical demonstration for all batches"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">Select Webcam</label>
                    <button
                      type="button"
                      onClick={refreshVideoDevices}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                    >
                      <RefreshCw className="h-3 w-3" /> Refresh Cameras
                    </button>
                  </div>
                  <select
                    className={inputClass}
                    value={selectedDeviceId}
                    onChange={(e) => handleDeviceChange(e.target.value)}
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

                {/* Pre-flight Cam & Mic switches */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={toggleWebcam}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
                      webcamEnabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    {webcamEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                    {webcamEnabled ? 'Camera: ON' : 'Camera: OFF'}
                  </button>

                  <button
                    type="button"
                    onClick={toggleMic}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
                      micEnabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                    {micEnabled ? 'Mic: ON' : 'Mic: OFF'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={starting}
                  className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-brand-600/20 transition hover:bg-brand-700 disabled:opacity-60"
                >
                  <Radio className="h-4 w-4" />
                  {starting ? 'Starting Live Class...' : 'Go Live Now'}
                </button>

                <button
                  type="button"
                  onClick={handleTogglePreview}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Eye className="h-4 w-4 text-brand-600" />
                  {previewActive ? 'Stop Preview' : 'Test Camera'}
                </button>
              </div>
            </form>

            {/* Camera Test Preview Box */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Camera Preview</h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    previewActive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {previewActive ? 'Camera Ready' : 'Preview Off'}
                </span>
              </div>

              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950 aspect-video flex items-center justify-center">
                <video
                  ref={previewVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`h-full w-full object-cover ${previewActive && webcamEnabled ? '' : 'hidden'}`}
                />
                {(!previewActive || !webcamEnabled) && (
                  <div className="text-center px-4">
                    <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-slate-800 text-slate-400">
                      <Camera className="h-6 w-6" />
                    </div>
                    <p className="text-xs font-semibold text-slate-300">
                      {previewActive ? 'Camera is turned off' : 'Click "Test Camera" to preview'}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      You can also share your PC screen right after going live.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Students only view your stream (view-only WebRTC permissions).</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Active Broadcasting Studio */
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              {/* Active Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      <Radio className="h-3 w-3 animate-pulse" /> LIVE
                    </span>
                    <h2 className="text-lg font-bold text-slate-900">{activeSession.title}</h2>
                  </div>
                  {activeSession.description && (
                    <p className="text-xs text-slate-500 mt-1">{activeSession.description}</p>
                  )}
                </div>

                <button
                  onClick={() => handleStopSession(activeSession._id)}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700"
                >
                  <Square className="h-4 w-4 fill-current" /> End Live Class
                </button>
              </div>

              {/* Dual Monitors */}
              <div
                className={`grid gap-4 ${screenShareEnabled ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}
              >
                <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950 aspect-video">
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className={`h-full w-full object-cover ${webcamEnabled ? '' : 'opacity-20'}`}
                  />
                  {!webcamEnabled && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400">
                      <VideoOff className="h-10 w-10 mb-2" />
                      <span className="text-xs font-semibold">Webcam Turned Off</span>
                    </div>
                  )}
                  <span className="absolute left-3 top-3 rounded-lg bg-slate-900/85 px-2.5 py-1 text-xs font-semibold text-white">
                    Your Webcam
                  </span>
                </div>

                {screenShareEnabled && (
                  <div className="relative overflow-hidden rounded-xl border border-indigo-400 bg-slate-950 aspect-video">
                    <video
                      ref={localScreenRef}
                      autoPlay
                      muted
                      playsInline
                      className="h-full w-full object-contain"
                    />
                    <span className="absolute left-3 top-3 rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white">
                      Shared PC Screen
                    </span>
                  </div>
                )}
              </div>

              {/* Studio Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleWebcam}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                      webcamEnabled
                        ? 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                        : 'bg-rose-600 text-white hover:bg-rose-700'
                    }`}
                  >
                    {webcamEnabled ? (
                      <>
                        <Video className="h-4 w-4 text-emerald-600" /> Webcam ON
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
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                      micEnabled
                        ? 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                        : 'bg-rose-600 text-white hover:bg-rose-700'
                    }`}
                  >
                    {micEnabled ? (
                      <>
                        <Mic className="h-4 w-4 text-emerald-600" /> Mic ON
                      </>
                    ) : (
                      <>
                        <MicOff className="h-4 w-4" /> Mic Muted
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={screenShareEnabled ? handleStopScreenShare : handleStartScreenShare}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                      screenShareEnabled
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'bg-brand-600 text-white hover:bg-brand-700'
                    }`}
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
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-brand-600 w-48"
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

          {/* Connected Students List */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-brand-600" />
                <h3 className="text-sm font-bold text-slate-900">Connected Students</h3>
              </div>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-brand-600">
                {participants.length}
              </span>
            </div>

            <div className="mt-3 flex-1 space-y-2 max-h-[380px] overflow-y-auto">
              {participants.length === 0 ? (
                <div className="py-12 text-center">
                  <Users className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                  <p className="text-xs font-medium text-slate-500">
                    Waiting for students to join...
                  </p>
                </div>
              ) : (
                participants.map((student) => (
                  <div
                    key={student.peerId}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{student.fullName}</p>
                      <p className="text-xs text-slate-500">{student.mobile}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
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

      {/* Sessions Management History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Live Sessions History</h3>
            <p className="text-xs text-slate-500">
              View past sessions or stop/resume any active session.
            </p>
          </div>
          <button
            onClick={fetchSessions}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>

        {loading ? (
          <GradientLoader size="sm" message="Loading sessions..." />
        ) : sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center">
            <p className="text-sm font-medium text-slate-600">No live classroom sessions yet.</p>
            <p className="text-xs text-slate-400 mt-1">
              Use the setup form above to start your first live class.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Class Title</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Started</th>
                  <th className="py-2.5 pr-4">Viewers</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.map((s) => (
                  <tr key={s._id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">{s.title}</p>
                      {s.description && <p className="text-xs text-slate-500">{s.description}</p>}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          s.status === 'live'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-slate-100 text-slate-600'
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
                    <td className="py-3 pr-4 text-xs font-semibold text-slate-700">
                      {s.connectedCount || 0}
                    </td>
                    <td className="py-3 text-right space-x-2">
                      {s.status === 'live' && (
                        <>
                          {activeSession?._id !== s._id && (
                            <button
                              onClick={() => handleResumeBroadcast(s)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Broadcast
                            </button>
                          )}
                          <button
                            onClick={() => handleStopSession(s._id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            Stop
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => {
                          setDeleteError('');
                          setConfirmSession(s);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        title="Delete session"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmSession)}
        onClose={() => setConfirmSession(null)}
        onConfirm={async () => {
          if (!confirmSession) return;
          setDeleting(true);
          setDeleteError('');
          try {
            await adminApi.deleteLiveSession(confirmSession._id);
            if (activeSession?._id === confirmSession._id) {
              closeAllPeers();
              stopLocalMediaStreams();
              setActiveSession(null);
              setParticipants([]);
            }
            setConfirmSession(null);
            await fetchSessions();
          } catch (err) {
            setDeleteError(err.response?.data?.message || 'Failed to delete session');
          } finally {
            setDeleting(false);
          }
        }}
        loading={deleting}
        error={deleteError}
        title="Delete Live Session"
        message={`Delete live classroom session "${confirmSession?.title || ''}" and its participant history?`}
      />
    </div>
  );
}

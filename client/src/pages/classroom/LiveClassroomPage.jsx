import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  LiveKitRoom,
  VideoConference,
  ConnectionStateToast,
  useParticipants,
  useConnectionState,
} from '@livekit/components-react';
import '@livekit/components-styles';
import {
  ArrowLeft,
  Video,
  Users,
  Clock,
  Play,
  Square,
  AlertTriangle,
  Wifi,
  Shield,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmationDialog, LoadingSkeleton, StatusBadge } from '../../components/ui';

const RoomInnerToolbar = ({ showParticipants, onToggleParticipants }) => {
  const participants = useParticipants();
  const connState = useConnectionState();

  return (
    <div className="flex items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
          connState === 'connected'
            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
            : connState === 'reconnecting'
            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse'
            : 'bg-slate-700 text-slate-300'
        }`}
      >
        <Wifi className="w-3 h-3" />
        <span className="capitalize">{connState}</span>
      </span>

      <button
        type="button"
        onClick={onToggleParticipants}
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition ${
          showParticipants
            ? 'bg-[#583BFF] text-white'
            : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
        }`}
      >
        <Users className="w-3.5 h-3.5" />
        <span>{participants.length}</span>
      </button>
    </div>
  );
};

const ParticipantDrawer = ({ open, onClose }) => {
  const participants = useParticipants();
  if (!open) return null;

  return (
    <aside className="w-full sm:w-72 bg-slate-900 border-l border-slate-800 flex flex-col shrink-0">
      <div className="p-3.5 border-b border-slate-800 flex items-center justify-between">
        <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-indigo-400" />
          Participants ({participants.length})
        </h3>
        <button onClick={onClose} className="text-xs text-slate-400 hover:text-white">
          Hide
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {participants.map((p) => {
          let metaRole = '';
          try {
            metaRole = JSON.parse(p.metadata || '{}')?.role || '';
          } catch (_) {}
          return (
            <div
              key={p.sid}
              className="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700/60 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {p.name || p.identity} {p.isLocal ? '(You)' : ''}
                </p>
                {metaRole && (
                  <span className="text-[10px] uppercase tracking-wider font-bold text-indigo-400">
                    {metaRole}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  p.isMicrophoneEnabled
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-700 text-slate-400'
                }`}
              >
                {p.isMicrophoneEnabled ? 'Mic On' : 'Muted'}
              </span>
            </div>
          );
        })}
      </div>
    </aside>
  );
};

export const LiveClassroomPage = () => {
  const { classId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [roomData, setRoomData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [joined, setJoined] = useState(false);
  const [starting, setStarting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);

  const isHost = user?.role === 'teacher' || user?.role === 'admin';
  const backPath =
    user?.role === 'teacher'
      ? '/teacher/classes'
      : user?.role === 'admin'
      ? '/admin/classes'
      : '/student/classes';

  const fetchToken = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const { data } = await api.get(`/classes/${classId}/room-token`);
      setRoomData(data);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to access classroom.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchToken();
  }, [classId]);

  const handleStartClass = async () => {
    setStarting(true);
    try {
      await api.post(`/classes/${classId}/start`);
      showToast('Live class started');
      await fetchToken();
      setJoined(true);
    } catch (err) {
      showToast(err.message || 'Failed to start class', 'error');
    } finally {
      setStarting(false);
    }
  };

  const handleEndClass = async () => {
    setEnding(true);
    try {
      const { data } = await api.post(`/classes/${classId}/end`);
      setJoined(false);
      setConfirmEnd(false);
      showToast('Class ended & duration report recorded');
      if (user?.role === 'teacher') {
        navigate('/teacher/class-performance');
      } else if (user?.role === 'admin') {
        navigate(`/admin/monitoring?classId=${data?.classSession?._id || classId}`);
      } else {
        navigate(backPath);
      }
    } catch (err) {
      showToast(err.message || 'Failed to end class', 'error');
    } finally {
      setEnding(false);
    }
  };

  const handleLeave = () => {
    setJoined(false);
    navigate(backPath);
  };

  const cls = roomData?.classSession;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 p-6">
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* Compact Classroom Header */}
      <header className="h-16 px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => navigate(backPath)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0"
            title="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display font-bold text-sm sm:text-base truncate">
                {cls?.title || 'RUZANN Classroom'}
              </h1>
              {cls?.status && <StatusBadge status={cls.status} />}
            </div>
            <p className="text-[11px] text-slate-400 truncate flex items-center gap-2">
              <span>{cls?.subject}</span>
              {cls?.batch?.name && <span>• {cls.batch.name}</span>}
              {cls?.scheduledDuration && (
                <span className="inline-flex items-center gap-1">
                  • <Clock className="w-3 h-3" /> {cls.scheduledDuration} mins ({cls.startTime}–{cls.endTime})
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isHost && cls?.status === 'scheduled' && roomData?.configured && (
            <button
              onClick={handleStartClass}
              disabled={starting}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {starting ? 'Starting...' : 'Start Class'}
            </button>
          )}
          {isHost && cls?.status === 'live' && (
            <button
              onClick={() => setConfirmEnd(true)}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" /> End Class
            </button>
          )}
          {!isHost && joined && (
            <button
              onClick={handleLeave}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" /> Leave
            </button>
          )}
        </div>
      </header>

      {/* Main Classroom Body */}
      <div className="flex-1 flex flex-col min-h-0">
        {errorMsg ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-slate-800 p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h2 className="font-display font-bold text-lg">Classroom Access Notice</h2>
              <p className="text-sm text-slate-400">{errorMsg}</p>
              <button
                onClick={() => navigate(backPath)}
                className="px-5 py-2.5 rounded-xl bg-[#583BFF] text-white text-sm font-semibold"
              >
                Return to Classes
              </button>
            </div>
          </div>
        ) : !roomData?.configured ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-lg w-full rounded-3xl bg-slate-900 border border-amber-500/30 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-lg text-white">
                    LiveKit Classroom Integration Not Configured
                  </h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {roomData?.message ||
                      'Live video conferencing requires LiveKit server credentials to issue participant tokens and verify class duration via webhooks.'}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs space-y-1.5 font-mono text-slate-300">
                <p className="text-slate-500 font-sans font-semibold text-[11px] uppercase tracking-wider mb-2">
                  Required Server Environment Variables
                </p>
                <p>LIVEKIT_URL=wss://your-project.livekit.cloud</p>
                <p>LIVEKIT_API_KEY=...</p>
                <p>LIVEKIT_API_SECRET=...</p>
              </div>

              {cls && (
                <div className="p-3.5 rounded-2xl bg-slate-800/60 text-xs text-slate-300 space-y-1">
                  <p><strong>Class:</strong> {cls.title} ({cls.subject})</p>
                  <p><strong>Batch:</strong> {cls.batch?.name || '—'} • <strong>Teacher:</strong> {cls.teacher?.name || '—'}</p>
                  <p><strong>Schedule:</strong> {new Date(cls.date).toLocaleDateString()} • {cls.startTime} – {cls.endTime} ({cls.scheduledDuration} mins)</p>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  onClick={fetchToken}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Retry Check
                </button>
                <button
                  onClick={() => navigate(backPath)}
                  className="px-4 py-2 rounded-xl bg-[#583BFF] text-white text-xs font-semibold"
                >
                  Back to Classes
                </button>
              </div>
            </div>
          </div>
        ) : !joined ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-slate-800 p-6 space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#583BFF] text-white flex items-center justify-center shrink-0">
                  <Video className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-lg">{cls?.title}</h2>
                  <p className="text-xs text-slate-400">
                    {cls?.course?.title} • {cls?.batch?.name}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-xs text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-500">Instructor</span>
                  <span className="font-semibold text-white">{cls?.teacher?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Scheduled Window</span>
                  <span className="font-semibold">{cls?.startTime} – {cls?.endTime} ({cls?.scheduledDuration} min)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Room ID</span>
                  <span className="font-mono text-[11px] text-indigo-400">{roomData.roomId}</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-indigo-950/40 border border-indigo-500/20 flex items-start gap-2.5 text-[11px] text-indigo-200">
                <Shield className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <span>
                  {isHost
                    ? 'Connected teacher session duration is automatically tracked server-side via verified LiveKit room & participant events.'
                    : 'Only authorized batch students and the assigned teacher can join this integrated classroom.'}
                </span>
              </div>

              {!isHost && cls?.status === 'scheduled' ? (
                <div className="space-y-2.5 text-center">
                  <p className="text-xs text-amber-300 font-medium">
                    Waiting for your teacher to start the live session...
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={fetchToken}
                      className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Check Status
                    </button>
                    <button
                      onClick={() => setJoined(true)}
                      className="flex-1 py-2.5 rounded-xl bg-[#583BFF] hover:bg-indigo-500 text-white text-xs font-bold"
                    >
                      Enter Waiting Room
                    </button>
                  </div>
                </div>
              ) : isHost && cls?.status === 'scheduled' ? (
                <button
                  onClick={handleStartClass}
                  disabled={starting}
                  className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {starting ? 'Starting Classroom...' : 'Start Live Class & Join'}
                </button>
              ) : (
                <button
                  onClick={() => setJoined(true)}
                  className="w-full py-3 rounded-2xl bg-[#583BFF] hover:bg-indigo-500 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2"
                >
                  <Video className="w-4 h-4" />
                  Join Live Classroom
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0" data-lk-theme="default">
            <LiveKitRoom
              serverUrl={roomData.livekitUrl}
              token={roomData.token}
              connect={joined}
              video={true}
              audio={true}
              onDisconnected={handleLeave}
              onError={(err) => showToast(err.message || 'Classroom connection error', 'error')}
              className="flex-1 flex flex-col min-h-0"
            >
              {/* Status & Participants Bar */}
              <div className="px-4 py-2 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">
                  Integrated RUZANN Classroom • Room <span className="font-mono text-slate-300">{roomData.roomId}</span>
                </span>
                <RoomInnerToolbar
                  showParticipants={showParticipants}
                  onToggleParticipants={() => setShowParticipants((s) => !s)}
                />
              </div>

              <div className="flex-1 flex min-h-0 overflow-hidden">
                <div className="flex-1 min-w-0 relative">
                  <VideoConference />
                  <ConnectionStateToast />
                </div>
                <ParticipantDrawer open={showParticipants} onClose={() => setShowParticipants(false)} />
              </div>
            </LiveKitRoom>
          </div>
        )}
      </div>

      <ConfirmationDialog
        open={confirmEnd}
        onClose={() => setConfirmEnd(false)}
        onConfirm={handleEndClass}
        loading={ending}
        danger
        title="End Live Class?"
        message="Ending the class will disconnect all participants and finalize the server-side teacher duration report."
        confirmText="End Class"
      />
    </div>
  );
};

import { Video, Clock, Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { StatusBadge } from '../ui';

const formatClassDay = (dateStr) => {
  if (!dateStr) return 'Scheduled';
  const d = new Date(dateStr);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Today';
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
  return d.toLocaleDateString([], { day: '2-digit', month: 'short' });
};

export const UpcomingClassRow = ({ session, onOpen }) => {
  const navigate = useNavigate();
  const canJoin = session.status !== 'cancelled' && session.status !== 'completed';

  return (
    <div
      onClick={() => onOpen?.(session)}
      className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC]/70 dark:border-slate-800 p-3.5 shadow-[0_2px_12px_rgba(16,24,40,0.04)] flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-11 h-11 rounded-xl bg-[#F3F0FF] dark:bg-indigo-950/60 text-[#583BFF] flex items-center justify-center shrink-0">
          <Video className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h4 className="font-display font-bold text-sm text-[#101828] dark:text-white truncate">
              {session.subject || session.title}
            </h4>
            <span className="px-1.5 py-0.5 rounded bg-[#F3F0FF] dark:bg-indigo-950/60 text-[#583BFF] text-[9px] font-bold shrink-0">
              {session.classType === 'one_to_one' ? '1:1' : 'Group'}
            </span>
          </div>
          <p className="text-[11.5px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5 truncate">
            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
            <span>
              {formatClassDay(session.date)} • {session.startTime}
              {session.endTime ? ` – ${session.endTime}` : ''}
              {session.teacher?.name ? ` • ${session.teacher.name}` : ''}
            </span>
          </p>
          {session.status === 'cancelled' && session.cancellationReason && (
            <p className="text-[11px] text-rose-600 truncate mt-0.5">Cancelled: {session.cancellationReason}</p>
          )}
        </div>
      </div>

      {canJoin ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/classroom/${session._id}`);
          }}
          className="px-3.5 py-2 rounded-full bg-[#583BFF] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-[#583BFF]/25 shrink-0 active:scale-95 transition"
        >
          <Play className="w-3 h-3 fill-current" />
          {session.status === 'live' ? 'Join Live' : 'Classroom'}
        </button>
      ) : (
        <StatusBadge status={session.status} />
      )}
    </div>
  );
};

export const UpcomingClassCard = ({ session }) => {
  const navigate = useNavigate();
  const canJoin = session.status !== 'cancelled' && session.status !== 'completed';

  return (
    <div className="snap-start shrink-0 w-[76vw] max-w-[280px] rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-4 shadow-[0_2px_8px_rgba(16,24,40,0.03)] flex flex-col justify-between gap-3">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-bold text-[#583BFF] truncate">{session.subject}</span>
            <span className="px-1.5 py-0.5 rounded bg-[#F3F0FF] dark:bg-indigo-950/60 text-[#583BFF] text-[9px] font-bold shrink-0">
              {session.classType === 'one_to_one' ? '1:1' : 'Group'}
            </span>
          </div>
          <StatusBadge status={session.status} />
        </div>
        <h4 className="font-display font-bold text-sm text-[#101828] dark:text-white line-clamp-1">{session.title}</h4>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
          {session.teacher?.name || 'Instructor'}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-slate-400" />
          {session.startTime}
        </span>
        {canJoin ? (
          <button
            type="button"
            onClick={() => navigate(`/classroom/${session._id}`)}
            className="px-3 py-1.5 rounded-full bg-[#583BFF] text-white text-[11px] font-bold inline-flex items-center gap-1 active:scale-95 transition"
          >
            <Play className="w-2.5 h-2.5 fill-current" /> {session.status === 'live' ? 'Join Live' : 'Classroom'}
          </button>
        ) : (
          <span className="text-[11px] text-slate-400">{new Date(session.date).toLocaleDateString()}</span>
        )}
      </div>
    </div>
  );
};

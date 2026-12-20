import { Calendar, Clock, Video, BookOpen, FileText, ArrowRight, Play, Copy, Users, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from './DataDisplay';

export const DashboardCard = ({ title, subtitle, action, children, className = '' }) => (
  <div className={`rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 ${className}`}>
    {(title || action) && (
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          {title && <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">{title}</h3>}
          {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
    )}
    {children}
  </div>
);

export const StatCard = ({ title, value, subtitle, icon: Icon, trend, color = 'indigo' }) => {
  const colors = {
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    violet: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{title}</p>
          <p className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 dark:text-white mt-1.5">{value}</p>
          {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>}
          {trend && <span className="inline-block text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1">{trend}</span>}
        </div>
        {Icon && (
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${colors[color] || colors.indigo}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
};

export const ProfileCard = ({ user, subtitle, meta = [] }) => (
  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-center gap-4">
    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-display font-bold text-xl flex items-center justify-center overflow-hidden shrink-0">
      {user?.avatar ? (
        <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
      ) : (
        user?.name?.charAt(0)?.toUpperCase() || 'U'
      )}
    </div>
    <div className="min-w-0 flex-1">
      <h4 className="font-display font-bold text-slate-900 dark:text-white truncate">{user?.name}</h4>
      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{subtitle || user?.email}</p>
      {meta.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {meta.map((m, i) => (
            <span key={i} className="text-[11px] font-medium px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {m}
            </span>
          ))}
        </div>
      )}
    </div>
  </div>
);

export const CourseCard = ({ course, progress, onOpen }) => (
  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col">
    <div className="h-36 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 relative p-4 flex flex-col justify-between">
      {course?.thumbnail && (
        <img src={course.thumbnail} alt={course.title} className="absolute inset-0 w-full h-full object-cover opacity-35" />
      )}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="px-2.5 py-1 rounded-lg bg-white/20 backdrop-blur-xs text-white text-xs font-bold">
          {course?.code}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-lg bg-white/90 text-[#583BFF] text-[10px] font-bold">
            {course?.classType === 'one_to_one' ? '1:1 Personal' : 'Group Class'}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-black/25 text-white text-xs font-medium">
            {course?.category || 'Course'}
          </span>
        </div>
      </div>
      <div className="relative z-10">
        <h3 className="font-display font-bold text-white text-lg line-clamp-1">{course?.title}</h3>
      </div>
    </div>
    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{course?.description}</p>
      {typeof progress === 'number' && (
        <div>
          <div className="flex justify-between text-xs font-semibold mb-1">
            <span className="text-slate-500 dark:text-slate-400">Progress</span>
            <span className="text-indigo-600 dark:text-indigo-400">{progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}
      {onOpen && (
        <button
          onClick={onOpen}
          className="w-full py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 transition"
        >
          <BookOpen className="w-3.5 h-3.5" /> Open Course <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  </div>
);

export const ClassCard = ({ session, onAction, actionLabel }) => {
  const isOneToOne = session.classType === 'one_to_one' || session.course?.classType === 'one_to_one';
  const meetingPath = session.meetingUrl || `/classroom/${session._id}`;
  const copyLink = () => {
    const full = `${window.location.origin}${meetingPath}`;
    navigator.clipboard?.writeText(full);
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1.5 min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={session.status} />
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
            isOneToOne
              ? 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800'
              : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800'
          }`}>
            {isOneToOne ? <User className="w-3 h-3" /> : <Users className="w-3 h-3" />}
            {isOneToOne ? '1:1 Personal' : 'Group Class'}
          </span>
          {session.status === 'cancelled' && session.cancellationType && (
            <StatusBadge
              status={session.cancellationType}
              label={
                session.cancellationType === 'early'
                  ? 'Early Cancel (4+h)'
                  : session.cancellationType === 'late'
                    ? 'Late Cancel (<4h)'
                    : 'Admin Cancelled'
              }
            />
          )}
          {session.status === 'cancelled' && session.cancellationReviewStatus && session.cancellationReviewStatus !== 'not_required' && (
            <StatusBadge status={session.cancellationReviewStatus} />
          )}
          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">{session.subject}</span>
          {session.batch?.name && (
            <span className="text-xs text-slate-400">• {session.batch.name}</span>
          )}
        </div>
        <h4 className="font-display font-bold text-slate-900 dark:text-white truncate">{session.title}</h4>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" /> {new Date(session.date).toLocaleDateString()}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> {session.startTime} – {session.endTime}
            {session.scheduledDuration ? ` (${session.scheduledDuration}m)` : ''}
          </span>
          {session.teacher?.name && <span>By {session.teacher.name}</span>}
          {isOneToOne && session.assignedStudent?.name && (
            <span className="text-violet-600 dark:text-violet-400 font-semibold">Student: {session.assignedStudent.name}</span>
          )}
        </div>
        {session.status === 'cancelled' ? (
          <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
            Cancelled{session.cancellationReason ? `: ${session.cancellationReason}` : ''}
            {typeof session.cancellationNoticeMinutes === 'number'
              ? ` (${Math.max(0, Math.round((session.cancellationNoticeMinutes / 60) * 10) / 10)}h notice)`
              : ''}
          </p>
        ) : (
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span className="truncate font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
              {meetingPath}
            </span>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1 text-[#583BFF] font-semibold hover:underline shrink-0"
              title="Copy classroom meeting link"
            >
              <Copy className="w-3 h-3" /> Copy Link
            </button>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        {session.status !== 'cancelled' && session.status !== 'completed' && (
          <Link
            to={`/classroom/${session._id}`}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> {session.status === 'live' ? 'Join Live' : 'Classroom'}
          </Link>
        )}
        {onAction && (
          <button
            onClick={() => onAction(session)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            {actionLabel || 'Details'}
          </button>
        )}
      </div>
    </div>
  );
};

export const AssignmentCard = ({ assignment, status, onOpen }) => (
  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3 hover:shadow-md transition-shadow">
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
          {assignment.course?.title || 'Course'}
        </span>
        <StatusBadge status={status || assignment.computedStatus || 'Pending'} />
      </div>
      <h4 className="font-display font-bold text-slate-900 dark:text-white line-clamp-1">{assignment.title}</h4>
      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{assignment.description}</p>
    </div>
    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
      <span className="text-slate-500 dark:text-slate-400">
        Due: <strong className="text-slate-700 dark:text-slate-200">{new Date(assignment.deadline).toLocaleDateString()}</strong>
      </span>
      <button
        onClick={() => onOpen(assignment)}
        className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
      >
        <FileText className="w-3.5 h-3.5" /> Open
      </button>
    </div>
  </div>
);

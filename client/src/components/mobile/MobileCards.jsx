import { FileText, BookOpen, Paperclip } from 'lucide-react';
import { StatusBadge } from '../ui';

export const MobileAssignmentCard = ({ assignment, status, onOpen }) => {
  const resolvedStatus = status || assignment.submissionStatus || assignment.computedStatus || 'Pending';
  const courseLabel = assignment.course?.code || assignment.course?.title || 'Course';
  const formattedDue = assignment.deadline
    ? new Date(assignment.deadline).toLocaleDateString([], { day: '2-digit', month: 'short' })
    : '—';

  return (
    <div
      onClick={() => onOpen(assignment)}
      className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC]/70 dark:border-slate-800 p-3.5 shadow-[0_2px_12px_rgba(16,24,40,0.04)] flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <FileText className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h4 className="font-display font-bold text-sm text-[#101828] dark:text-white truncate">
            {assignment.title}
          </h4>
          <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {courseLabel} • Due: {formattedDue}
          </p>
        </div>
      </div>

      <div className="shrink-0">
        <StatusBadge status={resolvedStatus} />
      </div>
    </div>
  );
};

export const AnnouncementCard = ({ announcement, onOpen }) => (
  <div
    onClick={onOpen}
    className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC]/70 dark:border-slate-800 p-4 shadow-[0_2px_12px_rgba(16,24,40,0.04)] space-y-2 cursor-pointer"
  >
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#583BFF] to-indigo-600 text-white font-display font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
          {announcement.createdBy?.avatar ? (
            <img src={announcement.createdBy.avatar} alt="" className="w-full h-full object-cover" />
          ) : (
            announcement.createdBy?.name?.charAt(0)?.toUpperCase() || 'R'
          )}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#101828] dark:text-white truncate">
            {announcement.createdBy?.name || 'RUZANN Faculty'}
          </p>
          <p className="text-[10px] text-slate-400">
            {new Date(announcement.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        </div>
      </div>
      <span className="px-2 py-0.5 rounded-full bg-[#F6F4FF] dark:bg-indigo-950 text-[#583BFF] text-[10px] font-bold capitalize">
        {announcement.type || 'update'}
      </span>
    </div>

    <div>
      <h4 className="font-display font-bold text-sm text-[#101828] dark:text-white">{announcement.title}</h4>
      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">
        {announcement.message}
      </p>
    </div>

    {announcement.link && (
      <div className="pt-1 flex items-center gap-1 text-[11px] font-semibold text-[#583BFF]">
        <Paperclip className="w-3 h-3" /> View details
      </div>
    )}
  </div>
);

export const CourseProgressCard = ({ enrollment, onOpen }) => {
  const course = enrollment.course || enrollment;
  const progress = enrollment.progressPercent ?? 0;

  return (
    <div
      onClick={onOpen}
      className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC]/70 dark:border-slate-800 overflow-hidden shadow-[0_2px_12px_rgba(16,24,40,0.04)] cursor-pointer active:scale-[0.99] transition"
    >
      <div className="h-24 bg-gradient-to-r from-[#583BFF] to-indigo-600 p-3.5 flex flex-col justify-between relative">
        {course?.thumbnail && (
          <img src={course.thumbnail} alt="" className="absolute inset-0 w-full h-full object-cover opacity-30" />
        )}
        <div className="relative z-10 flex items-center justify-between gap-1">
          <span className="px-2 py-0.5 rounded-md bg-white/20 text-white text-[10px] font-bold">
            {course?.code}
          </span>
          <span className="px-1.5 py-0.5 rounded-md bg-white/90 text-[#583BFF] text-[9px] font-bold">
            {course?.classType === 'one_to_one' ? '1:1' : 'Group'}
          </span>
        </div>
        <h4 className="relative z-10 font-display font-bold text-sm text-white line-clamp-1">{course?.title}</h4>
      </div>
      <div className="p-3.5 space-y-2.5">
        <div>
          <div className="flex justify-between text-[11px] font-semibold mb-1">
            <span className="text-slate-500">Progress</span>
            <span className="text-[#583BFF]">{progress}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-[#F6F4FF] dark:bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full bg-[#583BFF]" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <button className="w-full py-2 rounded-xl bg-[#F6F4FF] dark:bg-indigo-950/60 text-[#583BFF] dark:text-indigo-300 text-xs font-bold inline-flex items-center justify-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" /> Continue Learning
        </button>
      </div>
    </div>
  );
};

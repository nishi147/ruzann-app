import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ChevronRight } from 'lucide-react';

export const AttendanceCard = ({ batchName, percentage = 100, attended = 0, total = 0 }) => {
  const navigate = useNavigate();
  const isGood = percentage >= 75;

  return (
    <div
      onClick={() => navigate('/student/attendance')}
      className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-4 shadow-[0_2px_8px_rgba(16,24,40,0.03)] cursor-pointer active:scale-[0.99] transition"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className={`w-4 h-4 ${isGood ? 'text-emerald-500' : 'text-amber-500'}`} />
            <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white">Attendance</h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{batchName || 'Active Batch'}</p>
        </div>
        <div className="flex items-center gap-1 text-xs font-bold text-[#583BFF]">
          <span>{percentage}%</span>
          <ChevronRight className="w-4 h-4" />
        </div>
      </div>

      <div className="mt-3">
        <div className="h-2 rounded-full bg-[#F6F4FF] dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${isGood ? 'bg-[#583BFF]' : 'bg-amber-500'}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-2">
          <span>Present: <strong className="text-[#101828] dark:text-white">{percentage}%</strong></span>
          <span>Classes Attended: <strong className="text-[#101828] dark:text-white">{attended}/{total}</strong></span>
        </div>
      </div>
    </div>
  );
};

import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Clock } from 'lucide-react';
import api from '../../api/axios';
import { LoadingSkeleton, EmptyState } from '../../components/ui';

export const StudentAttendance = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/students/me/attendance')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton rows={5} />;

  const overall = data?.overall || {};
  const coursewise = data?.courseWise || [];
  const records = data?.records || [];

  const pct = overall.percentage ?? 100;
  const color = pct >= 75 ? '#10B981' : pct >= 60 ? '#F59E0B' : '#EF4444';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-bold text-lg text-[#101828] dark:text-white">Attendance</h2>
        <p className="text-xs text-slate-500">Track your class attendance records</p>
      </div>

      {/* Overall Card */}
      <div className="rounded-3xl bg-gradient-to-r from-[#583BFF] to-indigo-600 text-white p-6">
        <p className="text-xs font-semibold uppercase tracking-wider opacity-80 mb-1">Overall Attendance</p>
        <div className="flex items-end gap-3">
          <p className="font-display font-extrabold text-5xl">{pct}%</p>
          <p className="text-sm opacity-80 pb-1">{overall.attended || 0} / {overall.total || 0} classes</p>
        </div>
        <div className="mt-4 h-2 rounded-full bg-white/20">
          <div className="h-full rounded-full bg-white transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className={`text-xs mt-2 font-semibold ${pct >= 75 ? 'text-green-200' : 'text-yellow-200'}`}>
          {pct >= 75 ? '✓ Attendance is satisfactory' : '⚠ Below minimum requirement (75%)'}
        </p>
      </div>

      {/* Course-wise */}
      {coursewise.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-4 space-y-4">
          <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white">Course-wise Breakdown</h3>
          <div className="space-y-3">
            {coursewise.map((c) => {
              const cp = c.percentage ?? 0;
              const cc = cp >= 75 ? '#10B981' : cp >= 60 ? '#F59E0B' : '#EF4444';
              return (
                <div key={c.courseId}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div>
                      <p className="text-xs font-bold text-[#101828] dark:text-white">{c.courseName}</p>
                      <p className="text-[10px] text-slate-400">{c.attended}/{c.total} classes</p>
                    </div>
                    <span className="text-sm font-extrabold font-display" style={{ color: cc }}>{cp}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full transition-all" style={{ width: `${cp}%`, backgroundColor: cc }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Records */}
      {records.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white">Session History</h3>
          {records.slice(0, 20).map((r) => (
            <div key={r._id} className="rounded-xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-3.5 flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                r.status === 'present' ? 'bg-emerald-50 text-emerald-600' :
                r.status === 'late' ? 'bg-amber-50 text-amber-600' :
                'bg-rose-50 text-rose-600'
              }`}>
                {r.status === 'present' ? <CheckCircle2 className="w-4 h-4" /> :
                 r.status === 'late' ? <Clock className="w-4 h-4" /> :
                 <XCircle className="w-4 h-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-[#101828] dark:text-white truncate">{r.class?.title || r.session?.title || 'Class Session'}</p>
                <p className="text-xs text-slate-400">{r.course?.title} • {new Date(r.date || r.createdAt).toLocaleDateString()}</p>
              </div>
              <span className={`text-xs font-bold capitalize px-2 py-1 rounded-full ${
                r.status === 'present' ? 'bg-emerald-50 text-emerald-700' :
                r.status === 'late' ? 'bg-amber-50 text-amber-700' :
                'bg-rose-50 text-rose-700'
              }`}>{r.status}</span>
            </div>
          ))}
        </div>
      )}

      {records.length === 0 && coursewise.length === 0 && (
        <EmptyState title="No attendance records" description="Your attendance records will appear here once classes begin." />
      )}
    </div>
  );
};

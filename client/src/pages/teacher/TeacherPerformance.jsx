import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { DataTable, LoadingSkeleton } from '../../components/ui';

export const TeacherPerformance = () => {
  const [performance, setPerformance] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/teachers/me/performance').then((res) => setPerformance(res.data.performance || [])).finally(() => setLoading(false));
  }, []);

  const columns = [
    {
      key: 'student',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{r.student?.name}</p>
          <p className="text-xs text-slate-500">{r.student?.email}</p>
        </div>
      ),
    },
    { key: 'batchName', header: 'Batch' },
    { key: 'attendanceRate', header: 'Attendance', render: (r) => `${r.attendanceRate}%` },
    { key: 'submissions', header: 'Submissions', render: (r) => `${r.submissionsCount} (${r.evaluatedCount} graded)` },
    { key: 'avgMarks', header: 'Avg Marks', render: (r) => (r.evaluatedCount ? `${r.avgMarks}` : '—') },
    {
      key: 'progress',
      header: 'Course Progress',
      render: (r) => (
        <div className="w-28">
          <div className="flex justify-between text-[11px] font-semibold mb-1">
            <span>{r.avgProgress}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${r.avgProgress}%` }} />
          </div>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-bold text-lg">Student Performance Analytics</h2>
        <p className="text-xs text-slate-500">Attendance, assignment scores, and course progress across your batches</p>
      </div>
      {loading ? <LoadingSkeleton rows={4} /> : <DataTable columns={columns} data={performance} />}
    </div>
  );
};

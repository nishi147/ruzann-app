import { useEffect, useState } from 'react';
import { CheckSquare, Save } from 'lucide-react';
import api from '../../api/axios';
import { DashboardCard, StatusBadge, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const TeacherAttendance = () => {
  const { showToast } = useToast();
  const [batches, setBatches] = useState([]);
  const [classes, setClasses] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [bRes, cRes, aRes] = await Promise.all([
        api.get('/teachers/me/batches'),
        api.get('/classes'),
        api.get('/attendance'),
      ]);
      setBatches(bRes.data.batches || []);
      setClasses(cRes.data.classes || []);
      setHistory(aRes.data.attendance || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const batch = batches.find((b) => b._id === selectedBatch);
    if (!batch) {
      setRecords([]);
      return;
    }
    const existing = history.find((h) => h.classSession?._id === selectedClass);
    const list = (batch.students || []).map((stu) => {
      const found = existing?.records?.find((r) => (r.student?._id || r.student) === stu._id);
      return {
        student: stu._id,
        name: stu.name,
        email: stu.email,
        status: found?.status || 'present',
        remarks: found?.remarks || '',
      };
    });
    setRecords(list);
  }, [selectedBatch, selectedClass, batches, history]);

  const setStatus = (idx, status) => {
    setRecords((prev) => prev.map((r, i) => (i === idx ? { ...r, status } : r)));
  };

  const handleSave = async () => {
    if (!selectedClass) return showToast('Select a class session first', 'error');
    try {
      await api.post('/attendance', {
        classSessionId: selectedClass,
        records: records.map(({ student, status, remarks }) => ({ student, status, remarks })),
      });
      showToast('Attendance saved successfully');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;

  const filteredClasses = classes.filter((c) => !selectedBatch || c.batch?._id === selectedBatch);

  return (
    <div className="space-y-6">
      <DashboardCard title="Mark Class Attendance" subtitle="Select batch and class session">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          <select value={selectedBatch} onChange={(e) => { setSelectedBatch(e.target.value); setSelectedClass(''); }} className="px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="">Select Batch</option>
            {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
          <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} className="px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="">Select Class Session</option>
            {filteredClasses.map((c) => (
              <option key={c._id} value={c._id}>{c.title} ({new Date(c.date).toLocaleDateString()})</option>
            ))}
          </select>
        </div>

        {records.length > 0 && selectedClass && (
          <div className="space-y-3">
            {records.map((r, idx) => (
              <div key={r.student} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{r.name}</p>
                  <p className="text-xs text-slate-500">{r.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {['present', 'late', 'absent'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(idx, st)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition ${
                        r.status === st
                          ? st === 'present'
                            ? 'bg-emerald-600 text-white'
                            : st === 'late'
                            ? 'bg-amber-500 text-white'
                            : 'bg-rose-600 text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button onClick={handleSave} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2">
              <Save className="w-4 h-4" /> Save Attendance
            </button>
          </div>
        )}
      </DashboardCard>

      <DashboardCard title="Attendance History">
        <div className="space-y-3">
          {history.map((h) => {
            const presentCount = (h.records || []).filter((r) => r.status !== 'absent').length;
            return (
              <div key={h._id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CheckSquare className="w-5 h-5 text-indigo-600" />
                  <div>
                    <p className="text-sm font-bold">{h.classSession?.title || 'Class'}</p>
                    <p className="text-xs text-slate-500">{h.batch?.name} • {new Date(h.date).toLocaleDateString()}</p>
                  </div>
                </div>
                <StatusBadge status="present" label={`${presentCount}/${h.records?.length || 0} Present`} />
              </div>
            );
          })}
        </div>
      </DashboardCard>
    </div>
  );
};

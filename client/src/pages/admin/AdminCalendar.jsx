import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { ClassCalendar } from '../../components/calendar/ClassCalendar';
import { LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const AdminCalendar = () => {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    teacherId: '',
    studentId: '',
    courseId: '',
    batchId: '',
    classType: 'all',
    status: 'all',
    from: '',
    to: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/classes/calendar', { params: filters });
      setData(res.data);
    } catch (err) {
      showToast(err.message || 'Failed to load calendar', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filters]);

  if (loading && !data) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display font-bold text-xl text-[#101828] dark:text-white">Master Class Calendar</h2>
        <p className="text-xs text-slate-500">All scheduled, live, completed &amp; cancelled sessions across teachers and students</p>
      </div>
      <ClassCalendar role="admin" data={data} filters={filters} setFilters={setFilters} onRefresh={load} />
    </div>
  );
};

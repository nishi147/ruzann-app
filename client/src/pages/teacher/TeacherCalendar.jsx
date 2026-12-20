import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { ClassCalendar } from '../../components/calendar/ClassCalendar';
import { LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const TeacherCalendar = () => {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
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
      showToast(err.message || 'Failed to load teaching calendar', 'error');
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
        <h2 className="font-display font-bold text-xl text-[#101828] dark:text-white">My Teaching Calendar</h2>
        <p className="text-xs text-slate-500">Monthly, weekly, daily, and agenda views for your assigned live sessions</p>
      </div>
      <ClassCalendar role="teacher" data={data} filters={filters} setFilters={setFilters} onRefresh={load} />
    </div>
  );
};

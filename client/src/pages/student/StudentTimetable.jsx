import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { ClassCalendar } from '../../components/calendar/ClassCalendar';
import { LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const StudentTimetable = () => {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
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
      showToast(err.message || 'Failed to load schedule calendar', 'error');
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
        <h2 className="font-display font-bold text-lg text-[#101828] dark:text-white">My Class &amp; Deadline Calendar</h2>
        <p className="text-xs text-slate-500">Your enrolled 1:1 &amp; group classes plus upcoming assignment deadlines</p>
      </div>
      <ClassCalendar role="student" data={data} filters={filters} setFilters={setFilters} onRefresh={load} />
    </div>
  );
};

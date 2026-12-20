import { useEffect, useState } from 'react';
import { Users, BookOpen } from 'lucide-react';
import api from '../../api/axios';
import { DashboardCard, StatusBadge, LoadingSkeleton, EmptyState, ProfileCard } from '../../components/ui';

export const TeacherBatches = () => {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/teachers/me/batches').then((res) => setBatches(res.data.batches || [])).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton rows={4} />;
  if (!batches.length) return <EmptyState title="No assigned batches" description="Batches assigned to you by the Super Admin will appear here." />;

  return (
    <div className="space-y-6">
      {batches.map((b) => (
        <DashboardCard
          key={b._id}
          title={b.name}
          subtitle={`${b.code} • ${b.program?.name || 'Program'} • ${b.scheduleSummary || ''}`}
          action={<StatusBadge status={b.status} />}
        >
          <div className="flex flex-wrap gap-2 mb-4">
            {(b.courses || []).map((c) => (
              <span key={c._id} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
                <BookOpen className="w-3.5 h-3.5" /> {c.title}
              </span>
            ))}
          </div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Enrolled Students ({b.students?.length || 0})
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(b.students || []).map((s) => (
              <ProfileCard key={s._id} user={s} meta={[s.isActive ? 'Active' : 'Inactive']} />
            ))}
          </div>
        </DashboardCard>
      ))}
    </div>
  );
};

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { ClassCard, SearchBar, Modal, LoadingSkeleton, EmptyState } from '../../components/ui';
import { UpcomingClassCard } from '../../components/mobile';

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'live', label: 'Live' },
  { value: 'scheduled', label: 'Upcoming' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const StudentClasses = () => {
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get('/classes', { params: { status, search } })
      .then((res) => setClasses(res.data.classes || []))
      .finally(() => setLoading(false));
  }, [status, search]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-bold text-lg text-[#101828] dark:text-white">Class Feed</h2>
        <p className="text-xs text-slate-500">Your scheduled and completed class sessions</p>
      </div>

      {/* Mobile tab bar */}
      <div className="lg:hidden flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
        {TABS.map((t) => (
          <button
            key={t.value}
            onClick={() => setStatus(t.value)}
            className={`flex-shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition ${status === t.value
                ? 'bg-[#583BFF] text-white'
                : 'bg-white dark:bg-slate-900 border border-[#E4E7EC] text-slate-600'
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Desktop search + filter */}
      <div className="hidden lg:flex gap-3">
        <SearchBar value={search} onChange={setSearch} placeholder="Search classes or subjects..." className="flex-1 max-w-md" />
        <div className="flex gap-2">
          {TABS.map((t) => (
            <button
              key={t.value}
              onClick={() => setStatus(t.value)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${status === t.value ? 'bg-[#583BFF] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile search */}
      <div className="lg:hidden">
        <SearchBar value={search} onChange={setSearch} placeholder="Search classes..." />
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : classes.length === 0 ? (
        <EmptyState title="No classes found" description="No class sessions match your filter." />
      ) : (
        <>
          {/* Mobile: upcoming as horizontal scroll, rest as vertical list */}
          <div className="lg:hidden">
            {status === 'all' || status === 'scheduled' || status === 'live' ? (
              <>
                {classes.filter(cl => cl.status !== 'completed').length > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Upcoming & Live</p>
                    <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-2 mb-4">
                      {classes.filter(cl => cl.status !== 'completed').map((cl) => (
                        <div key={cl._id} className="flex-shrink-0 w-64">
                          <UpcomingClassCard session={cl} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {classes.filter(cl => cl.status === 'completed').length > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Completed</p>
                    <div className="space-y-2.5">
                      {classes.filter(cl => cl.status === 'completed').map((cl) => (
                        <div key={cl._id} onClick={() => setSelected(cl)} className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-4 flex items-center justify-between gap-3 cursor-pointer">
                          <div>
                            <p className="font-display font-bold text-sm text-[#101828] dark:text-white">{cl.title}</p>
                            <p className="text-xs text-slate-500">{cl.subject} • {new Date(cl.date).toLocaleDateString()}</p>
                          </div>
                          <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">Done</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-2.5">
                {classes.map((cl) => (
                  <div key={cl._id} onClick={() => setSelected(cl)} className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-4 flex items-center justify-between gap-3 cursor-pointer">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-display font-bold text-sm text-[#101828] dark:text-white truncate">{cl.title}</p>
                        <span className="px-1.5 py-0.5 rounded bg-[#F3F0FF] text-[#583BFF] text-[9px] font-bold shrink-0">
                          {cl.classType === 'one_to_one' ? '1:1' : 'Group'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">{cl.subject} • {new Date(cl.date).toLocaleDateString()} • {cl.teacher?.name || 'Instructor'}</p>
                      {cl.status === 'cancelled' && cl.cancellationReason && (
                        <p className="text-[11px] text-rose-600 mt-0.5 truncate">Cancelled: {cl.cancellationReason}</p>
                      )}
                    </div>
                    <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold capitalize shrink-0">{cl.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Desktop */}
          <div className="hidden lg:block space-y-3">
            {classes.map((cl) => (
              <ClassCard key={cl._id} session={cl} onAction={setSelected} actionLabel="Details" />
            ))}
          </div>
        </>
      )}

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title}>
        {selected && (
          <div className="space-y-3 text-sm">
            <p className="text-slate-600 dark:text-slate-300">{selected.description || 'No additional description provided.'}</p>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 space-y-1.5 text-xs">
              <p><strong>Course:</strong> {selected.course?.title}</p>
              <p><strong>Class Format:</strong> {selected.classType === 'one_to_one' ? '1:1 Personal Class' : 'Group Class'}</p>
              <p><strong>Subject:</strong> {selected.subject}</p>
              <p><strong>Teacher:</strong> {selected.teacher?.name}</p>
              <p><strong>Date:</strong> {new Date(selected.date).toLocaleDateString()} ({selected.startTime} – {selected.endTime})</p>
              {selected.scheduledDuration && <p><strong>Duration:</strong> {selected.scheduledDuration} minutes</p>}
              {selected.meetingUrl && selected.status !== 'cancelled' && (
                <p><strong>Classroom Link:</strong> <span className="font-mono text-[#583BFF]">{selected.meetingUrl}</span></p>
              )}
              {selected.status === 'cancelled' && (
                <p className="text-rose-600 font-semibold">
                  <strong>Cancelled:</strong> {selected.cancellationReason || 'Session cancelled'}
                </p>
              )}
            </div>
            {selected.status !== 'cancelled' && selected.status !== 'completed' && (
              <button
                onClick={() => {
                  const id = selected._id;
                  setSelected(null);
                  navigate(`/classroom/${id}`);
                }}
                className="w-full py-2.5 rounded-xl bg-[#583BFF] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                Join Integrated Classroom
              </button>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

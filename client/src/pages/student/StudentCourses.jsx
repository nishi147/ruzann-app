import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { LoadingSkeleton, EmptyState } from '../../components/ui';
import { CourseProgressCard } from '../../components/mobile';

export const StudentCourses = () => {
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    api.get('/students/me/courses')
      .then((res) => setEnrollments(res.data.enrollments || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-bold text-lg text-[#101828] dark:text-white">My Courses</h2>
        <p className="text-xs text-slate-500">Your enrolled courses and learning progress</p>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : enrollments.length === 0 ? (
        <EmptyState title="No courses found" description="You haven't been enrolled in any courses yet." />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {enrollments.map((enrollment) => (
            <CourseProgressCard
              key={enrollment._id}
              enrollment={enrollment}
              onOpen={() => setSelected(enrollment)}
            />
          ))}
        </div>
      )}

      {/* Detail sheet */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center p-0 lg:p-4" onClick={() => setSelected(null)}>
          <div className="absolute inset-0 bg-black/40" />
          <div
            className="relative w-full lg:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl lg:rounded-3xl p-6 space-y-4 max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto lg:hidden" />
            <div>
              <h3 className="font-display font-bold text-lg text-[#101828] dark:text-white">
                {selected.course?.title || selected.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{selected.course?.code}</p>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Class Format</span>
                <span className="font-semibold text-[#583BFF]">
                  {selected.course?.classType === 'one_to_one' ? '1:1 Personal Classes' : 'Group Classes'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Teacher</span>
                <span className="font-semibold">{selected.course?.teacher?.name || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Progress</span>
                <span className="font-semibold text-[#583BFF]">{selected.progressPercent ?? 0}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <span className="font-semibold capitalize">{selected.status || 'active'}</span>
              </div>
            </div>
            {selected.course?.description && (
              <p className="text-xs text-slate-500 leading-relaxed">{selected.course.description}</p>
            )}
            <button
              onClick={() => setSelected(null)}
              className="w-full py-3 rounded-xl bg-[#583BFF] text-white text-sm font-bold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

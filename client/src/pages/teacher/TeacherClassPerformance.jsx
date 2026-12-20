import { useEffect, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  ShieldAlert,
  Calendar,
  Eye,
  WifiOff,
  Send,
} from 'lucide-react';
import api from '../../api/axios';
import {
  DashboardCard,
  StatCard,
  DataTable,
  Modal,
  StatusBadge,
  LoadingSkeleton,
  EmptyState,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const EXPLANATION_CATEGORIES = [
  { value: 'internet_issue', label: 'Internet connectivity issue' },
  { value: 'emergency', label: 'Personal / medical emergency' },
  { value: 'early_end_approved', label: 'Class ended early with admin approval' },
  { value: 'student_attendance', label: 'Student attendance / late join issue' },
  { value: 'technical_problem', label: 'Technical / hardware / LiveKit issue' },
  { value: 'other', label: 'Other valid reason' },
];

export const TeacherClassPerformance = () => {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Explanation modal
  const [explainRow, setExplainRow] = useState(null);
  const [explainForm, setExplainForm] = useState({
    explanationCategory: 'internet_issue',
    teacherExplanation: '',
    supportingDetails: '',
    technicalIssue: false,
  });

  // Class detail report modal
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/class-monitoring/teacher');
      setData(res.data);
    } catch (err) {
      showToast(err.message || 'Failed to load class performance', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openExplain = (row) => {
    setExplainRow(row);
    setExplainForm({
      explanationCategory: row.review?.explanationCategory || 'internet_issue',
      teacherExplanation: row.review?.teacherExplanation || '',
      supportingDetails: row.review?.supportingDetails || '',
      technicalIssue: Boolean(row.review?.technicalIssue || row.hadTechnicalDisconnection),
    });
  };

  const handleSubmitExplanation = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/class-monitoring/${explainRow._id}/explanation`, explainForm);
      showToast('Explanation submitted for Super Admin review');
      setExplainRow(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to submit explanation', 'error');
    }
  };

  const openDetail = async (row) => {
    setDetailLoading(true);
    setDetailData({ loading: true, title: row.title });
    try {
      const res = await api.get(`/class-monitoring/${row._id}`);
      setDetailData(res.data);
    } catch (err) {
      showToast(err.message || 'Failed to load class details', 'error');
      setDetailData(null);
    } finally {
      setDetailLoading(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;

  const summary = data?.summary || {};
  const records = data?.records || [];
  const penalties = data?.penalties || [];

  const columns = [
    {
      key: 'title',
      header: 'Class',
      render: (r) => (
        <button onClick={() => openDetail(r)} className="text-left group">
          <p className="font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 transition">{r.title}</p>
          <p className="text-xs text-slate-500">
            {r.batch?.name || 'Batch'} • {new Date(r.date).toLocaleDateString()} ({r.startTime}–{r.endTime})
          </p>
        </button>
      ),
    },
    {
      key: 'duration',
      header: 'Duration / Status',
      render: (r) => (
        <div className="text-xs">
          {r.status === 'cancelled' ? (
            <div className="space-y-0.5">
              <StatusBadge
                status={r.cancellationType || 'cancelled'}
                label={
                  r.cancellationType === 'early'
                    ? 'Early Cancel (4+h)'
                    : r.cancellationType === 'late'
                      ? 'Late Cancel (<4h)'
                      : 'Cancelled'
                }
              />
              {r.cancellationReason && (
                <p className="text-[11px] text-slate-500 truncate max-w-[180px]">{r.cancellationReason}</p>
              )}
            </div>
          ) : (
            <>
              <p className="font-semibold">
                {r.actualTeacherDuration ?? 0} / {r.scheduledDuration ?? 60} mins
              </p>
              {(r.durationShortfall || 0) > 0 ? (
                <p className="text-rose-600 font-semibold">Shortfall: {r.durationShortfall} mins</p>
              ) : (
                <p className="text-emerald-600 font-medium">On time</p>
              )}
            </>
          )}
        </div>
      ),
    },
    {
      key: 'completion',
      header: 'Completion',
      render: (r) => (
        <div className="w-24">
          <span className="text-xs font-bold">{r.completionPercentage ?? 0}%</span>
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-1 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                (r.completionPercentage || 0) >= 95 ? 'bg-emerald-500' : (r.completionPercentage || 0) >= 75 ? 'bg-amber-500' : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, r.completionPercentage || 0)}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'reviewStatus',
      header: 'Review Status',
      render: (r) => (
        <StatusBadge
          status={
            r.review?.reviewStatus ||
            (r.status === 'cancelled'
              ? r.cancellationReviewStatus || (r.cancellationType === 'late' ? 'pending_review' : 'not_required')
              : r.trackingStatus === 'incomplete_data'
                ? 'incomplete_data'
                : (r.durationShortfall || 0) > 0
                  ? 'pending_review'
                  : 'not_required')
          }
        />
      ),
    },
    {
      key: 'decision',
      header: 'Admin Decision',
      render: (r) => (
        <div className="text-xs space-y-0.5">
          <StatusBadge status={r.review?.adminDecision || 'none'} label={r.decisionLabel} />
          {r.penalty && (
            <p className="text-[11px] font-bold text-rose-600">
              Fine: ₹{(r.penalty.fineAmount || 0).toLocaleString()} ({r.penalty.status})
            </p>
          )}
          {r.review?.adminRemarks && (
            <p className="text-[11px] text-slate-400 truncate max-w-[160px]">{r.review.adminRemarks}</p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button onClick={() => openDetail(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300" title="View Report">
            <Eye className="w-4 h-4" />
          </button>
          {(r.durationShortfall > 0 ||
            r.trackingStatus === 'incomplete_data' ||
            r.hadTechnicalDisconnection ||
            r.cancellationType === 'late') &&
            r.review?.reviewStatus !== 'reviewed' && (
              <button
                onClick={() => openExplain(r)}
                className="px-2.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1"
              >
                <MessageSquare className="w-3.5 h-3.5" /> {r.review?.teacherExplanation ? 'Update' : 'Explain'}
              </button>
            )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display font-bold text-xl text-[#101828] dark:text-white">My Class Performance</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Verified LiveKit classroom connection tracking, shortfall explanations, and Super Admin review outcomes.
        </p>
      </div>

      {!data?.livekitConfigured && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-200">
          <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            LiveKit classroom integration is currently not configured on the server. Automatic connection duration tracking activates once LiveKit credentials and webhooks are configured.
          </span>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard title="Scheduled" value={summary.totalScheduled || 0} icon={Calendar} color="indigo" />
        <StatCard title="Completed" value={summary.totalCompleted || 0} icon={CheckCircle2} color="emerald" />
        <StatCard title="Avg Completion" value={`${summary.averageCompletion ?? 100}%`} icon={Clock} color="violet" />
        <StatCard title="On Time" value={summary.completedOnTime || 0} icon={CheckCircle2} color="emerald" />
        <StatCard title="With Shortfall" value={summary.classesWithShortfall || 0} icon={AlertTriangle} color="amber" />
        <StatCard
          title="Approved Penalties"
          value={summary.approvedPenaltiesCount || 0}
          subtitle={summary.approvedPenaltiesAmount ? `₹${summary.approvedPenaltiesAmount.toLocaleString()}` : '₹0'}
          icon={ShieldAlert}
          color="rose"
        />
      </div>

      {summary.awaitingAdminReview > 0 && (
        <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 px-4 py-3 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
          {summary.awaitingAdminReview} class session{summary.awaitingAdminReview !== 1 ? 's' : ''} awaiting Super Admin review. Remember: the system never applies automatic fines — only Super Admin makes final decisions.
        </div>
      )}

      {/* Class History */}
      <DashboardCard title="Class Duration History" subtitle="Read-only verified server records (submit explanations where applicable)">
        <DataTable
          columns={columns}
          data={records}
          emptyTitle="No class records yet"
          emptyDescription="Scheduled and conducted classes will appear here."
        />
      </DashboardCard>

      {/* Penalty History (Teacher's own read-only) */}
      <DashboardCard title="My Penalty Decisions" subtitle="Approved, waived, or reversed Super Admin decisions">
        {penalties.length === 0 ? (
          <EmptyState title="No penalties recorded" description="You have no penalty records." />
        ) : (
          <div className="space-y-2.5">
            {penalties.map((p) => (
              <div key={p._id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-bold text-sm text-slate-900 dark:text-white">{p.classSessionId?.title || 'Class Session'}</p>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Shortfall: {p.shortfallMinutes} mins • Reason: {p.reason}
                  </p>
                  {p.adminRemarks && <p className="text-xs text-slate-400 mt-0.5">Admin remarks: {p.adminRemarks}</p>}
                  {p.status === 'reversed' && p.reversalReason && (
                    <p className="text-xs text-emerald-600 mt-0.5">Reversed: {p.reversalReason}</p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="font-display font-extrabold text-lg text-slate-900 dark:text-white">₹{(p.fineAmount || 0).toLocaleString()}</p>
                  <p className="text-[11px] text-slate-400">{new Date(p.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </DashboardCard>

      {/* Submit Explanation Modal */}
      <Modal
        open={Boolean(explainRow)}
        onClose={() => setExplainRow(null)}
        title="Submit Shortfall Explanation"
        subtitle={explainRow ? `${explainRow.title} • Shortfall: ${explainRow.durationShortfall || 0} mins` : undefined}
      >
        <form onSubmit={handleSubmitExplanation} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Reason Category</label>
            <select
              value={explainForm.explanationCategory}
              onChange={(e) => setExplainForm({ ...explainForm, explanationCategory: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {EXPLANATION_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Explanation</label>
            <textarea
              required
              rows={3}
              placeholder="Explain what happened during the session..."
              value={explainForm.teacherExplanation}
              onChange={(e) => setExplainForm({ ...explainForm, teacherExplanation: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Supporting Details (optional)</label>
            <textarea
              rows={2}
              placeholder="Any context (e.g., makeup topics covered, ISP outage reference, batch consensus)..."
              value={explainForm.supportingDetails}
              onChange={(e) => setExplainForm({ ...explainForm, supportingDetails: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={explainForm.technicalIssue}
              onChange={(e) => setExplainForm({ ...explainForm, technicalIssue: e.target.checked })}
            />
            A technical / network interruption occurred during class
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setExplainRow(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5" /> Submit Explanation
            </button>
          </div>
        </form>
      </Modal>

      {/* Read-Only Class Monitoring Detail Modal */}
      <Modal
        open={Boolean(detailData)}
        onClose={() => setDetailData(null)}
        title={detailData?.classSession?.title || detailData?.title || 'Class Duration Report'}
        maxWidth="max-w-2xl"
      >
        {detailLoading || detailData?.loading ? (
          <LoadingSkeleton rows={4} />
        ) : detailData?.classSession ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40">
                <p className="font-bold text-base text-indigo-700">{detailData.classSession.scheduledDuration}m</p>
                <p className="text-slate-500">Scheduled</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40">
                <p className="font-bold text-base text-emerald-700">{detailData.classSession.actualTeacherDuration}m</p>
                <p className="text-slate-500">Verified Connected</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40">
                <p className="font-bold text-base text-amber-700">{detailData.classSession.durationShortfall}m</p>
                <p className="text-slate-500">Shortfall</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
              <p><strong>First Join:</strong> {detailData.classSession.teacherFirstJoin ? new Date(detailData.classSession.teacherFirstJoin).toLocaleTimeString() : '—'}</p>
              <p><strong>Last Leave:</strong> {detailData.classSession.teacherLastLeave ? new Date(detailData.classSession.teacherLastLeave).toLocaleTimeString() : '—'}</p>
              <p><strong>Reconnections:</strong> {detailData.classSession.reconnectionCount || 0} (Grace window: {detailData.gracePeriodMinutes}m)</p>
              <p><strong>System Note:</strong> {detailData.systemRecommendation}</p>
            </div>

            {detailData.teacherSessions?.length > 0 && (
              <div>
                <p className="font-bold mb-1.5">Recorded Connection Intervals</p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {detailData.teacherSessions.map((ps) => (
                    <div key={ps._id} className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 flex justify-between">
                      <span>{new Date(ps.joinTime).toLocaleTimeString()} → {ps.leaveTime ? new Date(ps.leaveTime).toLocaleTimeString() : 'Active'}</span>
                      <span className="font-semibold">{ps.connectedDuration || 0}m ({ps.disconnectReason || 'connected'})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detailData.review && (
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Admin Review Outcome</span>
                  <StatusBadge status={detailData.review.adminDecision} />
                </div>
                {detailData.review.adminRemarks && <p className="text-slate-600 dark:text-slate-300">Remarks: {detailData.review.adminRemarks}</p>}
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

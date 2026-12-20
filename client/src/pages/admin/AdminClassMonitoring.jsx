import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldAlert,
  Award,
  Eye,
  WifiOff,
  FileText,
} from 'lucide-react';
import api from '../../api/axios';
import {
  DashboardCard,
  StatCard,
  DataTable,
  FilterDropdown,
  Modal,
  StatusBadge,
  LoadingSkeleton,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const ADMIN_DECISIONS = [
  { value: 'no_penalty', label: 'No Penalty – Class Accepted' },
  { value: 'excused', label: 'Excused – Valid Reason Accepted' },
  { value: 'warning', label: 'Warning – No Financial Penalty' },
  { value: 'fine_imposed', label: 'Fine Imposed (Manual Amount)' },
  { value: 'makeup_required', label: 'Makeup Class Required' },
  { value: 'further_review', label: 'Further Review Required' },
];

export const AdminClassMonitoring = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [teacherId, setTeacherId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [status, setStatus] = useState('all');
  const [reviewStatus, setReviewStatus] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Detail Report Modal
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState('overview');
  const [reviewForm, setReviewForm] = useState({
    decision: 'no_penalty',
    fineAmount: '',
    reason: '',
    adminRemarks: '',
  });
  const [submittingReview, setSubmittingReview] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/class-monitoring/admin', {
        params: {
          teacherId: teacherId || undefined,
          batchId: batchId || undefined,
          courseId: courseId || undefined,
          status,
          reviewStatus,
          from: fromDate || undefined,
          to: toDate || undefined,
        },
      });
      setData(res.data);
    } catch (err) {
      showToast(err.message || 'Failed to load class monitoring', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [teacherId, batchId, courseId, status, reviewStatus, fromDate, toDate]);

  useEffect(() => {
    const cid = searchParams.get('classId');
    if (cid) openDetail(cid);
  }, [searchParams]);

  const openDetail = async (classId) => {
    setDetailLoading(true);
    setDetailTab('overview');
    setDetailData({ loading: true });
    try {
      const { data: res } = await api.get(`/class-monitoring/${classId}`);
      setDetailData(res);
      setReviewForm({
        decision: res.review?.adminDecision && res.review.adminDecision !== 'none' ? res.review.adminDecision : 'no_penalty',
        fineAmount: '', // NEVER auto-calculated or auto-filled
        reason: '',
        adminRemarks: res.review?.adminRemarks || '',
      });
    } catch (err) {
      showToast(err.message || 'Failed to load class report', 'error');
      setDetailData(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!detailData?.classSession?._id) return;
    if (reviewForm.decision === 'fine_imposed') {
      if (!reviewForm.fineAmount || Number(reviewForm.fineAmount) <= 0) {
        return showToast('Please enter a valid manual fine amount greater than 0.', 'error');
      }
      if (!reviewForm.reason.trim()) {
        return showToast('Please enter the reason for imposing a penalty.', 'error');
      }
    }

    setSubmittingReview(true);
    try {
      await api.post(`/class-monitoring/${detailData.classSession._id}/review`, {
        decision: reviewForm.decision,
        adminRemarks: reviewForm.adminRemarks,
        fineAmount: reviewForm.decision === 'fine_imposed' ? Number(reviewForm.fineAmount) : undefined,
        reason: reviewForm.decision === 'fine_imposed' ? reviewForm.reason : undefined,
      });
      showToast('Admin review decision saved');
      await openDetail(detailData.classSession._id);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const analytics = data?.analytics || {};
  const records = data?.records || [];
  const filters = data?.filters || {};

  const columns = [
    {
      key: 'title',
      header: 'Class & Teacher',
      render: (r) => (
        <button onClick={() => openDetail(r._id)} className="text-left group">
          <p className="font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 transition">{r.title}</p>
          <p className="text-xs text-slate-500">
            {r.teacher?.name || 'Teacher'} • {r.batch?.name || 'Batch'}
          </p>
          <p className="text-[11px] text-slate-400">
            {new Date(r.date).toLocaleDateString()} ({r.startTime}–{r.endTime})
          </p>
        </button>
      ),
    },
    {
      key: 'duration',
      header: 'Duration / Cancellation',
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
              {typeof r.cancellationNoticeMinutes === 'number' && (
                <p className="text-[11px] text-slate-500">
                  Notice: {Math.max(0, Math.round((r.cancellationNoticeMinutes / 60) * 10) / 10)}h
                </p>
              )}
            </div>
          ) : (
            <>
              <p className="font-semibold">{r.actualTeacherDuration ?? 0} / {r.scheduledDuration ?? 60} min</p>
              {(r.durationShortfall || 0) > 0 ? (
                <p className="text-rose-600 font-bold">Shortfall: {r.durationShortfall}m ({r.completionPercentage ?? 0}%)</p>
              ) : (
                <p className="text-emerald-600 font-medium">{r.completionPercentage ?? 0}% complete</p>
              )}
            </>
          )}
        </div>
      ),
    },
    {
      key: 'tracking',
      header: 'Tracking',
      render: (r) => <StatusBadge status={r.trackingStatus || 'not_started'} />,
    },
    {
      key: 'review',
      header: 'Review Status',
      render: (r) => <StatusBadge status={r.derivedReviewStatus} />,
    },
    {
      key: 'decision',
      header: 'Admin Decision',
      render: (r) => (
        <div className="text-xs">
          <StatusBadge status={r.review?.adminDecision || 'none'} label={r.decisionLabel} />
          {r.penalty && (
            <p className="text-[11px] font-bold text-rose-600 mt-0.5">
              Fine: ₹{(r.penalty.fineAmount || 0).toLocaleString()} ({r.penalty.status})
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Report',
      render: (r) => (
        <button
          onClick={() => openDetail(r._id)}
          className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1"
        >
          <Eye className="w-3.5 h-3.5" /> Inspect
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[#101828] dark:text-white">
            Teacher Performance & Class Monitoring
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Verify server-side LiveKit teacher duration reports and manage manual Super Admin decisions. Zero automatic fines.
          </p>
        </div>
        <button
          onClick={() => navigate('/admin/penalties')}
          className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
        >
          <ShieldAlert className="w-4 h-4" /> Penalty History
        </button>
      </div>

      {data && !data.livekitConfigured && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-200">
          <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            LiveKit credentials are not configured on the server. Integrated live classroom duration webhooks are inactive until <code>LIVEKIT_URL</code>, <code>LIVEKIT_API_KEY</code>, and <code>LIVEKIT_API_SECRET</code> are configured.
          </span>
        </div>
      )}

      {/* Analytics KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        <StatCard title="Scheduled" value={analytics.totalScheduled || 0} icon={Activity} color="indigo" />
        <StatCard title="Completed" value={analytics.totalCompleted || 0} icon={CheckCircle2} color="emerald" />
        <StatCard title="Short Duration" value={analytics.shortDurationClasses || 0} icon={AlertTriangle} color="amber" />
        <StatCard title="Late Cancels" value={analytics.lateCancellations || 0} subtitle={`${analytics.cancelledClasses || 0} cancelled`} icon={AlertTriangle} color="rose" />
        <StatCard title="Pending Teachers" value={analytics.teachersWithPendingReviews || 0} icon={Clock} color="rose" />
        <StatCard title="Avg Completion" value={`${analytics.averageCompletion ?? 100}%`} icon={Activity} color="violet" />
        <StatCard title="Penalties" value={analytics.totalPenaltiesApproved || 0} icon={ShieldAlert} color="rose" />
        <StatCard title="Excused" value={analytics.totalCasesExcused || 0} icon={Award} color="emerald" />
      </div>

      {/* Filters */}
      <DashboardCard title="Filter Class Reports">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <FilterDropdown
            value={teacherId}
            onChange={setTeacherId}
            options={[
              { value: '', label: 'All Teachers' },
              ...(filters.teachers || []).map((t) => ({ value: t._id, label: t.name })),
            ]}
          />
          <FilterDropdown
            value={batchId}
            onChange={setBatchId}
            options={[
              { value: '', label: 'All Batches' },
              ...(filters.batches || []).map((b) => ({ value: b._id, label: b.name })),
            ]}
          />
          <FilterDropdown
            value={courseId}
            onChange={setCourseId}
            options={[
              { value: '', label: 'All Courses' },
              ...(filters.courses || []).map((c) => ({ value: c._id, label: c.title })),
            ]}
          />
          <FilterDropdown
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All Class Statuses' },
              { value: 'scheduled', label: 'Scheduled' },
              { value: 'live', label: 'Live' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
          <FilterDropdown
            value={reviewStatus}
            onChange={setReviewStatus}
            options={[
              { value: 'all', label: 'All Review Statuses' },
              { value: 'pending_review', label: 'Pending Review' },
              { value: 'explanation_submitted', label: 'Explanation Submitted' },
              { value: 'incomplete_data', label: 'Incomplete Data' },
              { value: 'reviewed', label: 'Reviewed' },
              { value: 'not_required', label: 'Full Duration (OK)' },
            ]}
          />
          <div className="flex gap-1.5">
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-1/2 px-2 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" title="From Date" />
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-1/2 px-2 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" title="To Date" />
          </div>
        </div>
      </DashboardCard>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <DataTable
          columns={columns}
          data={records}
          emptyTitle="No matching class monitoring records"
          emptyDescription="Adjust filters or schedule live classes to inspect verified duration reports."
        />
      )}

      {/* Class Detail Report & Super Admin Review Modal */}
      <Modal
        open={Boolean(detailData)}
        onClose={() => setDetailData(null)}
        title={detailData?.classSession?.title || 'Class Duration Report'}
        subtitle={
          detailData?.classSession
            ? `${detailData.classSession.teacher?.name || ''} ${detailData.teacherEmployeeId ? `(${detailData.teacherEmployeeId})` : ''} • ${detailData.classSession.batch?.name || ''} • ${detailData.classSession.course?.title || ''}`
            : undefined
        }
        maxWidth="max-w-4xl"
      >
        {detailLoading || detailData?.loading ? (
          <LoadingSkeleton rows={5} />
        ) : detailData?.classSession ? (
          <div className="space-y-4">
            {/* Key Numbers Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
                <p className="font-bold text-base">{detailData.classSession.scheduledDuration}m</p>
                <p className="text-slate-500">Scheduled</p>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40">
                <p className="font-bold text-base text-emerald-700">{detailData.classSession.actualTeacherDuration}m</p>
                <p className="text-slate-500">Connected Total</p>
              </div>
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40">
                <p className="font-bold text-base text-rose-700">{detailData.classSession.durationShortfall}m</p>
                <p className="text-slate-500">Shortfall</p>
              </div>
              <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40">
                <p className="font-bold text-base text-indigo-700">{detailData.classSession.completionPercentage}%</p>
                <p className="text-slate-500">Completion</p>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40">
                <p className="font-bold text-base text-amber-700">{detailData.classSession.reconnectionCount || 0}</p>
                <p className="text-slate-500">Reconnects</p>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {[
                { key: 'overview', label: 'Duration & Explanation' },
                { key: 'sessions', label: `Intervals (${detailData.teacherSessions?.length || 0})` },
                { key: 'events', label: `Event History (${detailData.eventLogs?.length || 0})` },
                { key: 'decision', label: 'Super Admin Decision' },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setDetailTab(t.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                    detailTab === t.key ? 'bg-[#583BFF] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailTab === 'overview' && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200">
                  <strong>System Observation:</strong> {detailData.systemRecommendation}
                </div>

                {detailData.classSession.status === 'cancelled' && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-rose-800 dark:text-rose-200">Cancellation Details</p>
                      <StatusBadge status={detailData.classSession.cancellationType || 'cancelled'} />
                    </div>
                    <p><strong>Reason:</strong> {detailData.classSession.cancellationReason || '—'}</p>
                    <p>
                      <strong>Notice Before Start:</strong>{' '}
                      {typeof detailData.classSession.cancellationNoticeMinutes === 'number'
                        ? `${Math.max(0, Math.round((detailData.classSession.cancellationNoticeMinutes / 60) * 10) / 10)} hours (${detailData.classSession.cancellationNoticeMinutes} mins)`
                        : '—'}
                    </p>
                    <p><strong>Cancelled At:</strong> {detailData.classSession.cancelledAt ? new Date(detailData.classSession.cancelledAt).toLocaleString() : '—'}</p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5">
                    <p className="font-bold uppercase text-[10px] text-slate-400">Schedule & Timestamps</p>
                    <p><strong>Scheduled Start:</strong> {detailData.classSession.scheduledStart ? new Date(detailData.classSession.scheduledStart).toLocaleString() : `${new Date(detailData.classSession.date).toLocaleDateString()} ${detailData.classSession.startTime}`}</p>
                    <p><strong>Scheduled End:</strong> {detailData.classSession.scheduledEnd ? new Date(detailData.classSession.scheduledEnd).toLocaleString() : `${new Date(detailData.classSession.date).toLocaleDateString()} ${detailData.classSession.endTime}`}</p>
                    <p><strong>Classroom Started:</strong> {detailData.classSession.actualStart ? new Date(detailData.classSession.actualStart).toLocaleString() : '—'}</p>
                    <p><strong>Classroom Ended:</strong> {detailData.classSession.actualEnd ? new Date(detailData.classSession.actualEnd).toLocaleString() : '—'}</p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5">
                    <p className="font-bold uppercase text-[10px] text-slate-400">Teacher Verification</p>
                    <p><strong>Teacher First Join:</strong> {detailData.classSession.teacherFirstJoin ? new Date(detailData.classSession.teacherFirstJoin).toLocaleString() : '—'}</p>
                    <p><strong>Teacher Last Leave:</strong> {detailData.classSession.teacherLastLeave ? new Date(detailData.classSession.teacherLastLeave).toLocaleString() : '—'}</p>
                    <p><strong>Raw Verified Time:</strong> {detailData.classSession.rawTeacherDuration ?? 0} mins (Grace credit: {detailData.classSession.graceCreditMinutes ?? 0} mins)</p>
                    <p><strong>Technical Disconnection:</strong> {detailData.classSession.hadTechnicalDisconnection ? 'Yes' : 'No'}</p>
                  </div>
                </div>

                {/* Teacher Explanation */}
                <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-indigo-600" /> Teacher Explanation
                  </p>
                  {detailData.review?.teacherExplanation ? (
                    <>
                      <p className="text-[11px] font-semibold uppercase text-indigo-600">
                        Category: {String(detailData.review.explanationCategory || 'other').replace(/_/g, ' ')}
                        {detailData.review.technicalIssue ? ' • Technical Issue Flagged' : ''}
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{detailData.review.teacherExplanation}</p>
                      {detailData.review.supportingDetails && (
                        <p className="text-slate-500">Details: {detailData.review.supportingDetails}</p>
                      )}
                    </>
                  ) : (
                    <p className="text-slate-400">Teacher has not submitted an explanation.</p>
                  )}
                </div>

                {detailData.penalty && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-rose-800 dark:text-rose-200">Penalty Recorded: ₹{(detailData.penalty.fineAmount || 0).toLocaleString()}</p>
                      <p className="text-rose-700 dark:text-rose-300">{detailData.penalty.reason}</p>
                    </div>
                    <StatusBadge status={detailData.penalty.status} />
                  </div>
                )}
              </div>
            )}

            {detailTab === 'sessions' && (
              <div className="space-y-3 text-xs">
                <p className="font-bold">Teacher Join / Leave & Reconnection History</p>
                {(detailData.teacherSessions || []).length === 0 ? (
                  <p className="text-slate-400 py-4 text-center">No teacher participant session intervals recorded.</p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {detailData.teacherSessions.map((s) => (
                      <div key={s._id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold">
                            {new Date(s.joinTime).toLocaleTimeString()} → {s.leaveTime ? new Date(s.leaveTime).toLocaleTimeString() : 'Still open'}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Reason: {s.disconnectReason || 'Active'} {s.isTechnicalDisconnect ? '• Technical interruption' : ''}
                          </p>
                        </div>
                        <span className="font-bold text-indigo-600">{s.connectedDuration || 0} mins</span>
                      </div>
                    ))}
                  </div>
                )}

                {detailData.mergedIntervals?.length > 0 && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                    <p className="font-bold text-slate-600 dark:text-slate-300">De-duplicated Intervals Inside Scheduled Window</p>
                    {detailData.mergedIntervals.map((m, idx) => (
                      <p key={idx} className="text-[11px] font-mono">
                        #{idx + 1}: {new Date(m.start).toLocaleTimeString()} – {new Date(m.end).toLocaleTimeString()} ({m.minutes} min)
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {detailTab === 'events' && (
              <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                {(detailData.eventLogs || []).length === 0 ? (
                  <p className="text-slate-400 py-4 text-center">No immutable audit events logged for this session.</p>
                ) : (
                  detailData.eventLogs.map((ev) => (
                    <div key={ev._id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono font-bold text-slate-800 dark:text-slate-200">{ev.eventType}</p>
                        <p className="text-[11px] text-slate-400 truncate">
                          Source: {ev.eventSource} {ev.participantId ? `• Participant: ${ev.participantId}` : ''}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${ev.verified ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                          {ev.verified ? 'Verified' : 'Unverified'}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5">{new Date(ev.eventTimestamp).toLocaleTimeString()}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'decision' && (
              <form onSubmit={handleReviewSubmit} className="space-y-4">
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                  <strong>Super Admin Control Policy:</strong> Shortfall is displayed for review only. Fines are never auto-calculated or automatically deducted — if imposing a fine, you must manually enter and confirm the amount.
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Admin Decision</label>
                  <select
                    value={reviewForm.decision}
                    onChange={(e) => setReviewForm({ ...reviewForm, decision: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {ADMIN_DECISIONS.map((d) => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                </div>

                {reviewForm.decision === 'fine_imposed' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800">
                    <div>
                      <label className="block text-xs font-semibold text-rose-800 dark:text-rose-200 mb-1">
                        Manual Fine Amount (INR ₹) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        placeholder="Enter amount manually"
                        value={reviewForm.fineAmount}
                        onChange={(e) => setReviewForm({ ...reviewForm, fineAmount: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-rose-800 dark:text-rose-200 mb-1">
                        Reason for Penalty *
                      </label>
                      <input
                        required
                        placeholder="Specify reason for fine"
                        value={reviewForm.reason}
                        onChange={(e) => setReviewForm({ ...reviewForm, reason: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold mb-1">Admin Remarks</label>
                  <textarea
                    rows={3}
                    placeholder="Add review notes, guidance, or decision remarks..."
                    value={reviewForm.adminRemarks}
                    onChange={(e) => setReviewForm({ ...reviewForm, adminRemarks: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>

                {detailData.review?.decisionHistory?.length > 0 && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs space-y-1 max-h-32 overflow-y-auto">
                    <p className="font-bold text-slate-500">Previous Decision Audit History</p>
                    {detailData.review.decisionHistory.map((h, i) => (
                      <p key={i} className="text-[11px] text-slate-600 dark:text-slate-300">
                        • <strong>{h.decision}</strong> {h.fineAmount ? `(₹${h.fineAmount})` : ''} — {h.remarks || 'No remarks'} ({new Date(h.decidedAt).toLocaleString()})
                      </p>
                    ))}
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setDetailData(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="px-4 py-2 rounded-xl bg-[#583BFF] text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {submittingReview ? 'Saving...' : 'Confirm Decision'}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

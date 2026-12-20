import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { jsPDF } from 'jspdf';
import api from '../../api/axios';
import { DashboardCard, DataTable, StatCard, StatusBadge, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const AdminReports = () => {
  const { showToast } = useToast();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/reports')
      .then((res) => setReport(res.data))
      .catch((err) => showToast(err.message || 'Failed to load reports', 'error'))
      .finally(() => setLoading(false));
  }, []);

  const exportCSV = () => {
    const rows = report?.batchPerformance || [];
    const header = 'Batch Name,Code,Program,Teachers,Students,Capacity,Attendance Rate %\n';
    const body = rows
      .map((r) => `"${r.batchName}",${r.code},"${r.program}","${r.teachers || ''}",${r.studentsCount},${r.capacity},${r.attendanceRate}`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ruzann-batch-report.csv';
    a.click();
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('RUZANN LMS — Institutional Academic Report', 14, 20);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 28);
    doc.text(
      `Enrollments: ${report?.totalEnrollments || 0} | Courses: ${report?.totalCourses || 0} | Collected: INR ${(report?.paymentSummary?.totalCollected || 0).toLocaleString()}`,
      14,
      36
    );
    let y = 48;
    (report?.batchPerformance || []).forEach((b, idx) => {
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
      doc.text(`${idx + 1}. ${b.batchName} (${b.code}) — ${b.studentsCount}/${b.capacity} students — Attendance: ${b.attendanceRate}%`, 14, y);
      y += 8;
    });
    doc.save('ruzann-report.pdf');
  };

  if (loading) return <LoadingSkeleton rows={4} />;

  const batchCols = [
    { key: 'batchName', header: 'Batch' },
    { key: 'code', header: 'Code', render: (r) => <span className="font-mono text-xs">{r.code}</span> },
    { key: 'program', header: 'Program' },
    { key: 'teachers', header: 'Teachers' },
    { key: 'students', header: 'Enrollment', render: (r) => `${r.studentsCount} / ${r.capacity}` },
    { key: 'attendanceRate', header: 'Attendance', render: (r) => `${r.attendanceRate}%` },
  ];

  const courseCols = [
    { key: 'title', header: 'Course' },
    { key: 'code', header: 'Code', render: (r) => <span className="font-mono text-xs">{r.code}</span> },
    { key: 'category', header: 'Category' },
    { key: 'enrolledCount', header: 'Enrolled' },
    { key: 'avgProgress', header: 'Avg Progress', render: (r) => `${r.avgProgress}%` },
  ];

  const pay = report?.paymentSummary || {};
  const att = report?.attendanceOverview || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg">Reports & Analytics</h2>
          <p className="text-xs text-slate-500">Institutional performance, fee collection, attendance, and exports</p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCSV} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold inline-flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Export CSV
          </button>
          <button onClick={exportPDF} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2">
            <Download className="w-4 h-4" /> Export PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Enrollments" value={report?.totalEnrollments || 0} subtitle={`${report?.totalCourses || 0} active courses`} color="indigo" />
        <StatCard title="Fee Collected" value={`₹${(pay.totalCollected || 0).toLocaleString()}`} subtitle={`₹${(pay.pendingBalance || 0).toLocaleString()} outstanding`} color="emerald" />
        <StatCard title="Submissions" value={report?.totalSubmissions || 0} subtitle={`${report?.totalCertificates || 0} certificates`} color="violet" />
        <StatCard title="Attendance Logs" value={att.totalRecords || 0} subtitle={`${att.present || 0} present • ${att.absent || 0} absent`} color="amber" />
      </div>

      <DashboardCard title="Batch Performance Summary">
        <DataTable columns={batchCols} data={report?.batchPerformance || []} />
      </DashboardCard>

      <DashboardCard title="Course Enrollment & Completion">
        <DataTable columns={courseCols} data={report?.courseStats || []} />
      </DashboardCard>

      {(report?.recentSubmissions || []).length > 0 && (
        <DashboardCard title="Recent Assignment Submissions">
          <div className="space-y-2">
            {report.recentSubmissions.map((s) => (
              <div key={s._id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{s.student?.name} <span className="font-normal text-slate-500">• {s.assignment?.title}</span></p>
                  <p className="text-[11px] text-slate-400">{new Date(s.submittedAt).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  {typeof s.marks === 'number' && <span className="font-bold text-indigo-600">{s.marks}/{s.assignment?.maxMarks || 100}</span>}
                  <StatusBadge status={s.status} />
                </div>
              </div>
            ))}
          </div>
        </DashboardCard>
      )}
    </div>
  );
};

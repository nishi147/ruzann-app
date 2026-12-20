import { useEffect, useState } from 'react';
import { Plus, Award } from 'lucide-react';
import api from '../../api/axios';
import { DataTable, SearchBar, Modal, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const AdminCertificates = () => {
  const { showToast } = useToast();
  const [certificates, setCertificates] = useState([]);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ student: '', course: '', grade: 'A' });

  const load = async () => {
    setLoading(true);
    try {
      const [certRes, stuRes, courseRes] = await Promise.all([
        api.get('/admin/certificates'),
        api.get('/students', { params: { limit: 500 } }),
        api.get('/courses'),
      ]);
      setCertificates(certRes.data.certificates || []);
      setStudents(stuRes.data.students || []);
      setCourses(courseRes.data.courses || []);
    } catch (err) {
      showToast(err.message || 'Failed to load certificates', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleIssue = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/certificates', form);
      showToast('Certificate issued successfully');
      setOpen(false);
      setForm({ student: '', course: '', grade: 'A' });
      load();
    } catch (err) {
      showToast(err.message || 'Failed to issue certificate', 'error');
    }
  };

  const filtered = certificates.filter((c) => {
    if (!search) return true;
    const text = `${c.student?.name || ''} ${c.student?.email || ''} ${c.course?.title || ''} ${c.certificateNumber || ''}`.toLowerCase();
    return text.includes(search.toLowerCase());
  });

  const columns = [
    { key: 'certNo', header: 'Certificate #', render: (r) => <span className="font-mono text-xs font-bold text-indigo-600">{r.certificateNumber}</span> },
    {
      key: 'student',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{r.student?.name || '—'}</p>
          <p className="text-xs text-slate-400">{r.student?.email || ''}</p>
        </div>
      ),
    },
    { key: 'course', header: 'Course', render: (r) => r.course?.title || '—' },
    { key: 'grade', header: 'Grade', render: (r) => <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">{r.grade || 'A'}</span> },
    { key: 'issuedAt', header: 'Issued On', render: (r) => new Date(r.issuedAt).toLocaleDateString() },
    { key: 'issuedBy', header: 'Issued By', render: (r) => r.issuedBy?.name || 'Admin' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg flex items-center gap-2">
            <Award className="w-5 h-5 text-indigo-600" /> Certificates Management
          </h2>
          <p className="text-xs text-slate-500">Inspect issued certificates and award new course completion certificates</p>
        </div>
        <button onClick={() => setOpen(true)} className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0">
          <Plus className="w-4 h-4" /> Issue Certificate
        </button>
      </div>

      <SearchBar value={search} onChange={setSearch} placeholder="Search by student, course, or certificate ID..." className="max-w-md" />

      {loading ? <LoadingSkeleton rows={4} /> : <DataTable columns={columns} data={filtered} />}

      <Modal open={open} onClose={() => setOpen(false)} title="Issue Course Certificate">
        <form onSubmit={handleIssue} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Student</label>
            <select required value={form.student} onChange={(e) => setForm({ ...form, student: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Select Student</option>
              {students.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.email})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Course</label>
            <select required value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.title} ({c.code})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Grade / Distinction</label>
            <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              {['A+', 'A', 'B+', 'B', 'C', 'Pass'].map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Issue Certificate</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

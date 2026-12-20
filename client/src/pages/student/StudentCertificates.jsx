import { useEffect, useState } from 'react';
import { Award, Download } from 'lucide-react';
import { jsPDF } from 'jspdf';
import api from '../../api/axios';
import { DashboardCard, LoadingSkeleton, EmptyState } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

export const StudentCertificates = () => {
  const { user } = useAuth();
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/certificates').then((res) => setCerts(res.data.certificates || [])).finally(() => setLoading(false));
  }, []);

  const downloadPDF = (cert) => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setDrawColor(79, 70, 229);
    doc.setLineWidth(3);
    doc.rect(10, 10, 277, 190);
    doc.setFontSize(14);
    doc.text('RUZANN LEARNING MANAGEMENT SYSTEM', 148, 35, { align: 'center' });
    doc.setFontSize(30);
    doc.text('CERTIFICATE OF COMPLETION', 148, 60, { align: 'center' });
    doc.setFontSize(14);
    doc.text('This is proudly awarded to', 148, 85, { align: 'center' });
    doc.setFontSize(24);
    doc.text(user?.name || cert.student?.name || 'Student', 148, 105, { align: 'center' });
    doc.setFontSize(13);
    doc.text(`For successfully completing the course "${cert.course?.title}" with Grade ${cert.grade}`, 148, 128, { align: 'center' });
    doc.setFontSize(10);
    doc.text(`Certificate No: ${cert.certificateNumber}   •   Issued: ${new Date(cert.issuedAt).toLocaleDateString()}`, 148, 165, { align: 'center' });
    doc.save(`${cert.certificateNumber}.pdf`);
  };

  if (loading) return <LoadingSkeleton rows={3} />;
  if (!certs.length) return <EmptyState icon={Award} title="No certificates yet" description="Complete your enrolled courses to earn verified certificates." />;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {certs.map((c) => (
        <DashboardCard key={c._id}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base">{c.course?.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">Certificate #{c.certificateNumber} • Grade: <strong>{c.grade}</strong></p>
                <p className="text-xs text-slate-400 mt-1">Issued {new Date(c.issuedAt).toLocaleDateString()}</p>
              </div>
            </div>
            <button
              onClick={() => downloadPDF(c)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> PDF
            </button>
          </div>
        </DashboardCard>
      ))}
    </div>
  );
};

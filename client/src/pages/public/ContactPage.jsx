import { useState } from 'react';
import { Mail, Phone, MapPin, Send } from 'lucide-react';
import api from '../../api/axios';
import { useToast } from '../../context/ToastContext';

export const ContactPage = () => {
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const { data } = await api.post('/auth/contact', form);
      showToast(data.message || 'Inquiry sent!');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="py-16 max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-12">
      <div className="space-y-5">
        <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">Get in Touch</span>
        <h1 className="font-display text-4xl font-extrabold text-slate-900">Contact RUZANN</h1>
        <p className="text-slate-600">Have questions about our programs, batches, or admissions? Send us a message.</p>
        <div className="space-y-3 pt-2 text-sm text-slate-700">
          <p className="flex items-center gap-3"><Mail className="w-4 h-4 text-indigo-600" /> hello@ruzann.com</p>
          <p className="flex items-center gap-3"><Phone className="w-4 h-4 text-indigo-600" /> +91 98765 43210</p>
          <p className="flex items-center gap-3"><MapPin className="w-4 h-4 text-indigo-600" /> Bengaluru, India</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 p-6 sm:p-8 bg-white shadow-sm space-y-4">
        <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-4 py-3 text-sm rounded-xl bg-slate-50 border border-slate-200" />
        <input type="email" required placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-4 py-3 text-sm rounded-xl bg-slate-50 border border-slate-200" />
        <input placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full px-4 py-3 text-sm rounded-xl bg-slate-50 border border-slate-200" />
        <textarea required rows={4} placeholder="Your Message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-4 py-3 text-sm rounded-xl bg-slate-50 border border-slate-200" />
        <button type="submit" disabled={sending} className="w-full py-3 rounded-xl bg-indigo-600 text-white text-sm font-bold inline-flex items-center justify-center gap-2">
          <Send className="w-4 h-4" /> {sending ? 'Sending...' : 'Send Message'}
        </button>
      </form>
    </div>
  );
};

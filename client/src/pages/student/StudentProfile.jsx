import { useState } from 'react';
import { Save, Camera, User, Mail, Phone, Calendar, MapPin, Hash, BookOpen, Award, MessageCircle } from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardCard } from '../../components/ui';

export const StudentProfile = () => {
  const { user, profile, setUser, setProfile } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [dateOfBirth, setDateOfBirth] = useState(profile?.dateOfBirth ? profile.dateOfBirth.slice(0, 10) : '');
  const [address, setAddress] = useState(profile?.address || '');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [waOptIn, setWaOptIn] = useState(user?.whatsappOptIn !== false);
  const [waPrefs, setWaPrefs] = useState({
    classes: user?.whatsappPreferences?.classes !== false,
    assignments: user?.whatsappPreferences?.assignments !== false,
    announcements: user?.whatsappPreferences?.announcements !== false,
  });
  const [savingWa, setSavingWa] = useState(false);

  const saveWhatsappPrefs = async (nextOptIn, nextPrefs) => {
    setWaOptIn(nextOptIn);
    setWaPrefs(nextPrefs);
    setSavingWa(true);
    try {
      const { data } = await api.put('/whatsapp/preferences', {
        whatsappOptIn: nextOptIn,
        whatsappPreferences: nextPrefs,
      });
      setUser(data.user);
      showToast('WhatsApp preferences updated');
    } catch (err) {
      showToast(err.message || 'Failed to update WhatsApp preferences', 'error');
    } finally {
      setSavingWa(false);
    }
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', name);
      fd.append('phone', phone);
      if (dateOfBirth) fd.append('dateOfBirth', dateOfBirth);
      fd.append('address', address);
      if (avatarFile) fd.append('avatar', avatarFile);
      const { data } = await api.put('/students/me/profile', fd);
      setUser(data.user);
      setProfile(data.profile);
      showToast('Profile updated successfully');
      setAvatarFile(null);
      setAvatarPreview(null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const displayAvatar = avatarPreview || user?.avatar;

  return (
    <div className="space-y-5">
      {/* Mobile profile header */}
      <div className="lg:hidden">
        <div className="rounded-3xl bg-gradient-to-r from-[#583BFF] to-indigo-600 p-6 text-white relative overflow-hidden">
          <div className="absolute inset-0 bg-white/5 backdrop-blur-3xl" />
          <div className="relative flex flex-col items-center text-center">
            <div className="relative mb-3">
              <div className="w-24 h-24 rounded-3xl bg-white/20 backdrop-blur text-white font-display font-bold text-4xl flex items-center justify-center overflow-hidden border-2 border-white/30">
                {displayAvatar ? (
                  <img src={displayAvatar} alt={user?.name} className="w-full h-full object-cover" />
                ) : (
                  user?.name?.charAt(0)
                )}
              </div>
              <label className="absolute -bottom-2 -right-2 p-2 rounded-xl bg-white shadow-lg cursor-pointer">
                <Camera className="w-4 h-4 text-[#583BFF]" />
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
              </label>
            </div>
            <h2 className="font-display font-extrabold text-xl">{user?.name}</h2>
            <p className="text-sm opacity-80">{user?.email}</p>
            <div className="mt-3 flex gap-4 text-center">
              <div>
                <p className="font-bold text-lg">{profile?.studentId || '—'}</p>
                <p className="text-xs opacity-70">Student ID</p>
              </div>
              <div className="w-px bg-white/20" />
              <div>
                <p className="font-bold text-lg">{profile?.batch?.name || '—'}</p>
                <p className="text-xs opacity-70">Batch</p>
              </div>
            </div>
          </div>
        </div>

        {/* Academic Info Card */}
        <div className="mt-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-4 space-y-3">
          <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white">Academic Info</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: Hash, label: 'Student ID', value: profile?.studentId },
              { icon: BookOpen, label: 'Program', value: profile?.program?.name },
              { icon: Award, label: 'Batch', value: profile?.batch?.name },
              { icon: Calendar, label: 'Enrolled', value: profile?.enrollmentDate ? new Date(profile.enrollmentDate).toLocaleDateString() : '—' },
            ].map((item) => (
              <div key={item.label} className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F6F4FF] dark:bg-indigo-950/30">
                <item.icon className="w-4 h-4 text-[#583BFF] mt-0.5 shrink-0" />
                <div>
                  <p className="text-[10px] text-slate-500">{item.label}</p>
                  <p className="text-xs font-bold text-[#101828] dark:text-white">{item.value || '—'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* WhatsApp Preferences */}
        <div className="mt-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-[#583BFF]" /> WhatsApp Notifications
            </h3>
            {savingWa && <span className="text-[11px] text-slate-400">Saving…</span>}
          </div>
          <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#F6F4FF] dark:bg-indigo-950/30 text-xs font-semibold cursor-pointer">
            <span>Receive WhatsApp Alerts</span>
            <input type="checkbox" checked={waOptIn} onChange={(e) => saveWhatsappPrefs(e.target.checked, waPrefs)} />
          </label>
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            {[
              { key: 'classes', label: 'Classes' },
              { key: 'assignments', label: 'Tasks' },
              { key: 'announcements', label: 'Updates' },
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-1.5 p-2 rounded-xl border border-[#E4E7EC] dark:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!waOptIn}
                  checked={waPrefs[item.key]}
                  onChange={(e) => saveWhatsappPrefs(waOptIn, { ...waPrefs, [item.key]: e.target.checked })}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Edit Form */}
        <div className="mt-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-4">
          <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white mb-4">Edit Profile</h3>
          <form onSubmit={handleSave} className="space-y-3">
            {[
              { icon: User, label: 'Full Name', value: name, onChange: setName, type: 'text', required: true },
              { icon: Mail, label: 'Email (Read-Only)', value: user?.email || '', disabled: true, type: 'email' },
              { icon: Phone, label: 'Phone Number', value: phone, onChange: setPhone, type: 'tel' },
              { icon: Calendar, label: 'Date of Birth', value: dateOfBirth, onChange: setDateOfBirth, type: 'date' },
            ].map((field) => (
              <div key={field.label}>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                  <field.icon className="w-3.5 h-3.5" /> {field.label}
                </label>
                <input
                  type={field.type}
                  required={field.required}
                  disabled={field.disabled}
                  value={field.value}
                  onChange={field.onChange ? (e) => field.onChange(e.target.value) : undefined}
                  className={`w-full px-3 py-2.5 text-sm rounded-xl border border-[#E4E7EC] dark:border-slate-700 ${
                    field.disabled ? 'bg-slate-100 dark:bg-slate-800/50 text-slate-400' : 'bg-white dark:bg-slate-800'
                  }`}
                />
              </div>
            ))}
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> Address
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#E4E7EC] dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl bg-[#583BFF] text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </form>
        </div>
      </div>

      {/* Desktop layout (original) */}
      <div className="hidden lg:grid grid-cols-1 lg:grid-cols-3 gap-6">
        <DashboardCard title="Academic Identity" subtitle="Managed by RUZANN Administration">
          <div className="flex flex-col items-center text-center py-4 space-y-3">
            <div className="relative">
              <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-[#583BFF] to-indigo-600 text-white font-display font-bold text-3xl flex items-center justify-center overflow-hidden">
                {displayAvatar ? <img src={displayAvatar} alt={user?.name} className="w-full h-full object-cover" /> : user?.name?.charAt(0)}
              </div>
              <label className="absolute -bottom-2 -right-2 p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow cursor-pointer">
                <Camera className="w-4 h-4 text-[#583BFF]" />
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
              </label>
            </div>
            <div>
              <h3 className="font-display font-bold text-lg">{user?.name}</h3>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>
            <div className="w-full pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-left">
              <div className="flex justify-between"><span className="text-slate-500">Student ID</span><span className="font-mono font-bold">{profile?.studentId || '—'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Program</span><span className="font-semibold">{profile?.program?.name || '—'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Batch</span><span className="font-semibold">{profile?.batch?.name || '—'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Enrolled On</span><span className="font-semibold">{profile?.enrollmentDate ? new Date(profile.enrollmentDate).toLocaleDateString() : '—'}</span></div>
            </div>
          </div>
        </DashboardCard>

        <DashboardCard title="Personal Information" subtitle="Update your permitted contact details" className="lg:col-span-2">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Full Name</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email (Read-Only)</label>
                <input disabled value={user?.email || ''} className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/50 text-slate-500" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Phone Number</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Date of Birth</label>
                <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Address</label>
              <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-[#583BFF] text-white text-sm font-semibold inline-flex items-center gap-2">
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display font-bold text-sm flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-[#583BFF]" /> WhatsApp Notification Preferences
              </h4>
              {savingWa && <span className="text-xs text-slate-400">Saving...</span>}
            </div>
            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold cursor-pointer">
              <span>Enable WhatsApp class, assignment & portal alerts</span>
              <input type="checkbox" checked={waOptIn} onChange={(e) => saveWhatsappPrefs(e.target.checked, waPrefs)} />
            </label>
            <div className="grid grid-cols-3 gap-3 text-xs">
              {[
                { key: 'classes', label: 'Class & Live Links' },
                { key: 'assignments', label: 'Assignments & Grades' },
                { key: 'announcements', label: 'Announcements' },
              ].map((item) => (
                <label key={item.key} className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!waOptIn}
                    checked={waPrefs[item.key]}
                    onChange={(e) => saveWhatsappPrefs(waOptIn, { ...waPrefs, [item.key]: e.target.checked })}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        </DashboardCard>
      </div>
    </div>
  );
};

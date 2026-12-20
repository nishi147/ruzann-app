import { useState } from 'react';
import { Save, Camera, User, Mail, Phone, BookOpen, Users } from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DashboardCard } from '../../components/ui';

export const TeacherProfile = () => {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [saving, setSaving] = useState(false);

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
      fd.append('bio', bio);
      if (avatarFile) fd.append('avatar', avatarFile);
      const { data } = await api.put('/auth/me', fd);
      setUser(data.user);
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
      {/* Mobile */}
      <div className="lg:hidden">
        <div className="rounded-3xl bg-gradient-to-r from-[#583BFF] to-indigo-600 p-6 text-white">
          <div className="flex flex-col items-center text-center">
            <div className="relative mb-3">
              <div className="w-24 h-24 rounded-3xl bg-white/20 backdrop-blur text-white font-display font-bold text-4xl flex items-center justify-center overflow-hidden border-2 border-white/30">
                {displayAvatar ? <img src={displayAvatar} alt={user?.name} className="w-full h-full object-cover" /> : user?.name?.charAt(0)}
              </div>
              <label className="absolute -bottom-2 -right-2 p-2 rounded-xl bg-white shadow-lg cursor-pointer">
                <Camera className="w-4 h-4 text-[#583BFF]" />
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
              </label>
            </div>
            <h2 className="font-display font-extrabold text-xl">{user?.name}</h2>
            <p className="text-sm opacity-80">{user?.email}</p>
            <span className="mt-2 px-3 py-1 rounded-full bg-white/20 text-xs font-bold">Teacher</span>
          </div>
        </div>

        <div className="mt-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-4 space-y-3">
          <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white">Profile Details</h3>
          <form onSubmit={handleSave} className="space-y-3">
            {[
              { icon: User, label: 'Full Name', value: name, onChange: setName, type: 'text', required: true },
              { icon: Mail, label: 'Email (Read-Only)', value: user?.email || '', disabled: true, type: 'email' },
              { icon: Phone, label: 'Phone Number', value: phone, onChange: setPhone, type: 'tel' },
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
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">Bio / About</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Write a short bio about yourself..."
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#E4E7EC] dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <button type="submit" disabled={saving} className="w-full py-3 rounded-xl bg-[#583BFF] text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60">
              <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </form>
        </div>
      </div>

      {/* Desktop */}
      <div className="hidden lg:grid grid-cols-1 lg:grid-cols-3 gap-6">
        <DashboardCard title="Teacher Identity">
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
            <span className="px-3 py-1 rounded-full bg-[#F6F4FF] text-[#583BFF] text-xs font-bold">Faculty Member</span>
          </div>
        </DashboardCard>

        <DashboardCard title="Edit Profile" subtitle="Update your teaching profile" className="lg:col-span-2">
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
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Bio / About</label>
              <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Short bio..." className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-[#583BFF] text-white text-sm font-semibold inline-flex items-center gap-2">
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </DashboardCard>
      </div>
    </div>
  );
};

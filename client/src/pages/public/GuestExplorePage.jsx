import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, BookOpen, Clock, BarChart2, LogIn, Filter } from 'lucide-react';
import api from '../../api/axios';

const levelColor = {
  beginner:     'bg-green-100 text-green-700',
  intermediate: 'bg-amber-100 text-amber-700',
  advanced:     'bg-red-100 text-red-700',
};

const programColors = [
  'from-blue-500 to-indigo-600',
  'from-violet-500 to-purple-600',
  'from-purple-600 to-pink-500',
];

const defaultCourses = [
  { _id: '1', title: 'Mathematics Foundations', code: 'MTH101', description: 'Master core concepts in algebra, geometry and arithmetic.', level: 'beginner', duration: '12 weeks', program: { title: 'Foundation' } },
  { _id: '2', title: 'Science Essentials', code: 'SCI101', description: 'Physics, Chemistry and Biology basics through experiments.', level: 'beginner', duration: '12 weeks', program: { title: 'Foundation' } },
  { _id: '3', title: 'Advanced Mathematics', code: 'MTH301', description: 'Calculus, trigonometry, and competitive math preparation.', level: 'advanced', duration: '16 weeks', program: { title: 'Future Ready' } },
  { _id: '4', title: 'Physics for Boards', code: 'PHY201', description: 'Complete board exam preparation with live doubt-solving.', level: 'intermediate', duration: '14 weeks', program: { title: 'Skill Builder' } },
  { _id: '5', title: 'Computer Science Basics', code: 'CS101', description: 'Programming fundamentals, algorithms, and logic building.', level: 'beginner', duration: '10 weeks', program: { title: 'Foundation' } },
  { _id: '6', title: 'Chemistry Mastery', code: 'CHE301', description: 'Organic, inorganic, and physical chemistry for board and JEE.', level: 'advanced', duration: '16 weeks', program: { title: 'Future Ready' } },
];

export function GuestExplorePage() {
  const navigate = useNavigate();
  const [courses, setCourses]       = useState(defaultCourses);
  const [programs, setPrograms]     = useState([]);
  const [activeTab, setActiveTab]   = useState('All');
  const [query, setQuery]           = useState('');
  const [loading, setLoading]       = useState(true);

  useEffect(() => {
    api.get('/auth/public-data')
      .then(res => {
        if (res.data?.courses?.length)  setCourses(res.data.courses);
        if (res.data?.programs?.length) setPrograms(res.data.programs);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const tabs = ['All', ...programs.slice(0, 4).map(p => p.title)];

  const filtered = courses.filter(c => {
    const matchTab = activeTab === 'All' || (c.program?.title || '').toLowerCase() === activeTab.toLowerCase();
    const matchQ   = !query || (c.title + c.code + (c.description || '')).toLowerCase().includes(query.toLowerCase());
    return matchTab && matchQ;
  });

  return (
    <div className="min-h-screen bg-[#F8F7FF] pb-6">
      <div className="max-w-2xl mx-auto lg:max-w-5xl px-4 pt-4 space-y-5">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display font-extrabold text-[20px] text-[#101828]">Explore Courses</h1>
          <p className="text-sm text-slate-500 mt-0.5">Browse all available learning content.</p>
        </motion.div>

        {/* Search */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.07 }}
          className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search courses…"
            className="w-full bg-white border border-[#E4E7EC] rounded-xl pl-9 pr-4 py-2.5 text-sm text-[#101828] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#583BFF]/30 shadow-sm"
          />
        </motion.div>

        {/* Program filter tabs */}
        {programs.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide" style={{ scrollbarWidth: 'none' }}>
            {tabs.map(t => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                className={`flex-shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  activeTab === t
                    ? 'bg-[#583BFF] text-white shadow-sm shadow-[#583BFF]/30'
                    : 'bg-white border border-[#E4E7EC] text-slate-600'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}

        {/* Login banner */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          onClick={() => navigate('/login')}
          className="flex items-center gap-3 bg-gradient-to-r from-[#583BFF] to-[#7C3AED] rounded-2xl px-4 py-3 cursor-pointer active:scale-[0.98] transition-transform"
        >
          <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <LogIn className="w-4 h-4 text-white" />
          </div>
          <div className="flex-1">
            <p className="text-white font-semibold text-sm">Login to enroll in any course</p>
            <p className="text-white/70 text-xs">Access your personalised student dashboard</p>
          </div>
          <span className="text-white/80 text-xs font-semibold shrink-0">Login →</span>
        </motion.div>

        {/* Course grid */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-[#E4E7EC] h-40 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 text-sm">No courses found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map((c, i) => (
              <motion.div
                key={c._id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="bg-white rounded-2xl border border-[#E4E7EC] shadow-sm overflow-hidden cursor-pointer active:scale-[0.97] transition-transform"
                onClick={() => navigate('/login')}
              >
                {/* Card header gradient */}
                <div className={`h-16 bg-gradient-to-br ${programColors[i % 3]} flex items-center justify-center`}>
                  <BookOpen className="w-7 h-7 text-white/80" />
                </div>
                <div className="p-3">
                  <p className="font-display font-bold text-[12px] text-[#101828] leading-snug line-clamp-2 mb-1">{c.title}</p>
                  {c.code && <p className="text-[10px] text-slate-400 font-medium mb-1.5">{c.code}</p>}
                  <div className="flex flex-wrap gap-1.5">
                    {c.level && (
                      <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full capitalize ${levelColor[c.level] || 'bg-slate-100 text-slate-600'}`}>
                        {c.level}
                      </span>
                    )}
                    {c.duration && (
                      <span className="flex items-center gap-0.5 text-[9px] text-slate-500">
                        <Clock className="w-2.5 h-2.5" /> {c.duration}
                      </span>
                    )}
                  </div>
                  <button className="mt-2 w-full bg-[#583BFF]/10 text-[#583BFF] text-[11px] font-semibold py-1.5 rounded-lg active:bg-[#583BFF]/20 transition-colors">
                    Login to Enroll
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

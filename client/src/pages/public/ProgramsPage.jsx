import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight, GraduationCap, Users, Calendar, ArrowRight } from 'lucide-react';
import api from '../../api/axios';

const programMeta = [
  {
    emoji: '🏫',
    gradient: 'from-blue-500 to-indigo-600',
    iconBg: 'bg-blue-100 text-blue-600',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    emoji: '📐',
    gradient: 'from-violet-500 to-purple-600',
    iconBg: 'bg-violet-100 text-violet-600',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  {
    emoji: '🚀',
    gradient: 'from-purple-600 to-pink-500',
    iconBg: 'bg-purple-100 text-purple-600',
    badge: 'bg-purple-50 text-purple-700 border-purple-200',
  },
];

const defaultPrograms = [
  {
    title: 'Foundation',
    gradeRange: 'Classes 6–8',
    description: 'Build rock-solid conceptual clarity in Mathematics, Science, and Logical Reasoning through interactive guided lessons.',
    features: ['Core Mathematics', 'Science Fundamentals', 'Logical Reasoning', 'English Communication'],
  },
  {
    title: 'Skill Builder',
    gradeRange: 'Classes 9–10',
    description: 'Develop advanced skills in STEM subjects with practical problem-solving and board exam preparation.',
    features: ['Advanced Mathematics', 'Physics & Chemistry', 'Board Exam Prep', 'Competitive Foundation'],
  },
  {
    title: 'Future Ready',
    gradeRange: 'Classes 11–12',
    description: 'Specialised streams for science, commerce, and arts with focused competitive exam preparation.',
    features: ['JEE / NEET Prep', 'Commerce & Accountancy', 'Arts & Humanities', 'Mock Tests & Analytics'],
  },
];

export function ProgramsPage() {
  const navigate = useNavigate();
  const [programs, setPrograms] = useState(defaultPrograms);
  const [batches, setBatches] = useState([]);

  useEffect(() => {
    api.get('/auth/public-data')
      .then(res => {
        if (res.data?.programs?.length) {
          setPrograms(res.data.programs.map((p, i) => ({
            ...defaultPrograms[i] || {},
            ...p,
          })));
        }
        if (res.data?.batches?.length) setBatches(res.data.batches.slice(0, 6));
      })
      .catch(() => { });
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F7FF] pb-6">
      <div className="max-w-2xl mx-auto lg:max-w-5xl px-4 pt-4 space-y-6">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <span className="inline-block text-xs font-semibold text-[#583BFF] bg-[#583BFF]/10 px-3 py-1 rounded-full mb-2">Academic Programs</span>
          <h1 className="font-display font-extrabold text-[20px] text-[#101828] leading-snug">
            Choose Your Learning Path
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Three structured programs designed for every stage of your academic journey.
          </p>
        </motion.div>

        {/* Program Cards */}
        <div className="space-y-4">
          {programs.map((p, i) => {
            const meta = programMeta[i % 3];
            return (
              <motion.div
                key={p._id || i}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className="bg-white rounded-2xl border border-[#E4E7EC] shadow-sm overflow-hidden"
              >
                <div className={`h-2 bg-gradient-to-r ${meta.gradient}`} />
                <div className="p-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${meta.gradient} flex items-center justify-center text-2xl shrink-0`}>
                      {meta.emoji}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-display font-bold text-[16px] text-[#101828]">{p.title}</h2>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.badge}`}>
                          {p.gradeRange || p.level || ''}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{p.description}</p>
                    </div>
                  </div>

                  {p.features?.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-1.5">
                      {p.features.map(f => (
                        <div key={f} className="flex items-center gap-1.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#583BFF] shrink-0" />
                          <span className="text-[11px] text-slate-600">{f}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={() => navigate('/register')}
                    className={`mt-4 w-full bg-gradient-to-r ${meta.gradient} text-white font-display font-bold text-sm py-2.5 rounded-xl flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform`}
                  >
                    Enroll Now <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Active Batches */}
        {batches.length > 0 && (
          <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <h2 className="font-display font-bold text-[15px] text-[#101828] mb-3">Active Batches</h2>
            <div className="space-y-2.5">
              {batches.map((b, i) => (
                <div key={b._id || i} className="bg-white rounded-xl border border-[#E4E7EC] p-3.5 flex items-center gap-3 shadow-sm">
                  <div className="w-9 h-9 rounded-xl bg-[#583BFF]/10 flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4 text-[#583BFF]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-[#101828] truncate">{b.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {b.program?.title && `${b.program.title} · `}{b.academicYear || ''}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </div>
              ))}
            </div>
          </motion.section>
        )}

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="rounded-2xl bg-gradient-to-br from-[#583BFF] to-[#7C3AED] p-5"
        >
          <p className="font-display font-extrabold text-white text-lg">Not sure which program?</p>
          <p className="text-white/75 text-sm mt-1 mb-4">Create a free account and our counsellors will help you choose.</p>
          <button
            onClick={() => navigate('/register')}
            className="bg-white text-[#583BFF] font-display font-bold text-sm px-6 py-2.5 rounded-xl active:scale-[0.98] transition-transform"
          >
            Get Started Free
          </button>
        </motion.div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  Video,
  FileText,
  ClipboardList,
  Dumbbell,
  Award,
  Layers,
  Info,
  ArrowRight,
  ChevronRight,
  Users,
  Star,
  CheckCircle,
} from 'lucide-react';
import api from '../../api/axios';

/* ─── Illustrations (inline SVG) ─────────────────────────── */
const GraduationIllustration = () => (
  <svg viewBox="0 0 120 96" className="w-24 h-20 shrink-0 drop-shadow-md" fill="none" aria-hidden="true">
    <path d="M84 14L108 23L84 32L60 23L84 14Z" fill="#312E81" />
    <path d="M68 26V36C68 39 75 42 84 42C93 42 100 39 100 36V26" fill="#4338CA" />
    <path d="M104 24V37" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
    <circle cx="104" cy="39" r="2.2" fill="#FBBF24" />
    <rect x="20" y="24" width="64" height="42" rx="6" fill="#1E1B4B" stroke="#C7D2FE" strokeWidth="2" />
    <rect x="25" y="29" width="54" height="32" rx="3" fill="#6366F1" />
    <circle cx="52" cy="45" r="9" fill="white" fillOpacity="0.95" />
    <path d="M49.5 41L56.5 45L49.5 49V41Z" fill="#583BFF" />
    <path d="M10 66H94L98 73C98 74.7 96.7 76 95 76H9C7.3 76 6 74.7 6 73L10 66Z" fill="#E0E7FF" />
    <rect x="42" y="68" width="20" height="3" rx="1.5" fill="#A5B4FC" />
  </svg>
);

const CalendarIllustration = () => (
  <svg viewBox="0 0 120 96" className="w-24 h-20 shrink-0 drop-shadow-md" fill="none" aria-hidden="true">
    <rect x="8" y="20" width="104" height="68" rx="10" fill="#1E1B4B" stroke="#C7D2FE" strokeWidth="2" />
    <rect x="8" y="20" width="104" height="24" rx="10" fill="#4338CA" />
    <rect x="8" y="34" width="104" height="10" fill="#4338CA" />
    <circle cx="30" cy="17" r="5" fill="#C7D2FE" />
    <circle cx="90" cy="17" r="5" fill="#C7D2FE" />
    {[0,1,2,3,4,5,6].map(i => (
      <rect key={i} x={16 + i*15} y="52" width="10" height="10" rx="3" fill={i===2?"#FBBF24":"#312E81"} />
    ))}
    {[0,1,2,3,4,5,6].map(i => (
      <rect key={i} x={16 + i*15} y="68" width="10" height="10" rx="3" fill={i===4?"#A78BFA":"#312E81"} />
    ))}
  </svg>
);

const RocketIllustration = () => (
  <svg viewBox="0 0 120 96" className="w-24 h-20 shrink-0 drop-shadow-md" fill="none" aria-hidden="true">
    <ellipse cx="60" cy="80" rx="30" ry="6" fill="#312E81" fillOpacity="0.4" />
    <path d="M60 10C60 10 85 30 85 55C85 70 73 80 60 80C47 80 35 70 35 55C35 30 60 10 60 10Z" fill="#4338CA" />
    <path d="M60 10C60 10 72 30 72 55C72 70 66 80 60 80C54 80 48 70 48 55C48 30 60 10 60 10Z" fill="#6366F1" />
    <circle cx="60" cy="45" r="10" fill="#E0E7FF" />
    <circle cx="60" cy="45" r="6" fill="#583BFF" />
    <path d="M42 65L28 72L35 58" fill="#FBBF24" />
    <path d="M78 65L92 72L85 58" fill="#FBBF24" />
    <circle cx="38" cy="35" r="3" fill="#C7D2FE" fillOpacity="0.7" />
    <circle cx="82" cy="40" r="2" fill="#C7D2FE" fillOpacity="0.7" />
  </svg>
);

const SkillsIllustration = () => (
  <svg viewBox="0 0 120 96" className="w-24 h-20 shrink-0 drop-shadow-md" fill="none" aria-hidden="true">
    <rect x="10" y="20" width="100" height="60" rx="8" fill="#1E1B4B" stroke="#C7D2FE" strokeWidth="2" />
    <rect x="18" y="30" width="40" height="6" rx="3" fill="#583BFF" />
    <rect x="18" y="42" width="30" height="4" rx="2" fill="#4338CA" />
    <rect x="18" y="52" width="35" height="4" rx="2" fill="#4338CA" />
    <rect x="18" y="62" width="25" height="4" rx="2" fill="#4338CA" />
    <circle cx="84" cy="50" r="22" fill="#312E81" />
    <path d="M73 50L80 57L95 43" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ─── Guest Carousel ─────────────────────────── */
const guestSlides = [
  {
    title: 'Discover AI Learning',
    subtitle: 'Build real-world skills with expert guidance.',
    cta: 'Explore Courses',
    path: '/explore',
    gradient: 'from-[#583BFF] via-[#6741FF] to-[#7C3AED]',
    Illustration: GraduationIllustration,
  },
  {
    title: 'Explore Our Programs',
    subtitle: 'Foundation to Future Ready pathways.',
    cta: 'View Programs',
    path: '/programs',
    gradient: 'from-[#6D28D9] via-[#7C3AED] to-[#4F46E5]',
    Illustration: CalendarIllustration,
  },
  {
    title: 'Build Real‑World Skills',
    subtitle: 'Hands-on assignments and live project classes.',
    cta: 'Get Started',
    path: '/register',
    gradient: 'from-[#4338CA] via-[#583BFF] to-[#6D28D9]',
    Illustration: RocketIllustration,
  },
  {
    title: 'Learn With Expert Teachers',
    subtitle: 'Live classes, recordings and instant doubt support.',
    cta: 'Join Now',
    path: '/register',
    gradient: 'from-[#5B21B6] via-[#6D28D9] to-[#4338CA]',
    Illustration: SkillsIllustration,
  },
];

function GuestCarousel({ onNavigate }) {
  const [active, setActive] = useState(0);
  const scrollRef = useRef(null);
  const navigate = useNavigate();

  const scrollTo = (i) => {
    setActive(i);
    scrollRef.current?.children[i]?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setActive((prev) => {
        const next = (prev + 1) % guestSlides.length;
        scrollRef.current?.children[next]?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
        return next;
      });
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 scrollbar-hide"
        style={{ scrollbarWidth: 'none' }}
        onScroll={(e) => {
          const idx = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth);
          if (idx !== active) setActive(idx);
        }}
      >
        {guestSlides.map((s, i) => {
          const { Illustration } = s;
          return (
            <div
              key={i}
              className={`flex-shrink-0 w-[88vw] max-w-sm snap-start rounded-2xl bg-gradient-to-br ${s.gradient} p-4 flex items-center justify-between gap-2 cursor-pointer select-none`}
              onClick={() => navigate(s.path)}
            >
              <div className="flex-1 min-w-0">
                <p className="text-white font-display font-bold text-[17px] leading-snug mb-1">{s.title}</p>
                <p className="text-white/75 text-xs leading-snug mb-3">{s.subtitle}</p>
                <button
                  className="inline-flex items-center gap-1.5 bg-white/20 hover:bg-white/30 active:bg-white/15 text-white text-xs font-semibold px-3 py-1.5 rounded-full transition-colors"
                  onClick={(e) => { e.stopPropagation(); navigate(s.path); }}
                >
                  {s.cta} <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <Illustration />
            </div>
          );
        })}
      </div>
      {/* Pagination dots */}
      <div className="flex justify-center gap-1.5 mt-2">
        {guestSlides.map((_, i) => (
          <button
            key={i}
            onClick={() => scrollTo(i)}
            className={`rounded-full transition-all ${i === active ? 'w-5 h-1.5 bg-[#583BFF]' : 'w-1.5 h-1.5 bg-[#583BFF]/30'}`}
          />
        ))}
      </div>
    </div>
  );
}

/* ─── Program Cards ───────────────────────────────────── */
const programIcons = {
  foundation: '🏫',
  'skill builder': '📐',
  'future ready': '🚀',
};
const programColors = [
  'from-blue-500 to-indigo-600',
  'from-violet-500 to-purple-600',
  'from-purple-600 to-pink-500',
];
const defaultPrograms = [
  { title: 'Foundation', gradeRange: 'Classes 6–8', description: 'Build rock-solid conceptual clarity in Mathematics, Science, and Logical Reasoning.' },
  { title: 'Skill Builder', gradeRange: 'Classes 9–10', description: 'Develop advanced skills in STEM subjects with practical problem-solving.' },
  { title: 'Future Ready', gradeRange: 'Classes 11–12', description: 'Specialised streams for science, commerce and arts with competitive exam prep.' },
];

/* ─── Shortcut Grid ───────────────────────────────────── */
const shortcuts = [
  { icon: BookOpen,       label: 'Courses',       path: '/explore',   color: 'bg-violet-100 text-violet-600', auth: false },
  { icon: Video,          label: 'Live Classes',   path: '/login',     color: 'bg-blue-100 text-blue-600',    auth: true  },
  { icon: FileText,       label: 'Study Materials',path: '/login',     color: 'bg-sky-100 text-sky-600',      auth: true  },
  { icon: ClipboardList,  label: 'Assignments',    path: '/login',     color: 'bg-amber-100 text-amber-600',  auth: true  },
  { icon: Dumbbell,       label: 'Practice',       path: '/login',     color: 'bg-green-100 text-green-600',  auth: true  },
  { icon: Award,          label: 'Certificates',   path: '/login',     color: 'bg-yellow-100 text-yellow-600',auth: true  },
  { icon: Layers,         label: 'Programs',       path: '/programs',  color: 'bg-indigo-100 text-indigo-600',auth: false },
  { icon: Info,           label: 'About',          path: '/about',     color: 'bg-slate-100 text-slate-600',  auth: false },
];


/* ─── Main Component ─────────────────────────── */
export function HomePage() {
  const navigate = useNavigate();
  const [programs, setPrograms] = useState(defaultPrograms);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/auth/public-data')
      .then(res => {
        if (res.data?.programs?.length) setPrograms(res.data.programs);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F7FF] pb-6">
      <div className="max-w-2xl mx-auto lg:max-w-5xl px-4 pt-4 space-y-6">

        {/* ── B: Welcome Greeting ── */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
          <h1 className="font-display font-extrabold text-[22px] text-[#101828] leading-snug">
            Welcome to Ruzann 👋
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Explore learning opportunities and discover your potential.
          </p>
        </motion.div>

        {/* ── C: Featured Carousel ── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, duration: 0.35 }}>
          <GuestCarousel />
        </motion.div>

        {/* ── D: Explore Programs ── */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.14, duration: 0.35 }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold text-[15px] text-[#101828]">Academic Programs</h2>
            <button onClick={() => navigate('/programs')} className="flex items-center gap-0.5 text-xs font-semibold text-[#583BFF]">
              View All <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mobile: horizontal scroll; Desktop: 3-col grid */}
          <div className="lg:hidden flex gap-3 overflow-x-auto pb-1 scrollbar-hide" style={{ scrollbarWidth: 'none' }}>
            {programs.slice(0, 3).map((p, i) => (
              <div
                key={p._id || i}
                onClick={() => navigate('/programs')}
                className="flex-shrink-0 w-56 bg-white rounded-2xl border border-[#E4E7EC] p-4 cursor-pointer active:scale-[0.98] transition-transform shadow-sm"
              >
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${programColors[i % 3]} flex items-center justify-center text-xl mb-3`}>
                  {programIcons[(p.title || '').toLowerCase()] || '📚'}
                </div>
                <p className="font-display font-bold text-sm text-[#101828]">{p.title}</p>
                <p className="text-xs text-slate-500 mt-0.5 mb-2">{p.gradeRange || p.level || ''}</p>
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{p.description}</p>
                <button className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#583BFF]">
                  Explore <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* Desktop: 3-col */}
          <div className="hidden lg:grid lg:grid-cols-3 gap-4">
            {programs.slice(0, 3).map((p, i) => (
              <div
                key={p._id || i}
                onClick={() => navigate('/programs')}
                className="bg-white rounded-2xl border border-[#E4E7EC] p-5 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all shadow-sm"
              >
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${programColors[i % 3]} flex items-center justify-center text-2xl mb-4`}>
                  {programIcons[(p.title || '').toLowerCase()] || '📚'}
                </div>
                <p className="font-display font-bold text-base text-[#101828]">{p.title}</p>
                <p className="text-xs text-slate-500 mt-0.5 mb-2">{p.gradeRange || p.level || ''}</p>
                <p className="text-sm text-slate-600 leading-relaxed">{p.description}</p>
                <button className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#583BFF]">
                  Explore <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </motion.section>

        {/* ── E: Quick Access Grid ── */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18, duration: 0.35 }}>
          <h2 className="font-display font-bold text-[15px] text-[#101828] mb-3">Explore Ruzann</h2>
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {shortcuts.map(({ icon: Icon, label, path, color, auth }) => (
              <button
                key={label}
                onClick={() => navigate(path)}
                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl bg-white border border-[#E4E7EC] shadow-sm active:scale-[0.95] transition-transform cursor-pointer"
              >
                <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-semibold text-[#101828] text-center leading-tight">{label}</span>
                {auth && (
                  <span className="text-[8px] text-slate-400 font-medium leading-none">Login required</span>
                )}
              </button>
            ))}
          </div>
        </motion.section>

        {/* ── G: Join CTA card ── */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.26, duration: 0.35 }}>
          <div className="rounded-2xl bg-gradient-to-br from-[#583BFF] to-[#7C3AED] p-5 flex flex-col gap-3">
            <div>
              <p className="font-display font-extrabold text-white text-lg leading-snug">
                Ready to start learning?
              </p>
              <p className="text-white/75 text-sm mt-1">
                Join thousands of students already learning with Ruzann.
              </p>
            </div>
            <div className="flex gap-2.5 flex-wrap">
              <button
                onClick={() => navigate('/login')}
                className="flex-1 min-w-[100px] bg-white text-[#583BFF] font-display font-bold text-sm py-2.5 rounded-xl active:scale-95 transition-transform"
              >
                Login
              </button>
              <button
                onClick={() => navigate('/register')}
                className="flex-1 min-w-[120px] bg-white/20 hover:bg-white/30 text-white font-display font-bold text-sm py-2.5 rounded-xl active:scale-95 transition-transform border border-white/30"
              >
                Create Account
              </button>
            </div>
            <div className="flex items-center gap-4 pt-1">
              {[
                { icon: Star,         text: '4.9 Rating'      },
                { icon: Users,        text: '1,000+ Students' },
                { icon: CheckCircle,  text: 'Free to Explore' },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-center gap-1">
                  <Icon className="w-3.5 h-3.5 text-yellow-300" />
                  <span className="text-white/80 text-[11px] font-medium">{text}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* Footer nudge */}
        <p className="text-center text-xs text-slate-400 pb-2">
          © {new Date().getFullYear()} Ruzann Learning Portal · <button onClick={() => navigate('/privacy')} className="underline">Privacy</button> · <button onClick={() => navigate('/terms')} className="underline">Terms</button>
        </p>

      </div>
    </div>
  );
}

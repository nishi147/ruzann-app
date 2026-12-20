import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Target, Eye, Award, Users, BookOpen, TrendingUp, ArrowRight, Mail, Phone, MapPin } from 'lucide-react';

const pillars = [
  {
    icon: Target,
    title: 'Our Mission',
    desc: 'To make high-quality structured education accessible to every student, regardless of geography or background, through technology-powered learning.',
    color: 'bg-violet-100 text-violet-600',
  },
  {
    icon: Eye,
    title: 'Our Vision',
    desc: 'A world where every student can access the guidance, tools, and community they need to achieve their fullest academic potential.',
    color: 'bg-blue-100 text-blue-600',
  },
  {
    icon: Award,
    title: 'Our Outcomes',
    desc: 'Students who graduate from Ruzann programs are exam-ready, skill-equipped, and confident to pursue their chosen academic and career paths.',
    color: 'bg-purple-100 text-purple-600',
  },
];

const stats = [
  { label: 'Students Enrolled', value: '1,000+' },
  { label: 'Expert Teachers',   value: '50+'    },
  { label: 'Courses Available', value: '100+'   },
  { label: 'Success Rate',      value: '94%'    },
];

const values = [
  { icon: BookOpen,   title: 'Quality Content', desc: 'Every lesson crafted by domain experts.' },
  { icon: Users,      title: 'Community First', desc: 'Peer learning and collaborative growth.'  },
  { icon: TrendingUp, title: 'Data-Driven',     desc: 'Progress tracked, insights delivered.'   },
];

export function AboutPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#F8F7FF] pb-6">
      <div className="max-w-2xl mx-auto lg:max-w-5xl px-4 pt-4 space-y-6">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <span className="inline-block text-xs font-semibold text-[#583BFF] bg-[#583BFF]/10 px-3 py-1 rounded-full mb-2">About Ruzann</span>
          <h1 className="font-display font-extrabold text-[20px] text-[#101828] leading-snug">
            Transforming How Students Learn
          </h1>
          <p className="text-sm text-slate-500 mt-1 leading-relaxed">
            Ruzann is a modern learning management platform built to give every student a premium, personalised education experience — right on their phone.
          </p>
        </motion.div>

        {/* Mission / Vision / Outcomes */}
        <div className="space-y-3">
          {pillars.map((p, i) => {
            const { icon: Icon } = p;
            return (
              <motion.div
                key={p.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className="bg-white rounded-2xl border border-[#E4E7EC] p-4 shadow-sm flex gap-4"
              >
                <div className={`w-10 h-10 rounded-xl ${p.color} flex items-center justify-center shrink-0 mt-0.5`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-display font-bold text-[14px] text-[#101828] mb-1">{p.title}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{p.desc}</p>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28 }}
          className="bg-gradient-to-br from-[#583BFF] to-[#7C3AED] rounded-2xl p-5"
        >
          <p className="font-display font-bold text-white text-[15px] mb-4">Ruzann by the Numbers</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map(s => (
              <div key={s.label} className="bg-white/15 rounded-xl p-3 text-center">
                <p className="font-display font-extrabold text-white text-xl">{s.value}</p>
                <p className="text-white/70 text-[10px] font-medium mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Core values */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.34 }}>
          <h2 className="font-display font-bold text-[15px] text-[#101828] mb-3">Our Core Values</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {values.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-white rounded-2xl border border-[#E4E7EC] p-4 shadow-sm flex gap-3 sm:flex-col sm:gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#583BFF]/10 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-[#583BFF]" />
                </div>
                <div>
                  <p className="font-display font-bold text-sm text-[#101828]">{title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Contact info */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <h2 className="font-display font-bold text-[15px] text-[#101828] mb-3">Get in Touch</h2>
          <div className="bg-white rounded-2xl border border-[#E4E7EC] shadow-sm divide-y divide-[#E4E7EC]">
            {[
              { icon: Mail,   text: 'hello@ruzann.in',  label: 'Email'    },
              { icon: Phone,  text: '+91 98765 43210',   label: 'Phone'    },
              { icon: MapPin, text: 'India',             label: 'Location' },
            ].map(({ icon: Icon, text, label }) => (
              <div key={label} className="flex items-center gap-3 p-4">
                <div className="w-8 h-8 rounded-xl bg-[#583BFF]/10 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-[#583BFF]" />
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-medium">{label}</p>
                  <p className="text-sm font-semibold text-[#101828]">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.section>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.44 }}
          className="rounded-2xl bg-gradient-to-br from-[#101828] to-[#1E1B4B] p-5"
        >
          <p className="font-display font-extrabold text-white text-lg">Join the Ruzann Community</p>
          <p className="text-white/60 text-sm mt-1 mb-4">Start learning today — it's free to explore.</p>
          <div className="flex gap-2.5">
            <button onClick={() => navigate('/register')} className="flex-1 bg-[#583BFF] text-white font-display font-bold text-sm py-2.5 rounded-xl flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform">
              Create Account <ArrowRight className="w-4 h-4" />
            </button>
            <button onClick={() => navigate('/login')} className="flex-1 bg-white/10 text-white font-display font-bold text-sm py-2.5 rounded-xl active:scale-[0.98] transition-transform">
              Login
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

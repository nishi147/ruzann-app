import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export const LaptopIllustration = () => (
  <svg viewBox="0 0 120 96" className="w-24 h-20 shrink-0 drop-shadow-md" fill="none" aria-hidden="true">
    {/* Graduation Cap */}
    <path d="M84 14L108 23L84 32L60 23L84 14Z" fill="#312E81" />
    <path d="M68 26V36C68 39 75 42 84 42C93 42 100 39 100 36V26" fill="#4338CA" />
    <path d="M104 24V37" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
    <circle cx="104" cy="39" r="2.2" fill="#FBBF24" />
    {/* Laptop Screen */}
    <rect x="20" y="24" width="64" height="42" rx="6" fill="#1E1B4B" stroke="#C7D2FE" strokeWidth="2" />
    <rect x="25" y="29" width="54" height="32" rx="3" fill="#6366F1" />
    {/* Play Circle */}
    <circle cx="52" cy="45" r="9" fill="white" fillOpacity="0.95" />
    <path d="M49.5 41L56.5 45L49.5 49V41Z" fill="#583BFF" />
    {/* Laptop Base */}
    <path d="M10 66H94L98 73C98 74.7 96.7 76 95 76H9C7.3 76 6 74.7 6 73L10 66Z" fill="#E0E7FF" />
    <rect x="42" y="68" width="20" height="3" rx="1.5" fill="#A5B4FC" />
    {/* Stacked Books */}
    <rect x="76" y="68" width="34" height="7" rx="2" fill="#EC4899" />
    <rect x="78" y="61" width="30" height="7" rx="2" fill="#38BDF8" />
    <rect x="80" y="75" width="32" height="7" rx="2" fill="#A855F7" />
  </svg>
);

export const CalendarIllustration = () => (
  <svg viewBox="0 0 110 96" className="w-22 h-20 shrink-0 drop-shadow-md" fill="none" aria-hidden="true">
    <rect x="18" y="20" width="74" height="58" rx="10" fill="white" fillOpacity="0.18" stroke="white" strokeOpacity="0.35" strokeWidth="2" />
    <rect x="18" y="20" width="74" height="18" rx="10" fill="white" fillOpacity="0.25" />
    <circle cx="35" cy="18" r="4" fill="#FDE68A" />
    <circle cx="75" cy="18" r="4" fill="#FDE68A" />
    <rect x="30" y="46" width="14" height="10" rx="3" fill="white" fillOpacity="0.85" />
    <rect x="48" y="46" width="14" height="10" rx="3" fill="white" fillOpacity="0.55" />
    <rect x="66" y="46" width="14" height="10" rx="3" fill="white" fillOpacity="0.55" />
    <rect x="30" y="60" width="14" height="10" rx="3" fill="white" fillOpacity="0.55" />
    <rect x="48" y="60" width="14" height="10" rx="3" fill="#FDE68A" />
  </svg>
);

const slides = [
  {
    title: 'Explore AI Learning',
    subtitle: 'Build real-world skills with expert guidance.',
    cta: 'Start Learning',
    to: '/student/courses',
    illustration: LaptopIllustration,
    gradient: 'from-[#583BFF] via-[#6741FF] to-[#7C3AED]',
  },
  {
    title: 'Upcoming Live Sessions',
    subtitle: 'Join interactive classes with your mentors.',
    cta: 'View Classes',
    to: '/student/classes',
    illustration: CalendarIllustration,
    gradient: 'from-[#4F46E5] via-[#583BFF] to-[#6D28D9]',
  },
  {
    title: 'Build Real-World Skills',
    subtitle: 'Complete assignments and track feedback.',
    cta: 'Open Tasks',
    to: '/student/assignments',
    illustration: LaptopIllustration,
    gradient: 'from-[#6D28D9] via-[#583BFF] to-[#4338CA]',
  },
  {
    title: 'Explore New Courses',
    subtitle: 'Discover structured modules and resources.',
    cta: 'Browse All',
    to: '/student/courses',
    illustration: CalendarIllustration,
    gradient: 'from-[#583BFF] via-[#4F46E5] to-[#7C3AED]',
  },
];

export const LearningCarousel = ({ customSlides }) => {
  const navigate = useNavigate();
  const scrollRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeSlides = customSlides || slides;

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const cardWidth = el.firstChild?.offsetWidth || 300;
    const idx = Math.round(el.scrollLeft / (cardWidth + 12));
    setActiveIndex(Math.min(Math.max(idx, 0), activeSlides.length - 1));
  };

  return (
    <div className="space-y-2.5">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 py-0.5"
      >
        {activeSlides.map((item) => {
          const Illustration = item.illustration || LaptopIllustration;
          return (
            <div
              key={item.title}
              onClick={() => (item.onClick ? item.onClick() : navigate(item.to))}
              className={`snap-start shrink-0 w-[85vw] max-w-[335px] rounded-2xl bg-gradient-to-br ${item.gradient} text-white p-4 shadow-lg shadow-[#583BFF]/20 cursor-pointer active:scale-[0.985] transition flex items-center justify-between gap-2 overflow-hidden relative`}
            >
              <div className="space-y-2 min-w-0 z-10 flex-1">
                <h3 className="font-display font-extrabold text-[17px] leading-snug tracking-tight">
                  {item.title}
                </h3>
                <p className="text-[11.5px] text-white/85 leading-relaxed line-clamp-2">
                  {item.subtitle}
                </p>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-[#583BFF] text-[11.5px] font-bold shadow-xs mt-1">
                  {item.cta}
                  <ArrowRight className="w-3 h-3" />
                </span>
              </div>
              <div className="z-10">
                <Illustration />
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination dots */}
      <div className="flex items-center justify-center gap-1.5">
        {activeSlides.map((s, idx) => (
          <span
            key={s.title}
            className={`h-1.5 rounded-full transition-all duration-200 ${
              idx === activeIndex ? 'w-5 bg-[#583BFF]' : 'w-1.5 bg-slate-300 dark:bg-slate-700'
            }`}
          />
        ))}
      </div>
    </div>
  );
};

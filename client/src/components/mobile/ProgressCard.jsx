import { ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';

export const ProgressCard = ({
  percentage = 0,
  title = 'Your Progress',
  subtitle = 'Overall course completion',
  onClick,
}) => {
  const clamped = Math.min(100, Math.max(0, Math.round(percentage)));
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <motion.button
      whileTap={{ scale: 0.99 }}
      onClick={onClick}
      className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC]/70 dark:border-slate-800 p-4 shadow-[0_2px_12px_rgba(16,24,40,0.04)] flex items-center justify-between gap-3 text-left"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
          <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
            <circle
              cx="28"
              cy="28"
              r={radius}
              strokeWidth="5.5"
              fill="none"
              className="stroke-[#EDE9FE] dark:stroke-slate-800"
            />
            <circle
              cx="28"
              cy="28"
              r={radius}
              strokeWidth="5.5"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="stroke-[#583BFF] transition-all duration-700 ease-out"
            />
          </svg>
          <span className="absolute font-display font-extrabold text-[13px] text-[#101828] dark:text-white">
            {clamped}%
          </span>
        </div>

        <div className="min-w-0">
          <h4 className="font-display font-bold text-[15px] text-[#101828] dark:text-white leading-tight">
            {title}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {subtitle}
          </p>
        </div>
      </div>

      <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
    </motion.button>
  );
};

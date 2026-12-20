import { motion } from 'framer-motion';

export const AcademicShortcut = ({
  icon: Icon,
  label,
  onClick,
  badge = 0,
  bgClass = 'bg-[#F3F0FF] dark:bg-indigo-950/60',
  iconClass = 'text-[#583BFF] dark:text-indigo-400',
}) => (
  <motion.button
    whileTap={{ scale: 0.94 }}
    onClick={onClick}
    className="flex flex-col items-center gap-1.5 text-center select-none group"
  >
    <div className="relative">
      <div
        className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-[0_2px_8px_rgba(16,24,40,0.03)] border border-white/80 dark:border-slate-800 transition-transform group-hover:scale-[1.03] ${bgClass}`}
      >
        <Icon className={`w-6 h-6 ${iconClass}`} strokeWidth={1.9} />
      </div>
      {badge > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#F8F7FF] dark:ring-slate-950">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </div>
    <span className="text-[11px] font-medium text-[#344054] dark:text-slate-300 leading-tight line-clamp-1">
      {label}
    </span>
  </motion.button>
);

export const AcademicShortcutGrid = ({ items = [] }) => (
  <div className="grid grid-cols-2 min-[340px]:grid-cols-4 gap-y-4 gap-x-2">
    {items.map((item) => (
      <AcademicShortcut key={item.label} {...item} />
    ))}
  </div>
);

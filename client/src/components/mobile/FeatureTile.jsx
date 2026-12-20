import { motion } from 'framer-motion';

export const FeatureTile = ({ icon: Icon, title, onClick, badge, tint = 'bg-[#F6F4FF] text-[#583BFF]' }) => (
  <motion.button
    whileTap={{ scale: 0.95 }}
    onClick={onClick}
    className="relative flex flex-col items-center justify-center gap-2 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 shadow-[0_2px_8px_rgba(16,24,40,0.03)] hover:border-[#583BFF]/40 transition text-center aspect-square"
  >
    {badge !== undefined && badge > 0 && (
      <span className="absolute top-2 right-2 min-w-4 h-4 px-1 rounded-full bg-[#583BFF] text-white text-[10px] font-bold flex items-center justify-center">
        {badge}
      </span>
    )}
    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tint}`}>
      <Icon className="w-5 h-5" />
    </div>
    <span className="text-[11px] font-semibold text-[#101828] dark:text-slate-200 leading-tight line-clamp-2">
      {title}
    </span>
  </motion.button>
);

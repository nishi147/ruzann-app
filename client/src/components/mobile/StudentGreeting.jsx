import { useState } from 'react';
import { GraduationCap, ChevronDown, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

export const BatchSelector = ({ batches = [], selectedBatch, onSelect }) => {
  const [open, setOpen] = useState(false);

  if (!selectedBatch && batches.length === 0) return null;

  const displayLabel = selectedBatch?.label || 'RUZANN Learning Batch';
  const canSwitch = batches.length > 1;

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => canSwitch && setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#475467] dark:text-slate-400 ${
          canSwitch ? 'cursor-pointer hover:text-[#101828]' : 'cursor-default'
        }`}
      >
        <GraduationCap className="w-3.5 h-3.5 text-[#667085] shrink-0" />
        <span>{displayLabel}</span>
        {canSwitch && <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />}
      </button>

      <AnimatePresence>
        {open && canSwitch && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            className="absolute left-0 mt-1.5 w-60 rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 shadow-lg p-1.5 z-30"
          >
            {batches.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  onSelect?.(b);
                  setOpen(false);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs font-semibold text-[#101828] dark:text-slate-100 hover:bg-[#F6F4FF] dark:hover:bg-slate-800 transition"
              >
                <span className="truncate">{b.label}</span>
                {selectedBatch?.id === b.id && <Check className="w-3.5 h-3.5 text-[#583BFF] shrink-0" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const StudentGreeting = ({ firstName, batches = [], selectedBatch, onSelectBatch }) => (
  <div className="space-y-1">
    <h1 className="font-display font-extrabold text-[22px] leading-tight text-[#101828] dark:text-white tracking-tight">
      Hi, <span className="text-[#583BFF]">{firstName}</span> <span>👋</span>
    </h1>
    <BatchSelector batches={batches} selectedBatch={selectedBatch} onSelect={onSelectBatch} />
  </div>
);

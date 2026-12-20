import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';

export const MobileBottomNavigation = ({ items = [], unreadNotifications = 0 }) => (
  <nav
    className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-[#E4E7EC] dark:border-slate-800 pb-safe shadow-[0_-4px_20px_rgba(16,24,40,0.05)]"
    aria-label="Mobile Navigation"
  >
    <div className="grid grid-cols-5 h-16 max-w-md mx-auto px-1">
      {items.slice(0, 5).map((item) => {
        const Icon = item.icon;
        const showDot =
          (item.shortLabel === 'Notifications' || item.shortLabel === 'Alerts' || item.to?.includes('notifications')) &&
          unreadNotifications > 0;

        return (
          <NavLink
            key={item.to}
            to={item.to}
            className="relative flex flex-col items-center justify-center gap-1 select-none active:scale-95 transition-transform"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute top-0 w-9 h-[3px] rounded-b-full bg-[#583BFF]"
                  />
                )}
                <div className="relative">
                  <Icon
                    className={`w-[21px] h-[21px] transition-colors ${
                      isActive ? 'text-[#583BFF]' : 'text-[#667085] dark:text-slate-400'
                    }`}
                    strokeWidth={isActive ? 2.3 : 1.85}
                  />
                  {showDot && (
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
                  )}
                </div>
                <span
                  className={`text-[10.5px] font-semibold tracking-tight transition-colors ${
                    isActive ? 'text-[#583BFF]' : 'text-[#667085] dark:text-slate-400'
                  }`}
                >
                  {item.shortLabel || item.label}
                </span>
              </>
            )}
          </NavLink>
        );
      })}
    </div>
  </nav>
);

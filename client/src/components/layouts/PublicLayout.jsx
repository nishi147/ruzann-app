import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Home, Layers, Compass, Info, LogIn, LayoutDashboard } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';

/* ─── Guest App Header ─── */
const GuestAppHeader = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'teacher'
      ? '/teacher/dashboard'
      : '/student/dashboard';

  return (
    <header className="sticky top-0 z-30 bg-[#F8F7FF]/95 dark:bg-slate-950/95 backdrop-blur-md pt-safe border-b border-[#E4E7EC]/60 dark:border-slate-800">
      <div className="h-14 px-4 flex items-center justify-between gap-3 max-w-7xl mx-auto">
        <button
          onClick={() => navigate('/')}
          className="flex items-center active:scale-[0.98] transition shrink-0"
          aria-label="Ruzann Home"
        >
          <img src="/ruzann-logo.png" alt="Ruzann" className="h-10 w-auto object-contain" />
        </button>

        {/* Desktop nav links */}
        <nav className="hidden lg:flex items-center gap-6">
          {[
            { to: '/', label: 'Home', end: true },
            { to: '/programs', label: 'Programs' },
            { to: '/explore', label: 'Explore' },
            { to: '/about', label: 'About' },
          ].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `text-sm font-semibold transition-colors ${
                  isActive ? 'text-[#583BFF]' : 'text-slate-600 dark:text-slate-300 hover:text-[#101828] dark:hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {user ? (
            <button
              onClick={() => navigate(dashboardPath)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#583BFF] text-white text-xs font-bold shadow-sm shadow-[#583BFF]/25 active:scale-95 transition"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>My Dashboard</span>
            </button>
          ) : (
            <>
              <button
                onClick={() => navigate('/login')}
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#583BFF] transition px-2 py-1.5"
              >
                Login
              </button>
              <button
                onClick={() => navigate('/register')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#583BFF] text-white text-xs font-bold shadow-sm shadow-[#583BFF]/25 active:scale-95 transition"
              >
                Get Started
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

/* ─── Guest Bottom Navigation ─── */
const GUEST_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/programs', label: 'Programs', icon: Layers },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/about', label: 'About', icon: Info },
  { to: '/login', label: 'Login', icon: LogIn },
];

const GuestBottomNav = () => (
  <nav
    className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-[#E4E7EC] dark:border-slate-800 pb-safe shadow-[0_-4px_20px_rgba(16,24,40,0.05)]"
    aria-label="Guest Navigation"
  >
    <div className="grid grid-cols-5 h-16 max-w-md mx-auto px-1">
      {GUEST_NAV.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className="relative flex flex-col items-center justify-center gap-1 select-none active:scale-95 transition-transform"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="guest-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute top-0 w-9 h-[3px] rounded-b-full bg-[#583BFF]"
                  />
                )}
                <Icon
                  className={`w-[21px] h-[21px] transition-colors ${
                    isActive ? 'text-[#583BFF]' : 'text-[#667085] dark:text-slate-400'
                  }`}
                  strokeWidth={isActive ? 2.3 : 1.85}
                />
                <span
                  className={`text-[10.5px] font-semibold transition-colors ${
                    isActive ? 'text-[#583BFF]' : 'text-[#667085] dark:text-slate-400'
                  }`}
                >
                  {item.label}
                </span>
              </>
            )}
          </NavLink>
        );
      })}
    </div>
  </nav>
);

/* ─── Public Guest App Layout ─── */
export const PublicLayout = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#F8F7FF] dark:bg-slate-950 text-[#101828] dark:text-slate-100 flex flex-col overflow-x-hidden">
      <GuestAppHeader />

      <main className="flex-1 pb-24 lg:pb-0 max-w-7xl w-full mx-auto px-4 pt-3 lg:px-6 lg:pt-6">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
        >
          <Outlet />
        </motion.div>
      </main>

      {/* Mobile bottom nav – only for guests (authenticated users use their own layout) */}
      {!user && <GuestBottomNav />}
    </div>
  );
};

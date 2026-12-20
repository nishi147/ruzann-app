import { useNavigate } from 'react-router-dom';
import { NotificationDropdown } from '../ui';
import { useAuth } from '../../context/AuthContext';

export const MobileAppHeader = ({ subtitle = 'Learning Portal', profilePath = '/student/profile', homePath = '/student/dashboard' }) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="lg:hidden sticky top-0 z-30 bg-[#F8F7FF]/95 dark:bg-slate-950/95 backdrop-blur-md pt-safe">
      <div className="h-14 px-4 flex items-center justify-between gap-3">
        <button
          onClick={() => navigate(homePath)}
          className="flex items-center active:scale-[0.98] transition shrink-0"
          aria-label="Ruzann Home"
        >
          <img src="/ruzann-logo.png" alt="Ruzann" className="h-10 w-auto object-contain" />
        </button>

        <div className="flex items-center gap-2.5 shrink-0">
          <NotificationDropdown />

          <button
            onClick={() => navigate(profilePath)}
            className="w-9 h-9 rounded-full bg-gradient-to-br from-[#583BFF] to-indigo-600 text-white font-display font-bold text-xs flex items-center justify-center overflow-hidden ring-2 ring-white dark:ring-slate-800 shadow-xs active:scale-95 transition"
            aria-label="Profile"
          >
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              user?.name?.charAt(0)?.toUpperCase() || 'U'
            )}
          </button>
        </div>
      </div>
    </header>
  );
};

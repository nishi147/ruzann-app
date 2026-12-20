import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [socket, setSocket] = useState(null);
  const [latestNotification, setLatestNotification] = useState(null);

  useEffect(() => {
    if (!user) {
      if (socket) socket.disconnect();
      setSocket(null);
      return;
    }

    const url = import.meta.env.VITE_SOCKET_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '');
    if (!url) return;
    const s = io(url, { withCredentials: true });

    s.on('connect', () => {
      s.emit('join', {
        userId: user._id,
        role: user.role,
        batchIds: profile?.batch?._id ? [profile.batch._id] : [],
      });
    });

    s.on('notification:new', (notif) => {
      setLatestNotification(notif);
      showToast(notif.title, 'info');
    });

    setSocket(s);
    return () => s.disconnect();
  }, [user?._id]);

  return (
    <SocketContext.Provider value={{ socket, latestNotification }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);

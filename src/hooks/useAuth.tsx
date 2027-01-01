import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User, Session } from '@supabase/supabase-js';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  signOut: async () => {},
});

// Last signed-in user, kept so the app can open on this device with no connection.
const OFFLINE_USER_KEY = 'kash-offline-user';

function readOfflineUser(): User | null {
  try {
    const raw = localStorage.getItem(OFFLINE_USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const apply = (session: Session | null) => {
      setSession(session);
      if (session?.user) {
        try { localStorage.setItem(OFFLINE_USER_KEY, JSON.stringify(session.user)); } catch { /* storage full or blocked */ }
        setUser(session.user);
      } else {
        // With no connection an expired session cannot be renewed, so the saved
        // sign-in reads as missing. Keep the last user; it only unlocks the on-device copy.
        setUser(navigator.onLine ? null : readOfflineUser());
      }
      setLoading(false);
    };

    // Renewing an expired session retries for a long time with no connection,
    // so open the on-device copy straight away instead of waiting for it.
    if (!navigator.onLine) {
      const offlineUser = readOfflineUser();
      if (offlineUser) {
        setUser(offlineUser);
        setLoading(false);
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        try { localStorage.removeItem(OFFLINE_USER_KEY); } catch { /* blocked storage */ }
      }
      apply(session);
    });

    supabase.auth.getSession().then(({ data: { session } }) => apply(session));

    // Back online: renew the session, or show sign-in if it is really gone.
    const handleOnline = () => {
      supabase.auth.getSession().then(({ data: { session }, error }) => {
        if (session || !error) apply(session);
      });
    };
    window.addEventListener('online', handleOnline);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

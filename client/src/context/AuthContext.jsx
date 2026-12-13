import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchMyShop } from '../lib/api';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [shop, setShop] = useState(null);
  const [demoStatus, setDemoStatus] = useState({
    hasDemoData: false,
    counts: { products: 0, sales: 0, expenses: 0 },
  });
  const [authLoading, setAuthLoading] = useState(true);
  const [shopLoading, setShopLoading] = useState(false);
  const [shopError, setShopError] = useState('');

  const loadShopForSession = useCallback(async (activeSession) => {
    if (!activeSession?.access_token) {
      setProfile(null);
      setShop(null);
      setDemoStatus({ hasDemoData: false, counts: { products: 0, sales: 0, expenses: 0 } });
      setShopError('');
      return null;
    }

    setShopLoading(true);
    setShopError('');
    try {
      const data = await fetchMyShop(activeSession.access_token);
      setProfile(data.profile || null);
      setShop(data.shop || null);
      setDemoStatus(
        data.demoStatus || { hasDemoData: false, counts: { products: 0, sales: 0, expenses: 0 } }
      );
      return data;
    } catch (err) {
      setShopError(err?.message || 'Failed to load shop profile.');
      return null;
    } finally {
      setShopLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const currentSession = data?.session || null;
      setSession(currentSession);
      setUser(currentSession?.user || null);
      if (currentSession) {
        await loadShopForSession(currentSession);
      }
      if (mounted) setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user || null);
      if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') {
        return;
      }
      if (nextSession) {
        await loadShopForSession(nextSession);
      } else {
        setProfile(null);
        setShop(null);
        setDemoStatus({ hasDemoData: false, counts: { products: 0, sales: 0, expenses: 0 } });
      }
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, [loadShopForSession]);

  const refreshShop = useCallback(() => {
    return loadShopForSession(session);
  }, [loadShopForSession, session]);

  const signUp = useCallback(async ({ email, password, fullName }) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          full_name: fullName,
        },
      },
    });
    if (error) throw error;
    return data;
  }, []);

  const signIn = useCallback(async ({ email, password }) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setShop(null);
  }, []);

  const resetPasswordForEmail = useCallback(async (email) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (newPassword) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    return data;
  }, []);

  const value = useMemo(
    () => ({
      isSupabaseConfigured,
      session,
      user,
      profile,
      shop,
      demoStatus,
      authLoading,
      shopLoading,
      shopError,
      refreshShop,
      signUp,
      signIn,
      signOut,
      resetPasswordForEmail,
      updatePassword,
    }),
    [
      session,
      user,
      profile,
      shop,
      demoStatus,
      authLoading,
      shopLoading,
      shopError,
      refreshShop,
      signUp,
      signIn,
      signOut,
      resetPasswordForEmail,
      updatePassword,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

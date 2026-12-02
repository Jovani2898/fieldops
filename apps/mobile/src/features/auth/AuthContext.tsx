import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { isSupabaseConfigured, supabase } from './supabase';

type AuthResult = { error?: string; message?: string };
type AuthContextValue = {
  isLoading: boolean;
  isSignedIn: boolean;
  isDemo: boolean;
  email: string | null;
  displayName: string;
  avatarUri: string | null;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  continueAsDemo: () => void;
  signOut: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<AuthResult>;
  updateAvatarUri: (uri: string) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [demoName, setDemoName] = useState(() => localStorage.getItem('fieldops.demo-name') || 'Alex Smith');
  const [avatarUris, setAvatarUris] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem('fieldops.profile-photos') ?? '{}') as Record<string, string>; }
    catch { return {}; }
  });
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const profileKey = session?.user.id ?? (isDemo ? 'demo' : 'preview');

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    client.auth.getSession().then(({ data, error }) => {
      if (!error) setSession(data.session);
      setIsLoading(false);
    }).catch(() => setIsLoading(false));
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) setIsDemo(false);
      setIsLoading(false);
    });
    void client.auth.startAutoRefresh();
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void client.auth.startAutoRefresh();
      else void client.auth.stopAutoRefresh();
    });
    return () => {
      subscription.unsubscribe();
      appStateSubscription.remove();
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    isLoading,
    isSignedIn: Boolean(session) || isDemo,
    isDemo,
    email: session?.user.email ?? (isDemo ? 'alex.smith@example.test' : null),
    displayName: String(session?.user.user_metadata.full_name ?? (isDemo ? demoName : session?.user.email?.split('@')[0] ?? 'Field technician')),
    avatarUri: avatarUris[profileKey] ?? null,
    async signIn(email, password) {
      if (!supabase) return { error: 'Connect Supabase to sign in with an account. Demo mode is available below.' };
      try {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        return error ? { error: 'We could not sign you in. Check your email and password, then try again.' } : {};
      } catch {
        return { error: 'Could not reach the account service. Check your connection and try again.' };
      }
    },
    async signUp(email, password) {
      if (!supabase) return { error: 'Connect Supabase to create an account. Demo mode is available below.' };
      try {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) return { error: error.message };
        if (!data.session) return { message: 'Account request received. Check your inbox to confirm your email, then sign in.' };
        return { message: 'Your account is ready.' };
      } catch {
        return { error: 'Could not reach the account service. Check your connection and try again.' };
      }
    },
    continueAsDemo() {
      setIsDemo(true);
    },
    async updateDisplayName(name) {
      const normalizedName = name.trim().replace(/\s+/g, ' ');
      if (!normalizedName) return { error: 'Enter a name before saving.' };
      if (session && supabase) {
        try {
          const { data, error } = await supabase.auth.updateUser({ data: { full_name: normalizedName } });
          if (error) return { error: 'Could not save your profile name. Try again.' };
          setSession((current) => current ? { ...current, user: data.user } : current);
          return {};
        } catch {
          return { error: 'Could not reach the account service. Check your connection and try again.' };
        }
      }
      localStorage.setItem('fieldops.demo-name', normalizedName);
      setDemoName(normalizedName);
      return {};
    },
    updateAvatarUri(uri) {
      setAvatarUris((current) => {
        const next = { ...current, [profileKey]: uri };
        localStorage.setItem('fieldops.profile-photos', JSON.stringify(next));
        return next;
      });
    },
    async signOut() {
      setIsDemo(false);
      if (supabase && session) {
        try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* Clear this device's session below. */ }
      }
      setSession(null);
    },
  }), [avatarUris, demoName, isDemo, isLoading, profileKey, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

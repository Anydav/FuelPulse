import { useEffect, useState } from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { clearOutbox } from '@/lib/outbox';
import { clearPairings } from '@/lib/pairing';
import { supabase } from '@/lib/supabase';

// Login is handled by Supabase. It stores the session on the phone, so a
// returning user is recognised without logging in again.

export async function isLoggedIn() {
  try {
    const { data } = await supabase.auth.getSession();
    return !!data.session;
  } catch {
    return false;
  }
}

export async function signOut() {
  try {
    await supabase.auth.signOut();
  } catch {
    // If signing out fails (no internet), the local session is still cleared below.
  }
  // Saved readings and pairings belong to the account that made them.
  await Promise.all([clearOutbox(), clearPairings(), AsyncStorage.removeItem('fp_gens_v1').catch(() => {})]);
}

export type CurrentUser = { fullName: string; email: string; initials: string };

function toUser(u: { email?: string; user_metadata?: Record<string, unknown> } | null | undefined): CurrentUser | null {
  if (!u) return null;
  const email = u.email ?? '';
  const fullName = String(u.user_metadata?.full_name ?? '').trim() || email.split('@')[0];
  const parts = fullName.split(/\s+/).filter(Boolean);
  const initials = ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
  return { fullName, email, initials };
}

// The signed-in person's name and email, kept up to date.
export function useCurrentUser() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => alive && setUser(toUser(data.user)));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setUser(toUser(session?.user)));
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  return user;
}

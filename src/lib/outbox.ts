import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';

// Readings collected from the unit are kept here, on the phone, until they are uploaded.
// Each one carries its own time, so the server can place it correctly.
const KEY = 'fp_outbox_v1';
const MAX_KEPT = 20000; // about 14 days at one reading a minute
const BATCH = 200;

export type Pending = { code: string; raw: number; running: boolean; t: string };

let queue: Pending[] | null = null;
let flushing = false;

async function load(): Promise<Pending[]> {
  if (queue) return queue;
  try {
    const saved = await AsyncStorage.getItem(KEY);
    queue = saved ? (JSON.parse(saved) as Pending[]) : [];
  } catch {
    queue = [];
  }
  return queue;
}

async function save() {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(queue ?? []));
  } catch {
    // Storage full or unavailable: keep going with what is in memory.
  }
}

export async function addPending(p: Pending) {
  const q = await load();
  q.push(p);
  if (q.length > MAX_KEPT) q.splice(0, q.length - MAX_KEPT);
  await save();
}

export async function pendingCount() {
  return (await load()).length;
}

// Uploads saved readings, oldest first, in small batches. A batch is removed from the phone
// only after the server confirms it saved.
export async function clearOutbox() {
  queue = [];
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

// `skip` holds unit codes that aren't linked to the account yet. Their readings wait on the phone.
export async function flushPending(skip: Set<string> = new Set()): Promise<{ sent: number; left: number; error?: string }> {
  const q = await load();
  if (flushing || !q.some((p) => !skip.has(p.code))) return { sent: 0, left: q.length };
  flushing = true;
  let sent = 0;
  try {
    for (let i = 0; i < 60; i++) {
      const first = q.find((p) => !skip.has(p.code));
      if (!first) break;
      const code = first.code;
      const batch = q.filter((p) => p.code === code).slice(0, BATCH);

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 10000);
      let error: { code?: string; message: string } | null = null;
      try {
        const res = await supabase
          .rpc('sync_readings', {
            p_code: code,
            p_readings: batch.map((p) => ({ raw: p.raw, running: p.running, t: p.t })),
          })
          .abortSignal(ctrl.signal);
        error = res.error;
      } catch (e) {
        error = { message: e instanceof Error ? e.message : 'offline' };
      } finally {
        clearTimeout(timer);
      }

      // 42501 means this unit isn't on this account (for example it was removed). Retrying
      // would never work, so those readings are dropped. Any other error: keep them and try later.
      if (error && error.code !== '42501') return { sent, left: q.length, error: error.message };

      const gone = new Set(batch);
      for (let k = q.length - 1; k >= 0; k--) if (gone.has(q[k])) q.splice(k, 1);
      sent += batch.length;
      await save();
    }
    return { sent, left: q.length };
  } finally {
    flushing = false;
  }
}

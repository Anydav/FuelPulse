import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';

// Pairing happens on the phone first, with no internet needed. The link to the user's account
// (the "claim") is sent to Supabase later, when the phone next has internet.
const KEY = 'fp_pairings_v1';

export type Pairing = {
  code: string;
  name: string;
  usage: string;
  model: string | null;
  tank: number;
  calSlope: number | null;
  calOffset: number | null;
  createdAt: string;
};

export const localId = (code: string) => `local:${code}`;
export const isLocalId = (id: string | null | undefined) => !!id && id.startsWith('local:');

export async function getPairings(): Promise<Pairing[]> {
  try {
    const saved = await AsyncStorage.getItem(KEY);
    return saved ? (JSON.parse(saved) as Pairing[]) : [];
  } catch {
    return [];
  }
}

async function write(list: Pairing[]) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage unavailable: nothing more we can do here.
  }
}

export async function savePairing(p: Pairing) {
  const list = (await getPairings()).filter((x) => x.code !== p.code);
  list.push(p);
  await write(list);
}

export async function updatePairing(code: string, patch: Partial<Pairing>) {
  const list = await getPairings();
  await write(list.map((p) => (p.code === code ? { ...p, ...patch } : p)));
}

export async function clearPairings() {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

function timeout(ms: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return { signal: ctrl.signal, done: () => clearTimeout(timer) };
}

let running = false;

// Sends waiting pairings to Supabase: claims the unit, then saves the name, tank and calibration.
// Returns how many are still waiting.
export async function completePairings(): Promise<number> {
  const list = await getPairings();
  if (list.length === 0 || running) return list.length;
  const { data: sess } = await supabase.auth.getSession();
  if (!sess.session) return list.length; // not signed in yet

  running = true;
  try {
    const waiting: Pairing[] = [];
    for (const p of list) {
      let genId: string | null = null;
      let drop = false;
      let keep = false;

      const t = timeout(8000);
      try {
        const res = await supabase
          .rpc('claim_unit', {
            p_code: p.code,
            p_name: p.name,
            p_usage: p.usage,
            p_model: p.model,
            p_tank: p.tank,
          })
          .abortSignal(t.signal);
        if (!res.error && res.data) {
          genId = (res.data as { id: string }).id;
        } else if (res.error) {
          const m = res.error.message.toLowerCase();
          if (m.includes('already claimed')) {
            // Maybe it is this person's own unit from an earlier pairing.
            const mine = await supabase
              .from('generators')
              .select('id')
              .eq('unit_code', p.code)
              .eq('archived', false)
              .maybeSingle();
            if (mine.data?.id) genId = mine.data.id as string;
            else drop = true;
          } else if (m.includes('unknown unit') || m.includes('up to 5')) {
            drop = true;
          } else {
            keep = true; // no internet or a temporary problem: try again later
          }
        }
      } catch {
        keep = true;
      } finally {
        t.done();
      }

      if (genId) {
        const patch: Record<string, unknown> = {
          name: p.name,
          usage: p.usage,
          model: p.model,
          tank_litres: p.tank,
        };
        if (p.calSlope != null && p.calOffset != null) {
          patch.cal_slope = p.calSlope;
          patch.cal_offset = p.calOffset;
        }
        const up = await supabase.from('generators').update(patch).eq('id', genId);
        if (up.error) waiting.push(p); // try the details again next time
      } else if (keep || !drop) {
        waiting.push(p);
      }
    }
    await write(waiting);
    return waiting.length;
  } finally {
    running = false;
  }
}

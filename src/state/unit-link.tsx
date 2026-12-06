import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { addPending, flushPending, pendingCount } from '@/lib/outbox';
import { completePairings, getPairings } from '@/lib/pairing';
import { supabase } from '@/lib/supabase';
import { fetchUnit } from '@/lib/unit-link';

// The "local bridge": while the phone is on the unit's Wi-Fi, ask it for a reading every few
// seconds, keep one reading a minute on the phone, and upload them whenever there is internet.
// It also does a quick fuel-loss check on the phone so the warning is instant.

const POLL_MS = 5000;
const STORE_MS = 60 * 1000; // one saved reading per minute
const CHECK_MS = 30 * 1000; // one point for the fuel-loss check per 30 seconds
const GENS_KEY = 'fp_gens_v1';

type GenInfo = {
  code: string;
  slope: number | null;
  offset: number | null;
  tank: number;
  threshold: number;
  serviceUntil: number | null;
};

export type LinkReading = { code: string; raw: number; running: boolean; at: number };
export type LocalAlert = { litres: number; at: number };

type LinkState = {
  connected: boolean; // the phone can reach a unit right now
  reading: LinkReading | null;
  pending: number; // readings saved on the phone, waiting to upload
  syncing: boolean;
  localAlert: LocalAlert | null;
  dismissAlert: () => void;
  syncNow: () => void;
  refresh: () => void; // reload which units belong to this phone (after pairing or calibrating)
};

const Ctx = createContext<LinkState | null>(null);

// Units paired on this phone but not yet linked to the account are included too.
async function withPairings(list: GenInfo[]): Promise<GenInfo[]> {
  const pairs = await getPairings();
  const out = [...list];
  for (const p of pairs) {
    if (out.some((g) => g.code === p.code)) continue;
    out.push({ code: p.code, slope: p.calSlope, offset: p.calOffset, tank: p.tank, threshold: 2, serviceUntil: null });
  }
  return out;
}

async function loadGens(): Promise<GenInfo[]> {
  const { data, error } = await supabase
    .from('generators')
    .select('unit_code,cal_slope,cal_offset,tank_litres,theft_threshold_l,service_until')
    .eq('archived', false);
  if (error || !data) {
    // No internet: use the copy saved last time.
    try {
      const saved = await AsyncStorage.getItem(GENS_KEY);
      return withPairings(saved ? (JSON.parse(saved) as GenInfo[]) : []);
    } catch {
      return withPairings([]);
    }
  }
  const list: GenInfo[] = data
    .filter((g) => g.unit_code)
    .map((g) => ({
      code: g.unit_code as string,
      slope: g.cal_slope,
      offset: g.cal_offset,
      tank: Number(g.tank_litres),
      threshold: Number(g.theft_threshold_l ?? 2),
      serviceUntil: g.service_until ? new Date(g.service_until).getTime() : null,
    }));
  AsyncStorage.setItem(GENS_KEY, JSON.stringify(list)).catch(() => {});
  return withPairings(list);
}

export function UnitLinkProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [reading, setReading] = useState<LinkReading | null>(null);
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [localAlert, setLocalAlert] = useState<LocalAlert | null>(null);

  const gens = useRef<GenInfo[]>([]);
  const gensAt = useRef(0);
  const lastStore = useRef<Record<string, number>>({});
  const lastCheck = useRef<Record<string, number>>({});
  const history = useRef<Record<string, { at: number; litres: number; running: boolean }[]>>({});
  const lastAlertAt = useRef(0);
  const polling = useRef(false);
  const lastFlush = useRef(0);
  const flushRunning = useRef(false);

  const refreshGens = useCallback(async () => {
    gensAt.current = Date.now();
    gens.current = await loadGens();
  }, []);

  const doFlush = useCallback(async (force = false) => {
    if (flushRunning.current) return;
    if (!force && Date.now() - lastFlush.current < 20000) return;
    const waitingPairs = (await getPairings()).length;
    if ((await pendingCount()) === 0 && waitingPairs === 0) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) return; // not signed in yet
    flushRunning.current = true;
    lastFlush.current = Date.now();
    setSyncing(true);
    try {
      // First link any units paired offline to the account, then upload their readings.
      if (waitingPairs > 0) {
        await completePairings();
        gens.current = await loadGens();
      }
      const stillUnlinked = new Set((await getPairings()).map((p) => p.code));
      const r = await flushPending(stillUnlinked);
      setPending(r.left);
    } finally {
      flushRunning.current = false;
      setSyncing(false);
    }
  }, []);

  const tick = useCallback(async () => {
    if (polling.current) return;
    polling.current = true;
    try {
      const r = await fetchUnit();
      if (!r) {
        setConnected(false);
      } else {
        const now = Date.now();
        setConnected(true);
        setReading({ code: r.code, raw: r.raw, running: r.running, at: now });

        let g = gens.current.find((x) => x.code === r.code);
        if (!g && now - gensAt.current > 15000) {
          await refreshGens();
          g = gens.current.find((x) => x.code === r.code);
        }

        // Only units linked to this account are saved.
        if (g) {
          if (now - (lastStore.current[r.code] ?? 0) >= STORE_MS) {
            lastStore.current[r.code] = now;
            await addPending({ code: r.code, raw: r.raw, running: r.running, t: new Date(now).toISOString() });
            setPending(await pendingCount());
          }

          // Quick fuel-loss check: same rules as the server, using the phone's own recent readings.
          if (g.slope != null && now - (lastCheck.current[r.code] ?? 0) >= CHECK_MS) {
            lastCheck.current[r.code] = now;
            const litres = Math.max(0, Math.min(g.tank, r.raw * g.slope + (g.offset ?? 0)));
            const h = (history.current[r.code] ?? []).filter((p) => now - p.at <= 40 * 60000);
            h.push({ at: now, litres, running: r.running });
            history.current[r.code] = h;

            const ref = [...h].reverse().find((p) => p.at <= now - 10 * 60000 && p.at >= now - 35 * 60000);
            const ranRecently = h.some((p) => p.running && now - p.at < 10 * 60000);
            const serviceOn = !!g.serviceUntil && g.serviceUntil > now;
            if (
              ref &&
              !r.running &&
              !ranRecently &&
              !serviceOn &&
              ref.litres - litres > g.threshold &&
              now - lastAlertAt.current > 15 * 60000
            ) {
              lastAlertAt.current = now;
              setLocalAlert({ litres: ref.litres - litres, at: now });
            }
          }
        }
      }
    } finally {
      polling.current = false;
    }
    doFlush();
  }, [doFlush, refreshGens]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer) return;
      tick();
      timer = setInterval(tick, POLL_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };

    refreshGens();
    pendingCount().then(setPending);
    start();

    const appSub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        start();
        doFlush(true);
      } else {
        stop();
      }
    });
    const { data: authSub } = supabase.auth.onAuthStateChange(() => {
      refreshGens();
      doFlush(true);
    });
    const gensTimer = setInterval(refreshGens, 5 * 60000);

    return () => {
      stop();
      appSub.remove();
      authSub.subscription.unsubscribe();
      clearInterval(gensTimer);
    };
  }, [tick, doFlush, refreshGens]);

  const value = useMemo<LinkState>(
    () => ({
      connected,
      reading,
      pending,
      syncing,
      localAlert,
      dismissAlert: () => setLocalAlert(null),
      refresh: () => {
        refreshGens();
      },
      syncNow: () => {
        doFlush(true);
      },
    }),
    [connected, reading, pending, syncing, localAlert, doFlush, refreshGens],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUnitLink() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useUnitLink must be used inside UnitLinkProvider');
  return v;
}

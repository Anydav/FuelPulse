import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { getPairings, isLocalId, localId } from '@/lib/pairing';
import { supabase } from '@/lib/supabase';
import { useAppState } from '@/state/app-state';
import { useUnitLink } from '@/state/unit-link';

// A unit that hasn't sent anything for this long counts as offline.
export const OFFLINE_AFTER_MS = 5 * 60 * 1000;
const MAX_GAP_MS = 3 * 60 * 1000; // gaps longer than this aren't counted as "running"
const SERVICE_MS = 24 * 60 * 60 * 1000;

export type GeneratorRow = {
  id: string;
  name: string;
  tank_litres: number;
  unit_code: string | null;
  cal_slope: number | null;
  cal_offset: number | null;
  local_mode: boolean;
  service_until: string | null;
  last_seen: string | null;
};

export type LatestReading = {
  litres: number | null;
  percent: number | null;
  running: boolean;
  created_at: string;
};

type Row = { litres: number | null; running: boolean; created_at: string };

export type HomeData = {
  status: 'loading' | 'empty' | 'ready' | 'error';
  gen: GeneratorRow | null;
  latest: LatestReading | null;
  usedToday: number;
  ranMinutes: number;
  litresPerHour: number | null;
  unseen: number;
  now: number;
  offline: boolean;
  serviceOn: boolean;
  serviceEnds: Date | null;
  calibrated: boolean;
  linked: boolean; // the phone is connected to the unit's Wi-Fi right now
  pending: number; // readings waiting on the phone to upload
  localAlert: { litres: number; at: number } | null;
  dismissAlert: () => void;
  setService: (on: boolean) => Promise<string | null>;
  reload: () => void;
};

// Today's usage: add up the drops while the engine is on (rises are refuels and are ignored),
// and add up the time the engine was running.
function stats(rows: Row[]) {
  let used = 0;
  let ranMs = 0;
  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1];
    const cur = rows[i];
    const dt = new Date(cur.created_at).getTime() - new Date(prev.created_at).getTime();
    if (prev.running && dt <= MAX_GAP_MS) ranMs += dt;
    if (prev.litres != null && cur.litres != null && (prev.running || cur.running)) {
      const drop = prev.litres - cur.litres;
      if (drop > 0) used += drop;
    }
  }
  return { used, ranMinutes: Math.round(ranMs / 60000) };
}

async function readingsSince(generatorId: string, since: Date): Promise<Row[]> {
  // The database returns at most 1000 rows at a time, so fetch in pages.
  const rows: Row[] = [];
  for (let page = 0; page < 4; page++) {
    const { data, error } = await supabase
      .from('readings')
      .select('litres,running,created_at')
      .eq('generator_id', generatorId)
      .gte('created_at', since.toISOString())
      .order('created_at', { ascending: true })
      .range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    rows.push(...(data as Row[]));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

export function useHomeData(): HomeData {
  const { generator, setGenerator } = useAppState();
  const selectedId = generator?.id ?? null;
  const selectedRef = useRef<string | null>(selectedId);
  selectedRef.current = selectedId;
  const shownId = useRef<string | null>(null);

  const [status, setStatus] = useState<HomeData['status']>('loading');
  const [gen, setGen] = useState<GeneratorRow | null>(null);
  const [latest, setLatest] = useState<LatestReading | null>(null);
  const [usedToday, setUsedToday] = useState(0);
  const [ranMinutes, setRanMinutes] = useState(0);
  const [unseen, setUnseen] = useState(0);
  const [now, setNow] = useState(Date.now());
  const loading = useRef(false);

  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      let query = supabase
        .from('generators')
        .select('id,name,tank_litres,unit_code,cal_slope,cal_offset,local_mode,service_until,last_seen')
        .order('created_at', { ascending: true })
        .limit(1);
      const sel = selectedRef.current;
      if (sel && isLocalId(sel)) query = query.eq('unit_code', sel.slice(6));
      else if (sel) query = query.eq('id', sel);
      const { data: genRows, error } = await query;
      if (error) throw error;
      let g = (genRows?.[0] ?? null) as GeneratorRow | null;

      // Not linked to the account yet: show the unit that was paired on this phone.
      if (!g) {
        const pairs = await getPairings();
        const p = (sel && isLocalId(sel) ? pairs.find((x) => localId(x.code) === sel) : null) ?? pairs[0];
        if (p) {
          const local: GeneratorRow = {
            id: localId(p.code),
            name: p.name,
            tank_litres: p.tank,
            unit_code: p.code,
            cal_slope: p.calSlope,
            cal_offset: p.calOffset,
            local_mode: true,
            service_until: null,
            last_seen: null,
          };
          setGen(local);
          setLatest(null);
          setUsedToday(0);
          setRanMinutes(0);
          setUnseen(0);
          setNow(Date.now());
          setStatus('ready');
          shownId.current = local.id;
          if (sel !== local.id) setGenerator({ id: local.id, code: p.code, name: p.name, tankLitres: p.tank });
          return;
        }
        setGen(null);
        setStatus('empty');
        return;
      }

      const midnight = new Date();
      midnight.setHours(0, 0, 0, 0);

      const [latestRes, todayRows, unseenRes] = await Promise.all([
        supabase
          .from('readings')
          .select('litres,percent,running,created_at')
          .eq('generator_id', g.id)
          .order('created_at', { ascending: false })
          .limit(1),
        readingsSince(g.id, midnight),
        supabase.from('alerts').select('id', { count: 'exact', head: true }).eq('generator_id', g.id).eq('seen', false),
      ]);
      if (latestRes.error) throw latestRes.error;

      const s = stats(todayRows);
      setGen(g);
      setLatest((latestRes.data?.[0] ?? null) as LatestReading | null);
      setUsedToday(s.used);
      setRanMinutes(s.ranMinutes);
      setUnseen(unseenRes.count ?? 0);
      setNow(Date.now());
      setStatus('ready');

      // Remember which generator is on screen, for the setup and calibration screens.
      shownId.current = g.id;
      if (selectedRef.current !== g.id) {
        setGenerator({ id: g.id, code: g.unit_code ?? '', name: g.name, tankLitres: g.tank_litres });
      }
    } catch {
      // Keep showing the last known data if we already have some.
      setStatus((prev) => (prev === 'ready' ? 'ready' : 'error'));
    } finally {
      loading.current = false;
    }
  }, [setGenerator]);

  // Load on open, and again if a different generator is picked.
  useEffect(() => {
    if (selectedId && selectedId === shownId.current) return;
    load();
  }, [selectedId, load]);

  // Live updates: new readings, alerts and generator changes refresh Home straight away.
  const genId = gen?.id;
  useEffect(() => {
    if (!genId || isLocalId(genId)) return;
    const channel = supabase
      .channel(`home-${genId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'readings', filter: `generator_id=eq.${genId}` }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts', filter: `generator_id=eq.${genId}` }, () => load())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'generators', filter: `id=eq.${genId}` }, () => load())
      .subscribe();
    // Backup in case the live connection drops: refresh every 30 seconds.
    const timer = setInterval(load, 30000);
    return () => {
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [genId, load]);

  // Keep "x minutes ago" and the offline check fresh.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  // When the phone is on the unit's Wi-Fi, show the unit's live reading instead of the saved one.
  const link = useUnitLink();
  const linked = !!gen && !!link.connected && !!link.reading && gen.unit_code === link.reading.code;
  const liveLatest = useMemo<LatestReading | null>(() => {
    if (!gen || !linked || !link.reading || gen.cal_slope == null) return null;
    const litres = Math.max(0, Math.min(gen.tank_litres, link.reading.raw * gen.cal_slope + (gen.cal_offset ?? 0)));
    return {
      litres,
      percent: Math.round((litres / gen.tank_litres) * 1000) / 10,
      running: link.reading.running,
      created_at: new Date(link.reading.at).toISOString(),
    };
  }, [gen, linked, link.reading]);

  const lastSeen = gen?.last_seen ? new Date(gen.last_seen).getTime() : null;
  const offline = !linked && lastSeen !== null && now - lastSeen > OFFLINE_AFTER_MS;
  const serviceEnds = gen?.service_until ? new Date(gen.service_until) : null;
  const serviceOn = !!serviceEnds && serviceEnds.getTime() > now;

  const hours = ranMinutes / 60;
  const litresPerHour = hours >= 0.25 && usedToday > 0 ? usedToday / hours : null;

  const setService = useCallback(
    async (on: boolean) => {
      if (!gen) return 'No generator';
      if (isLocalId(gen.id)) return 'Link the unit to your account online first.';
      const value = on ? new Date(Date.now() + SERVICE_MS).toISOString() : null;
      setGen({ ...gen, service_until: value }); // show it straight away
      const { error } = await supabase.from('generators').update({ service_until: value }).eq('id', gen.id);
      if (error) {
        setGen(gen); // put it back if saving failed
        return error.message;
      }
      return null;
    },
    [gen],
  );

  return {
    status,
    gen,
    latest: liveLatest ?? latest,
    usedToday,
    ranMinutes,
    litresPerHour,
    unseen,
    now,
    offline,
    serviceOn,
    serviceEnds,
    calibrated: gen?.cal_slope != null,
    linked,
    pending: link.pending,
    localAlert: link.localAlert,
    dismissAlert: link.dismissAlert,
    setService,
    reload: load,
  };
}

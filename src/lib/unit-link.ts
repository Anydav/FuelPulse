// The house unit runs its own Wi-Fi and always answers at this fixed address.
export const UNIT_URL = 'http://192.168.4.1';

export type UnitReading = { code: string; raw: number; running: boolean };

// Asks the unit for its latest reading. Returns null if the phone isn't on the unit's Wi-Fi,
// or if whatever answered isn't a FuelPulse unit.
export async function fetchUnit(timeoutMs = 2500): Promise<UnitReading | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${UNIT_URL}/reading`, { signal: ctrl.signal });
    if (!res.ok) return null;
    const j = await res.json();
    const code = String(j?.code ?? '').toUpperCase();
    if (j?.device !== 'fuelpulse' || !/^FP-[A-Z0-9]{6}$/.test(code)) return null;
    const raw = Number(j.raw);
    if (!Number.isFinite(raw)) return null;
    return { code, raw, running: j.running === true };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

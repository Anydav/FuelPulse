// Sample data for the demo. When the backend is ready, replace these
// values with data fetched from the API — the screens read from here only.

export const user = {
  firstName: 'David',
  fullName: 'David Collins',
  initials: 'DC',
  email: 'david@example.com',
};

export const generator = {
  name: 'Farm gen',
  running: true,
  updatedMinsAgo: 2,
  fuelPercent: 62,
  litres: 9.3,
  tankLitres: 15,
  timeLeft: '6h 40m',
  litresPerHour: 1.4,
  usedTodayLitres: 3.1,
  ranToday: '2h 13m',
  genUnit: { linked: true, battery: 86 },
  houseUnit: { network: '4G', battery: 100 },
  houseUnitCode: 'FP-0421',
  lastReadingTime: '7:52 PM',
  offlineMinutes: 40,
  serviceEnds: '6:00 PM',
};

export const generators = [
  { id: 'farm', name: 'Farm gen', tankLitres: 15, unit: 'FP-0421', fuelPercent: 62 },
  { id: 'shop', name: 'Shop gen', tankLitres: 20, unit: 'FP-0388', fuelPercent: 34 },
];

export const weekStats = { fuelUsed: '29.4 L', hoursRun: '21 h', average: '1.4 L/h' };

export const historyItems = [
  { id: 's1', kind: 'session' as const, title: 'Today, 6:10 – 8:23 PM', sub: 'Ran 2h 13m', amount: '3.1 L' },
  { id: 's2', kind: 'session' as const, title: 'Yesterday, 6:05 – 10:20 PM', sub: 'Ran 4h 15m', amount: '6.0 L' },
  { id: 'r1', kind: 'refuel' as const, title: 'Refuel, Sat 10:05 AM', sub: 'See all refuels', amount: '+10.5 L' },
];

export const session = {
  when: 'Today, 6:10 – 8:23 PM',
  used: '3.1 L',
  duration: '2h 13m',
  start: { litres: 12.4, percent: 83 },
  end: { litres: 9.3, percent: 62 },
  rate: '1.4 L/h',
  compared: 'Normal',
  started: '6:10 PM',
  stopped: '8:23 PM',
};

export const refuels = {
  monthLitres: '46.5 L',
  monthCount: 4,
  items: [
    { id: 'f1', when: 'Sat 7 Nov, 10:05 AM', range: '22% → 92%', amount: '+10.5 L' },
    { id: 'f2', when: 'Tue 3 Nov, 7:20 AM', range: '15% → 95%', amount: '+12.0 L' },
    { id: 'f3', when: 'Fri 30 Oct, 8:45 AM', range: '20% → 93%', amount: '+11.0 L' },
    { id: 'f4', when: 'Mon 26 Oct, 9:10 AM', range: '10% → 97%', amount: '+13.0 L' },
  ],
};

export type AlertKind = 'loss' | 'low' | 'refuel' | 'unusual' | 'offline';

export type AlertItem = {
  id: string;
  kind: AlertKind;
  title: string;
  body: string;
  when: string;
  seen: boolean;
};

export const alerts: AlertItem[] = [
  { id: 'a1', kind: 'loss', title: 'Possible fuel loss', body: '1.8 L dropped while the generator was off.', when: '2:14 AM', seen: false },
  { id: 'a2', kind: 'low', title: 'Low fuel', body: '22% left, about 2h 20m of running', when: 'Yesterday', seen: false },
  { id: 'a3', kind: 'refuel', title: 'Refuel logged', body: '+10.5 L added. Add what you paid.', when: 'Sat', seen: true },
  { id: 'a4', kind: 'unusual', title: 'Unusual fuel use', body: '1.9 L/h, about 35% more than usual', when: 'Fri', seen: true },
  { id: 'a5', kind: 'offline', title: 'Tracker offline', body: 'No reading for 15 min. Back at 1:40 PM.', when: 'Thu', seen: true },
];

export const lossAlert = {
  where: 'Farm gen · Today, 2:14 AM',
  title: 'Possible fuel loss',
  body: '1.8 L dropped while the generator was off and service mode was off. Fuel may have been taken from the tank.',
  before: '11.1 L',
  after: '9.3 L',
  gen: 'Off',
};

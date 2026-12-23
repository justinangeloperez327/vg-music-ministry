export const ROLES = [
  'Lead vocal',
  '2nd lead vocal',
  'Drums',
  'Lead guitar',
  'Rhythm guitar',
  'Keyboard',
  'Bass guitar',
  'Acoustic guitar',
  'Backup vocal',
  'Percussion',
  'Strings',
  'Brass or woodwind',
] as const;
export type Role = (typeof ROLES)[number];

export const SKILLS = ['Beginner', 'Intermediate', 'Advanced'] as const;
export type Skill = (typeof SKILLS)[number];

export const SERVICE_TYPES = ['Sunday service', 'Midweek service', 'Special event'] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export const DEFAULT_LINEUP: Role[] = [
  'Lead vocal',
  '2nd lead vocal',
  'Drums',
  'Lead guitar',
  'Rhythm guitar',
  'Keyboard',
  'Bass guitar',
  'Acoustic guitar',
  'Backup vocal',
  'Backup vocal',
  'Backup vocal',
  'Backup vocal',
];

/** Role names used by earlier versions, which saved data may still have. */
const RENAMED: Record<string, Role> = {
  Keys: 'Keyboard',
  Bass: 'Bass guitar',
  'Electric guitar': 'Lead guitar',
};
const currentRole = (role: Role): Role => RENAMED[role] ?? role;

export interface Member {
  id: string;
  name: string;
  phone: string;
  email: string;
  roles: Role[];
  skill: Skill;
  sample?: boolean;
}

export interface Slot {
  id: string;
  role: Role;
  memberId: string | null;
}

/** Dates are local "YYYY-MM-DD" and times "HH:MM", so they compare as text. */
export interface Service {
  id: string;
  type: ServiceType;
  /** Optional name, such as "Christmas Eve". The type is shown when empty. */
  name: string;
  date: string;
  start: string;
  end: string;
  notes: string;
  slots: Slot[];
  sample?: boolean;
}

/** Days a member cannot serve, both ends included. */
export interface Away {
  id: string;
  memberId: string;
  from: string;
  to: string;
  reason: string;
  sample?: boolean;
}

export interface Data {
  members: Member[];
  services: Service[];
  away: Away[];
}
export type Collection = keyof Data;
export type Item<C extends Collection> = Data[C][number];

export const EMPTY: Data = { members: [], services: [], away: [] };

/** Saved data with today's role names. */
export const upgrade = (data: Data): Data => ({
  ...data,
  members: data.members.map((m) => ({ ...m, roles: [...new Set(m.roles.map(currentRole))] })),
  services: data.services.map((s) => ({
    ...s,
    slots: s.slots.map((x) => ({ ...x, role: currentRole(x.role) })),
  })),
});

/** Slots in the order of ROLES, whatever order they were added in. */
export const inRoleOrder = (slots: Slot[]) =>
  [...slots].sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role));

export const newId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

export const serviceTitle = (s: Pick<Service, 'name' | 'type'>) => s.name.trim() || s.type;

export const makeSlots = (roles: readonly Role[]): Slot[] =>
  roles.map((role) => ({ id: newId(), role, memberId: null }));

// Dates

const pad = (n: number) => String(n).padStart(2, '0');

export const toDate = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const addDays = (iso: string, days: number) => {
  const d = toDate(iso);
  d.setDate(d.getDate() + days);
  return toIso(d);
};
export const nextWeekday = (iso: string, weekday: number) =>
  addDays(iso, (weekday - toDate(iso).getDay() + 7) % 7);

export const formatDate = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en', options).format(toDate(iso));
export const shortDate = (iso: string) =>
  formatDate(iso, { weekday: 'short', month: 'short', day: 'numeric' });
export const formatTime = (time: string) => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
};
export const timeRange = (s: Pick<Service, 'start' | 'end'>) =>
  `${formatTime(s.start)} to ${formatTime(s.end)}`;
export const dateRange = (a: Pick<Away, 'from' | 'to'>) =>
  a.from === a.to ? shortDate(a.from) : `${shortDate(a.from)} to ${shortDate(a.to)}`;

export const byTime = (a: Service, b: Service) =>
  (a.date + a.start).localeCompare(b.date + b.start);

export const isOver = (s: Service, now: Date) => s.date + s.end < toIso(now) + toTime(now);

/** Month as full weeks starting on Sunday. */
export const monthDays = (year: number, month: number) => {
  const first = toIso(new Date(year, month, 1));
  const start = addDays(first, -toDate(first).getDay());
  const last = toIso(new Date(year, month + 1, 0));
  const days: string[] = [];
  for (let d = start; d <= last || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);
  return days;
};

// Conflicts

const overlaps = (a: Service, b: Service) =>
  a.date === b.date && a.start < b.end && b.start < a.end;

/** Reasons a member can't serve at a service, in plain words. Empty when free. */
export const conflictsFor = (memberId: string, service: Service, data: Data): string[] => {
  const away = data.away
    .filter((a) => a.memberId === memberId && a.from <= service.date && service.date <= a.to)
    .map((a) => (a.reason.trim() ? `away: ${a.reason.trim()}` : 'away that day'));
  const booked = data.services
    .filter(
      (s) =>
        s.id !== service.id &&
        overlaps(s, service) &&
        s.slots.some((slot) => slot.memberId === memberId),
    )
    .map((s) => `also at ${serviceTitle(s)}, ${timeRange(s)}`);
  return [...new Set([...away, ...booked])];
};

export const openCount = (s: Service) => s.slots.filter((x) => !x.memberId).length;

export const conflictCount = (s: Service, data: Data) =>
  s.slots.filter((x) => x.memberId && conflictsFor(x.memberId, s, data).length > 0).length;

/** Upcoming services a member is on that fall inside a range of days. */
export const servicesDuring = (memberId: string, from: string, to: string, data: Data) =>
  data.services
    .filter(
      (s) => from <= s.date && s.date <= to && s.slots.some((x) => x.memberId === memberId),
    )
    .sort(byTime);

/** Plain text of one service, for pasting in a group chat. */
export const scheduleText = (s: Service, members: Member[]) => {
  const name = (id: string | null) => members.find((m) => m.id === id)?.name ?? 'open';
  return [
    serviceTitle(s),
    `${formatDate(s.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}, ${timeRange(s)}`,
    '',
    ...inRoleOrder(s.slots).map((x) => `${x.role}: ${name(x.memberId)}`),
    ...(s.notes.trim() ? ['', s.notes.trim()] : []),
  ].join('\n');
};

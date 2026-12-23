import { describe, expect, it } from 'vitest';
import {
  addDays,
  conflictCount,
  conflictsFor,
  formatTime,
  isOver,
  monthDays,
  nextWeekday,
  openCount,
  scheduleText,
  servicesDuring,
  upgrade,
  type Data,
  type Service,
} from './model';
import { sampleData } from './sample';

const service = (id: string, date: string, start: string, end: string, memberId: string | null = null): Service => ({
  id, date, start, end, type: 'Sunday service', name: '', notes: '',
  slots: [{ id: `${id}-1`, role: 'Keyboard', memberId }],
});
const data = (services: Service[], away: Data['away'] = []): Data => ({
  members: [{ id: 'ana', name: 'Ana', phone: '', email: '', roles: ['Keyboard'], skill: 'Advanced' }],
  services,
  away,
});

describe('conflicts', () => {
  it('flags overlapping services on the same day', () => {
    const a = service('a', '2027-01-03', '09:00', '11:00', 'ana');
    const b = service('b', '2027-01-03', '10:30', '12:00', 'ana');
    expect(conflictsFor('ana', a, data([a, b]))).toEqual(['also at Sunday service, 10:30 AM to 12:00 PM']);
    expect(conflictCount(b, data([a, b]))).toBe(1);
  });

  it('allows back-to-back services and other days', () => {
    const a = service('a', '2027-01-03', '09:00', '11:00', 'ana');
    const next = service('b', '2027-01-03', '11:00', '12:00', 'ana');
    const later = service('c', '2027-01-10', '09:00', '11:00', 'ana');
    expect(conflictsFor('ana', a, data([a, next, later]))).toEqual([]);
  });

  it('counts both ends of time away', () => {
    const away = [{ id: 'x', memberId: 'ana', from: '2027-01-03', to: '2027-01-05', reason: 'Family trip' }];
    const on = (date: string) => conflictsFor('ana', service('a', date, '09:00', '11:00'), data([], away));
    expect(on('2027-01-02')).toEqual([]);
    expect(on('2027-01-03')).toEqual(['away: Family trip']);
    expect(on('2027-01-05')).toEqual(['away: Family trip']);
    expect(on('2027-01-06')).toEqual([]);
  });

  it('does not flag one member holding two roles in one service', () => {
    const a = service('a', '2027-01-03', '09:00', '11:00', 'ana');
    a.slots.push({ id: 'a-2', role: 'Lead vocal', memberId: 'ana' });
    expect(conflictCount(a, data([a]))).toBe(0);
  });

  it('finds services already scheduled during new time away', () => {
    const a = service('a', '2027-01-03', '09:00', '11:00', 'ana');
    expect(servicesDuring('ana', '2027-01-01', '2027-01-03', data([a]))).toEqual([a]);
    expect(servicesDuring('ana', '2027-01-04', '2027-01-09', data([a]))).toEqual([]);
  });
});

describe('dates', () => {
  it('crosses months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(nextWeekday('2026-12-22', 0)).toBe('2026-12-27');
    expect(nextWeekday('2026-12-27', 0)).toBe('2026-12-27');
  });
  it('lays months out in full weeks from Sunday', () => {
    const days = monthDays(2027, 0);
    expect(days[0]).toBe('2026-12-27');
    expect(days.at(-1)).toBe('2027-02-06');
    expect(days.length % 7).toBe(0);
  });
  it('formats noon and midnight', () => {
    expect(formatTime('00:05')).toBe('12:05 AM');
    expect(formatTime('12:00')).toBe('12:00 PM');
  });
  it('keeps a service upcoming until it ends', () => {
    const s = service('a', '2026-12-22', '09:00', '11:00');
    expect(isOver(s, new Date(2026, 11, 22, 10, 59))).toBe(false);
    expect(isOver(s, new Date(2026, 11, 22, 11, 1))).toBe(true);
  });
});

it('writes a service as plain text', () => {
  const s = service('a', '2027-01-03', '09:00', '11:00', 'ana');
  s.slots.push({ id: 'a-2', role: 'Drums', memberId: null });
  expect(scheduleText(s, data([]).members)).toBe(
    'Sunday service\nSunday, January 3, 2027, 9:00 AM to 11:00 AM\n\nDrums: open\nKeyboard: Ana',
  );
  expect(openCount(s)).toBe(1);
});

it('sample data shows an open spot and a conflict', () => {
  const d = sampleData('2026-12-22');
  expect(d.services.some((s) => openCount(s) > 0)).toBe(true);
  expect(d.services.some((s) => conflictCount(s, d) > 0)).toBe(true);
  expect(d.services.every((s) => s.date >= '2026-12-22')).toBe(true);
});

it('renames roles saved by earlier versions', () => {
  const old = data([service('a', '2027-01-03', '09:00', '11:00', 'ana')]);
  old.services[0]!.slots[0]!.role = 'Keys' as never;
  old.members[0]!.roles = ['Electric guitar', 'Lead guitar', 'Drums'] as never;
  const now = upgrade(old);
  expect(now.services[0]!.slots[0]).toMatchObject({ role: 'Keyboard', memberId: 'ana' });
  expect(now.members[0]!.roles).toEqual(['Lead guitar', 'Drums']);
});

import { addDays, DEFAULT_LINEUP, nextWeekday, type Data, type Role, type Service } from './model';

/** Invented members and services, dated from today, to show how the app works. */
export const sampleData = (today: string): Data => {
  const people: [string, Role[], Data['members'][number]['skill']][] = [
    ['Grace Villanueva', ['Lead vocal', 'Backup vocal'], 'Advanced'],
    ['Paolo Mercado', ['Lead vocal', 'Acoustic guitar'], 'Advanced'],
    ['Hannah Lim', ['Backup vocal', 'Lead vocal'], 'Intermediate'],
    ['Joy Santiago', ['Backup vocal'], 'Beginner'],
    ['Daniel Cruz', ['Keys'], 'Advanced'],
    ['Miriam Tan', ['Keys', 'Backup vocal'], 'Intermediate'],
    ['Caleb Ramos', ['Acoustic guitar', 'Electric guitar'], 'Intermediate'],
    ['Noel Aquino', ['Bass'], 'Intermediate'],
    ['Joshua Dizon', ['Drums', 'Percussion'], 'Advanced'],
    ['Leah Navarro', ['Strings', 'Backup vocal'], 'Beginner'],
  ];
  const members = people.map(([name, roles, skill], i) => ({
    id: `sample-m${i}`,
    name,
    roles,
    skill,
    phone: `0900 000 00${String(i + 1).padStart(2, '0')}`,
    email: `${name.split(' ')[0]!.toLowerCase()}@example.com`,
    sample: true,
  }));

  const service = (
    n: number,
    details: Pick<Service, 'type' | 'name' | 'date' | 'start' | 'end'>,
    lineup: (number | null)[],
  ): Service => ({
    id: `sample-s${n}`,
    notes: '',
    ...details,
    slots: DEFAULT_LINEUP.map((role, i) => {
      const who = lineup[i];
      return { id: `sample-s${n}-${i}`, role, memberId: who == null ? null : `sample-m${who}` };
    }),
    sample: true,
  });

  const sunday = nextWeekday(addDays(today, 1), 0);
  const wednesday = nextWeekday(addDays(sunday, 1), 3);
  const morning = { type: 'Sunday service' as const, name: '', start: '09:00', end: '11:00' };
  return {
    members,
    services: [
      service(0, { ...morning, date: sunday }, [0, 2, 3, 4, 6, 7, 8]),
      service(1, { type: 'Midweek service', name: '', date: wednesday, start: '19:00', end: '20:30' }, [1, 5, null, 4, 6, 7, null]),
      service(2, { ...morning, date: addDays(sunday, 7) }, [1, 0, 2, 5, 6, 7, 8]),
      service(3, { type: 'Special event', name: 'Youth night', date: addDays(sunday, 13), start: '18:00', end: '20:00' }, [2, 3, null, null, 1, null, 8]),
      service(4, { ...morning, date: addDays(sunday, 14) }, [0, null, 3, 4, null, 7, 8]),
    ],
    away: [
      { id: 'sample-a0', memberId: 'sample-m6', from: addDays(sunday, 5), to: addDays(sunday, 9), reason: 'Family trip', sample: true },
      { id: 'sample-a1', memberId: 'sample-m9', from: addDays(sunday, 14), to: addDays(sunday, 14), reason: '', sample: true },
    ],
  };
};

import { addDays, DEFAULT_LINEUP, nextWeekday, type Data, type Role, type Service } from './model';

/** Invented members and services, dated from today, to show how the app works. */
export const sampleData = (today: string): Data => {
  const people: [string, Role[], Data['members'][number]['skill']][] = [
    ['Grace Villanueva', ['Lead vocal', '2nd lead vocal'], 'Advanced'],
    ['Paolo Mercado', ['2nd lead vocal', 'Lead vocal', 'Acoustic guitar'], 'Advanced'],
    ['Hannah Lim', ['Backup vocal', '2nd lead vocal'], 'Intermediate'],
    ['Joy Santiago', ['Backup vocal'], 'Beginner'],
    ['Daniel Cruz', ['Keyboard'], 'Advanced'],
    ['Miriam Tan', ['Keyboard', 'Backup vocal'], 'Intermediate'],
    ['Caleb Ramos', ['Rhythm guitar', 'Lead guitar'], 'Intermediate'],
    ['Noel Aquino', ['Bass guitar'], 'Intermediate'],
    ['Joshua Dizon', ['Drums', 'Percussion'], 'Advanced'],
    ['Leah Navarro', ['Strings', 'Backup vocal'], 'Beginner'],
    ['Marco Reyes', ['Lead guitar'], 'Advanced'],
    ['Ruth Garcia', ['Acoustic guitar'], 'Intermediate'],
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
      service(0, { ...morning, date: sunday }, [0, 1, 8, 10, 6, 4, 7, 11, 2, 3]),
      service(1, { type: 'Midweek service', name: '', date: wednesday, start: '19:00', end: '20:30' }, [1, null, null, 10, 6, 4, 7, 11, 5, null]),
      service(2, { ...morning, date: addDays(sunday, 7) }, [1, 0, 8, 10, 6, 5, 7, 11, 2, 3]),
      service(3, { type: 'Special event', name: 'Youth night', date: addDays(sunday, 13), start: '18:00', end: '20:00' }, [1, 2, 8, null, 6, null, null, 11, 3, null]),
      service(4, { ...morning, date: addDays(sunday, 14) }, [0, null, 8, 10, 6, 4, 7, null, 3, null]),
    ],
    away: [
      { id: 'sample-a0', memberId: 'sample-m6', from: addDays(sunday, 5), to: addDays(sunday, 9), reason: 'Family trip', sample: true },
      { id: 'sample-a1', memberId: 'sample-m9', from: addDays(sunday, 14), to: addDays(sunday, 14), reason: '', sample: true },
    ],
  };
};

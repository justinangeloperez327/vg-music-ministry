import { useId, useState } from 'react';
import type { Actions } from './App';
import { MemberSelect } from './MemberSelect';
import {
  byTime,
  formatDate,
  formatTime,
  isOver,
  ROLES,
  serviceTitle,
  shortDate,
  toDate,
  type Data,
  type Service,
} from './model';

const monthName = (month: string) =>
  formatDate(`${month}-01`, { month: 'long', year: 'numeric' });

/** One month of services: a row for each service, a column for each spot in the lineup. */
export function TableView({ data, now, actions }: { data: Data; now: Date; actions: Actions }) {
  const id = useId();
  const [chosen, setChosen] = useState('');
  const services = [...data.services].sort(byTime);
  const months = [...new Set(services.map((s) => s.date.slice(0, 7)))];
  const next = services.find((s) => !isOver(s, now));
  const month = months.includes(chosen)
    ? chosen
    : (next?.date.slice(0, 7) ?? months.at(-1) ?? '');
  const position = months.indexOf(month);
  const shown = services.filter((s) => s.date.startsWith(month));

  // A role held by several people, such as backup vocals, takes one column for each.
  const columns = ROLES.map((role) => ({
    role,
    spots: Math.max(0, ...shown.map((s) => s.slots.filter((x) => x.role === role).length)),
  })).filter((c) => c.spots > 0);

  const dates = new Map<string, Service[]>();
  for (const s of shown) dates.set(s.date, [...(dates.get(s.date) ?? []), s]);

  if (services.length === 0) {
    return (
      <section className="wrap page">
        <div className="page-head">
          <h1>Table</h1>
          <button type="button" className="primary" onClick={() => actions.newService()}>Add a service</button>
        </div>
        <p className="none">No services yet. Each one you add gets a row here.</p>
      </section>
    );
  }

  return (
    <section className="page">
      <div className="wrap">
        <div className="page-head">
          <h1>{monthName(month)}</h1>
        </div>
        <p className="lede">Choose a name in any spot to assign it. Choose a time to open that lineup.</p>
        <div className="roster-head">
          <label className="sr" htmlFor={id}>Month</label>
          <select id={id} value={month} onChange={(e) => setChosen(e.target.value)}>
            {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
          </select>
          <button type="button" disabled={position <= 0} onClick={() => setChosen(months[position - 1]!)}>
            Previous
          </button>
          <button type="button" disabled={position >= months.length - 1} onClick={() => setChosen(months[position + 1]!)}>
            Next
          </button>
        </div>
      </div>

      <div className="roster-scroll" key={month} role="region" aria-label={`Lineups for ${monthName(month)}`} tabIndex={0}>
        <table className="roster">
          <thead>
            <tr>
              <th scope="col" className="day-col">Date</th>
              <th scope="col" className="time-col">Time</th>
              {columns.map((c) => (
                <th key={c.role} scope="colgroup" colSpan={c.spots}>
                  {c.spots > 1 ? `${c.role}s` : c.role}
                </th>
              ))}
            </tr>
          </thead>
          {[...dates].map(([date, list]) => (
            <tbody key={date}>
              {list.map((s, i) => (
                <tr key={s.id}>
                  {i === 0 && (
                    <th scope="rowgroup" rowSpan={list.length} className="day-col">
                      <b>{toDate(date).getDate()}</b>
                      <span>{formatDate(date, { weekday: 'short' })}</span>
                    </th>
                  )}
                  <th scope="row" className="time-col">
                    <button
                      type="button"
                      aria-label={`Open lineup, ${serviceTitle(s)}, ${shortDate(s.date)}, ${formatTime(s.start)}`}
                      onClick={() => actions.open({ kind: 'service', id: s.id })}
                    >
                      {formatTime(s.start)}
                      <span>{s.type === 'Sunday service' && !s.name ? `to ${formatTime(s.end)}` : serviceTitle(s)}</span>
                    </button>
                  </th>
                  {columns.flatMap(({ role, spots }) => {
                    const slots = s.slots.filter((x) => x.role === role);
                    return Array.from({ length: spots }, (_, n) => {
                      const slot = slots[n];
                      return slot ? (
                        <td key={slot.id}>
                          <MemberSelect
                            aria-label={`${role}${spots > 1 ? ` ${n + 1}` : ''}, ${shortDate(s.date)}, ${formatTime(s.start)}`}
                            slot={slot}
                            service={s}
                            data={data}
                            onAssign={(memberId) =>
                              void actions.put('services', {
                                ...s,
                                slots: s.slots.map((x) => (x.id === slot.id ? { ...x, memberId } : x)),
                              })
                            }
                          />
                        </td>
                      ) : (
                        <td key={`${role}-${n}`} className="none-here"><span className="sr">Not in this lineup</span></td>
                      );
                    });
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}

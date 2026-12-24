import { useId, useState } from 'react';
import type { Actions } from './App';
import { Dialog } from './Dialog';
import { MemberSelect } from './MemberSelect';
import {
  byTime,
  conflictsFor,
  DEFAULT_LINEUP,
  formatDate,
  formatTime,
  isOver,
  newId,
  ROLES,
  serviceTitle,
  shortDate,
  toDate,
  type Data,
  type Role,
  type Service,
  type Slot,
} from './model';

const monthName = (month: string) =>
  formatDate(`${month}-01`, { month: 'long', year: 'numeric' });

/** One month of services: a row for each service, a column for each role. */
export function TableView({ data, now, actions }: { data: Data; now: Date; actions: Actions }) {
  const id = useId();
  const [chosen, setChosen] = useState('');
  const [picking, setPicking] = useState<{ id: string; role: Role } | null>(null);
  const services = [...data.services].sort(byTime);
  const months = [...new Set(services.map((s) => s.date.slice(0, 7)))];
  const next = services.find((s) => !isOver(s, now));
  const month = months.includes(chosen)
    ? chosen
    : (next?.date.slice(0, 7) ?? months.at(-1) ?? '');
  const position = months.indexOf(month);
  const shown = services.filter((s) => s.date.startsWith(month));

  const columns = ROLES.filter((role) => shown.some((s) => s.slots.some((x) => x.role === role)));
  const pickingService = picking && services.find((s) => s.id === picking.id);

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
        <p className="lede">Choose a spot to assign someone. Choose a time to open that lineup.</p>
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
              {columns.map((role) => (
                <th key={role} scope="col" className={role === 'Backup vocal' ? 'wide' : undefined}>
                  {role === 'Backup vocal' ? 'Backup vocals' : role}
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
                  {columns.map((role) => {
                    const slots = s.slots.filter((x) => x.role === role);
                    const label = `${role}, ${shortDate(s.date)}, ${formatTime(s.start)}`;
                    const [slot] = slots;
                    if (!slot) {
                      return <td key={role} className="none-here"><span className="sr">Not in this lineup</span></td>;
                    }
                    return (
                      <td key={role}>
                        {slots.length > 1 || role === 'Backup vocal' ? (
                          <GroupCell
                            label={label}
                            slots={slots}
                            service={s}
                            data={data}
                            onOpen={() => setPicking({ id: s.id, role })}
                          />
                        ) : (
                          <PersonCell
                            label={label}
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
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>

      {picking && pickingService && (
        <GroupPicker
          role={picking.role}
          service={pickingService}
          data={data}
          onChange={(slots) => void actions.put('services', { ...pickingService, slots })}
          onClose={() => setPicking(null)}
        />
      )}
    </section>
  );
}

const isBusy = (memberId: string, service: Service, data: Data) =>
  conflictsFor(memberId, service, data).length > 0;

/** Small text with the picker laid over it, so the picker can keep a size phones don't zoom in on. */
function PersonCell({ label, slot, service, data, onAssign }: {
  label: string;
  slot: Slot;
  service: Service;
  data: Data;
  onAssign(memberId: string | null): void;
}) {
  const member = data.members.find((m) => m.id === slot.memberId);
  return (
    <div className={`cell${member && isBusy(member.id, service, data) ? ' conflict' : ''}`}>
      <span className={member ? 'person' : 'unfilled'} aria-hidden="true">{member?.name ?? 'Open'}</span>
      <MemberSelect aria-label={label} slot={slot} service={service} data={data} onAssign={onAssign} />
    </div>
  );
}

/** Everyone sharing one role, such as backup vocals. */
function GroupCell({ label, slots, service, data, onOpen }: {
  label: string;
  slots: Slot[];
  service: Service;
  data: Data;
  onOpen(): void;
}) {
  const people = slots.flatMap((x) => data.members.find((m) => m.id === x.memberId) ?? []);
  const open = slots.length - people.length;
  return (
    <button type="button" className="cell" onClick={onOpen}>
      <span className="sr">{label}: </span>
      {people.map((m, i) => (
        <span key={`${m.id}-${i}`}>
          <span className={`person${isBusy(m.id, service, data) ? ' conflict' : ''}`}>{m.name}</span>
          {(i < people.length - 1 || open > 0) && ', '}
        </span>
      ))}
      {open > 0 && <span className="unfilled">{open} open</span>}
    </button>
  );
}

function GroupPicker({ role, service, data, onChange, onClose }: {
  role: Role;
  service: Service;
  data: Data;
  onChange(slots: Slot[]): void;
  onClose(): void;
}) {
  const spots = service.slots.filter((x) => x.role === role);
  const people = [...data.members].sort((a, b) => a.name.localeCompare(b.name));
  const groups = [
    [`Members listed for ${role.toLowerCase()}`, people.filter((m) => m.roles.includes(role))],
    ['Everyone else', people.filter((m) => !m.roles.includes(role))],
  ] as const;

  const add = (memberId: string) => {
    const open = spots.find((x) => !data.members.some((m) => m.id === x.memberId));
    onChange(
      open
        ? service.slots.map((x) => (x.id === open.id ? { ...x, memberId } : x))
        : [...service.slots, { id: newId(), role, memberId }],
    );
  };
  // Spots added beyond the usual number go away again when their person does.
  const remove = (memberId: string) => {
    const extra = spots.length > DEFAULT_LINEUP.filter((r) => r === role).length;
    onChange(
      service.slots.flatMap((x) => {
        if (x.role !== role || x.memberId !== memberId) return [x];
        return extra ? [] : [{ ...x, memberId: null }];
      }),
    );
  };

  return (
    <Dialog title={role === 'Backup vocal' ? 'Backup vocals' : role} onClose={onClose}>
      <p className="when">{shortDate(service.date)}, {formatTime(service.start)}</p>
      <p className="hint">
        {spots.filter((x) => people.some((m) => m.id === x.memberId)).length} of {spots.length} spots filled.
        Choosing more people adds spots.
      </p>
      {people.length === 0 && <p className="none">No members yet. Add them on the Members page first.</p>}
      {groups.map(([label, list]) => list.length > 0 && (
        <fieldset key={label} className="pick-group">
          <legend>{label}</legend>
          {list.map((m) => {
            const conflicts = conflictsFor(m.id, service, data);
            return (
              <label key={m.id}>
                <input
                  type="checkbox"
                  checked={spots.some((x) => x.memberId === m.id)}
                  onChange={(e) => (e.target.checked ? add(m.id) : remove(m.id))}
                />
                <span>
                  {m.name}
                  {conflicts.length > 0 && <small className="warning">{conflicts.join(', ')}</small>}
                </span>
              </label>
            );
          })}
        </fieldset>
      ))}
      <div className="actions">
        <button type="button" className="primary" onClick={onClose}>Done</button>
      </div>
    </Dialog>
  );
}

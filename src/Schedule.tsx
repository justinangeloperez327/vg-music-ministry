import { useId, useState } from 'react';
import type { Actions, Ui } from './App';
import { Stage } from './Stage';
import {
  byTime,
  conflictCount,
  formatDate,
  formatTime,
  isOver,
  monthDays,
  openCount,
  serviceTitle,
  timeRange,
  toDate,
  toIso,
  type Data,
  type Service,
} from './model';

interface Props {
  data: Data;
  now: Date;
  layout: Ui['layout'];
  who: string;
  onLayout(layout: Ui['layout']): void;
  onWho(who: string): void;
  actions: Actions;
}

export function ScheduleView({ data, now, layout, who, onLayout, onWho, actions }: Props) {
  const [past, setPast] = useState(false);
  const whoId = useId();
  const all = [...data.services].sort(byTime);
  const next = all.find((s) => !isOver(s, now));
  const member = data.members.find((m) => m.id === who);
  const mine = member ? all.filter((s) => s.slots.some((x) => x.memberId === who)) : all;
  const listed = past
    ? mine.filter((s) => isOver(s, now)).reverse()
    : mine.filter((s) => !isOver(s, now));
  const openService = (s: Service) => actions.open({ kind: 'service', id: s.id });

  if (all.length === 0) {
    return (
      <section className="hero">
        <div className="wrap empty">
          <h1>Plan your first service</h1>
          <p>Add the people on your team, then add a service and choose who serves in each role.</p>
          <div className="actions">
            {data.members.length === 0 ? (
              <button type="button" className="primary" onClick={actions.newMember}>Add a member</button>
            ) : null}
            <button type="button" className={data.members.length ? 'primary' : ''} onClick={() => actions.newService()}>
              Add a service
            </button>
            {data.members.length === 0 && (
              <button type="button" onClick={actions.loadSample}>Try it with sample data</button>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      {next && (
        <section className="hero" aria-labelledby="next">
          <div className="wrap">
            <div className="hero-text">
              <h1 id="next">{formatDate(next.date, { weekday: 'long', month: 'long', day: 'numeric' })}</h1>
              <p>Next up: {serviceTitle(next)}, {timeRange(next)}</p>
              <button type="button" className="primary" onClick={() => openService(next)}>Edit lineup</button>
            </div>
            <Stage service={next} data={data} onOpen={() => openService(next)} />
          </div>
        </section>
      )}

      <section className="wrap page">
        <div className="page-head">
          <h2>All services</h2>
          <button type="button" className="primary" onClick={() => actions.newService()}>Add a service</button>
        </div>
        <div className="filters">
          <div className="switch" role="group" aria-label="Layout">
            {(['list', 'calendar'] as const).map((x) => (
              <button key={x} type="button" aria-pressed={layout === x} onClick={() => onLayout(x)}>
                {x === 'list' ? 'List' : 'Calendar'}
              </button>
            ))}
          </div>
          <div className="inline">
            <label htmlFor={whoId}>Show</label>
            <select id={whoId} value={member ? who : ''} onChange={(e) => onWho(e.target.value)}>
              <option value="">Everyone</option>
              {[...data.members]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          {layout === 'list' && (
            <label className="tick">
              <input type="checkbox" checked={past} onChange={(e) => setPast(e.target.checked)} />
              Past services
            </label>
          )}
        </div>

        {layout === 'calendar' ? (
          <Calendar services={mine} data={data} today={toIso(now)} onOpen={openService} onAdd={actions.newService} />
        ) : listed.length > 0 ? (
          <ServiceList services={listed} data={data} who={who} onOpen={openService} />
        ) : (
          <p className="none">
            {member
              ? `${member.name} isn’t on any ${past ? 'past' : 'upcoming'} services.`
              : `No ${past ? 'past' : 'upcoming'} services.`}
          </p>
        )}
      </section>
    </>
  );
}

function Status({ service, data }: { service: Service; data: Data }) {
  const open = openCount(service);
  const conflicts = conflictCount(service, data);
  return (
    <span className="status">
      {conflicts > 0 && <span className="tag conflict">{conflicts} {conflicts === 1 ? 'conflict' : 'conflicts'}</span>}
      {open > 0 && <span className="tag">{open === service.slots.length ? 'Nobody assigned' : `${open} open`}</span>}
      {open === 0 && conflicts === 0 && service.slots.length > 0 && <span className="full">Full lineup</span>}
    </span>
  );
}

function ServiceList({ services, data, who, onOpen }: {
  services: Service[];
  data: Data;
  who: string;
  onOpen(s: Service): void;
}) {
  const months = new Map<string, Service[]>();
  for (const s of services) {
    const key = s.date.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), s]);
  }
  // The first two months start open. The rest open on request, so a full year stays easy to scan.
  return [...months].map(([key, list], i) => (
    <details key={key} className="month" open={i < 2}>
      <summary>
        <h3>{formatDate(`${key}-01`, { month: 'long', year: 'numeric' })}</h3>
        <span>{list.length} {list.length === 1 ? 'service' : 'services'}</span>
      </summary>
      <ul className="cards">
        {list.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => onOpen(s)}>
              <span className="date">
                <span>{formatDate(s.date, { weekday: 'short' })}</span>
                <b>{toDate(s.date).getDate()}</b>
                <span>{formatDate(s.date, { month: 'short' })}</span>
              </span>
              <span className="what">
                <strong>{timeRange(s)}</strong>
                <span>{serviceTitle(s)}</span>
                {who && <span>{s.slots.filter((x) => x.memberId === who).map((x) => x.role).join(', ')}</span>}
                <Status service={s} data={data} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  ));
}

function Calendar({ services, data, today, onOpen, onAdd }: {
  services: Service[];
  data: Data;
  today: string;
  onOpen(s: Service): void;
  onAdd(date: string): void;
}) {
  const [shift, setShift] = useState(0);
  const base = toDate(today);
  const first = new Date(base.getFullYear(), base.getMonth() + shift, 1);
  const days = monthDays(first.getFullYear(), first.getMonth());
  const month = toIso(first).slice(0, 7);
  return (
    <div>
      <div className="cal-head">
        <h3 aria-live="polite">{formatDate(toIso(first), { month: 'long', year: 'numeric' })}</h3>
        <button type="button" onClick={() => setShift(shift - 1)}>Previous</button>
        <button type="button" disabled={shift === 0} onClick={() => setShift(0)}>Today</button>
        <button type="button" onClick={() => setShift(shift + 1)}>Next</button>
      </div>
      <div className="cal-days" aria-hidden="true">
        {days.slice(0, 7).map((d) => <span key={d}>{formatDate(d, { weekday: 'short' })}</span>)}
      </div>
      <ol className="cal">
        {days.map((day) => (
          <li key={day} className={`${day.startsWith(month) ? '' : 'other'}${day === today ? ' today' : ''}`}>
            <button
              type="button"
              className="day"
              aria-label={`Add a service on ${formatDate(day, { weekday: 'long', month: 'long', day: 'numeric' })}`}
              onClick={() => onAdd(day)}
            >
              {toDate(day).getDate()}
            </button>
            {services.filter((s) => s.date === day).map((s) => {
              const conflicts = conflictCount(s, data);
              const open = openCount(s);
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`event${conflicts ? ' conflict' : open ? ' has-open' : ''}`}
                  onClick={() => onOpen(s)}
                >
                  <b>{formatTime(s.start)}</b>
                  <span>{serviceTitle(s)}</span>
                  <small>{conflicts ? `${conflicts} ${conflicts === 1 ? 'conflict' : 'conflicts'}` : open ? `${open} open` : 'Full'}</small>
                </button>
              );
            })}
          </li>
        ))}
      </ol>
      <p className="hint">Choose a day number to add a service on that day.</p>
    </div>
  );
}

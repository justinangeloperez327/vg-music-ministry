import { useId, useState } from 'react';
import type { Actions } from './App';
import {
  byTime,
  dateRange,
  isOver,
  ROLES,
  serviceTitle,
  servicesDuring,
  shortDate,
  type Away,
  type Data,
} from './model';

export function MembersView({ data, now, actions }: { data: Data; now: Date; actions: Actions }) {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const id = useId();
  const upcoming = data.services.filter((s) => !isOver(s, now)).sort(byTime);
  const query = search.trim().toLowerCase();
  const members = data.members
    .filter((m) => m.name.toLowerCase().includes(query) && (!role || m.roles.some((r) => r === role)))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section className="wrap page">
      <div className="page-head">
        <h1>Members</h1>
        <button type="button" className="primary" onClick={actions.newMember}>Add a member</button>
      </div>
      {data.members.length === 0 ? (
        <p className="none">No members yet. Add each person with what they sing or play, so you can assign them to services.</p>
      ) : (
        <>
          <div className="filters">
            <div className="inline">
              <label htmlFor={`${id}-q`}>Search</label>
              <input id={`${id}-q`} type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="inline">
              <label htmlFor={`${id}-r`}>Role</label>
              <select id={`${id}-r`} value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="">All roles</option>
                {ROLES.map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
          </div>
          {members.length === 0 && (
            <p className="none">
              No members match.{' '}
              <button type="button" onClick={() => { setSearch(''); setRole(''); }}>Clear filters</button>
            </p>
          )}
          <ul className="people">
            {members.map((m) => {
              const serving = upcoming.filter((s) => s.slots.some((x) => x.memberId === m.id));
              return (
                <li key={m.id}>
                  <div>
                    <strong>{m.name}</strong>
                    <span>{m.roles.join(', ')}</span>
                    <span>{m.skill}</span>
                  </div>
                  <div>
                    {m.phone && <a href={`tel:${m.phone.replace(/[^\d+]/g, '')}`}>{m.phone}</a>}
                    {m.email && <a href={`mailto:${m.email}`}>{m.email}</a>}
                  </div>
                  <div>
                    {serving[0] ? (
                      <>
                        <span>Next: {shortDate(serving[0].date)}</span>
                        <span>{serving.length} upcoming</span>
                      </>
                    ) : (
                      <span>Not scheduled</span>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Edit ${m.name}`}
                    onClick={() => actions.open({ kind: 'edit-member', draft: m, isNew: false })}
                  >
                    Edit
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

export function AwayView({ data, today, actions }: { data: Data; today: string; actions: Actions }) {
  const current = data.away
    .filter((a) => a.to >= today)
    .sort((a, b) => a.from.localeCompare(b.from));
  const name = (a: Away) => data.members.find((m) => m.id === a.memberId)?.name ?? 'Deleted member';
  return (
    <section className="wrap page">
      <div className="page-head">
        <h1>Time away</h1>
        <button
          type="button"
          className="primary"
          onClick={data.members.length ? actions.newAway : actions.newMember}
        >
          {data.members.length ? 'Add time away' : 'Add a member'}
        </button>
      </div>
      <p className="lede">Days when someone can’t serve. The schedule warns you if they’re assigned on those days.</p>
      {current.length === 0 && (
        <p className="none">
          {data.members.length ? 'Everyone is free. Add time away when someone tells you.' : 'Add members first, then the days they can’t serve.'}
        </p>
      )}
      <ul className="people">
        {current.map((a) => {
          const clashes = servicesDuring(a.memberId, a.from, a.to, data).filter((s) => s.date >= today);
          return (
            <li key={a.id}>
              <div>
                <strong>{name(a)}</strong>
                {a.reason && <span>{a.reason}</span>}
              </div>
              <div><span>{dateRange(a)}</span></div>
              <div>
                {clashes.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="tag conflict"
                    onClick={() => actions.open({ kind: 'service', id: s.id })}
                  >
                    Scheduled {shortDate(s.date)}, {serviceTitle(s)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-label={`Edit time away for ${name(a)}`}
                onClick={() => actions.open({ kind: 'edit-away', draft: a, isNew: false })}
              >
                Edit
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

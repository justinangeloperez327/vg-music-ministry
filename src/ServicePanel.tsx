import { useId, useState } from 'react';
import type { Actions } from './App';
import { DeleteButton, Dialog } from './Dialog';
import {
  conflictsFor,
  formatDate,
  newId,
  ROLES,
  scheduleText,
  serviceTitle,
  timeRange,
  type Data,
  type Role,
  type Service,
  type Slot,
} from './model';

export function ServicePanel({ service, data, actions }: {
  service: Service;
  data: Data;
  actions: Actions;
}) {
  const [role, setRole] = useState<Role>('Backup vocal');
  const [text, setText] = useState('');
  const roleId = useId();
  const setSlots = (slots: Slot[]) => void actions.put('services', { ...service, slots });
  const close = () => actions.open(null);

  const copy = async () => {
    const schedule = scheduleText(service, data.members);
    try {
      await navigator.clipboard.writeText(schedule);
      actions.say('Lineup copied. Paste it in your group chat.');
    } catch {
      setText(schedule);
    }
  };

  return (
    <Dialog title={serviceTitle(service)} onClose={close}>
      <p className="when">
        {formatDate(service.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        <br />
        {timeRange(service)}
      </p>
      {service.notes && <p className="notes">{service.notes}</p>}

      <h3>Lineup</h3>
      {service.slots.length === 0 && <p>No roles yet. Add the first one below.</p>}
      <ul className="slots">
        {service.slots.map((slot) => (
          <SlotRow
            key={slot.id}
            slot={slot}
            service={service}
            data={data}
            onAssign={(memberId) =>
              setSlots(service.slots.map((x) => (x.id === slot.id ? { ...x, memberId } : x)))
            }
            onRemove={() => setSlots(service.slots.filter((x) => x.id !== slot.id))}
          />
        ))}
      </ul>
      <div className="add-role">
        <label htmlFor={roleId}>Another role</label>
        <select id={roleId} value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {ROLES.map((r) => <option key={r}>{r}</option>)}
        </select>
        <button type="button" onClick={() => setSlots([...service.slots, { id: newId(), role, memberId: null }])}>
          Add role
        </button>
      </div>

      {text && (
        <div className="field">
          <label htmlFor={`${roleId}-text`}>Copy this lineup</label>
          <textarea id={`${roleId}-text`} readOnly rows={10} value={text} onFocus={(e) => e.target.select()} />
        </div>
      )}
      <div className="actions">
        <button type="button" className="primary" onClick={() => void copy()}>Copy lineup</button>
        <button
          type="button"
          onClick={() => actions.open({ kind: 'edit-service', draft: service, isNew: false, weeks: 1 })}
        >
          Edit details
        </button>
        <DeleteButton
          label="Delete service"
          warning={`Delete ${serviceTitle(service)} on ${formatDate(service.date, { month: 'long', day: 'numeric' })} and its lineup? This can’t be undone.`}
          onDelete={() => void actions.remove('services', service.id).then((ok) => ok && close())}
        />
      </div>
    </Dialog>
  );
}

function SlotRow({ slot, service, data, onAssign, onRemove }: {
  slot: Slot;
  service: Service;
  data: Data;
  onAssign(memberId: string | null): void;
  onRemove(): void;
}) {
  const id = useId();
  const people = [...data.members]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((m) => ({ ...m, conflicts: conflictsFor(m.id, service, data) }));
  const free = people.filter((m) => m.conflicts.length === 0);
  const groups = [
    ['Free for this role', free.filter((m) => m.roles.includes(slot.role))],
    ['Can’t serve', people.filter((m) => m.conflicts.length > 0 && m.roles.includes(slot.role))],
    ['Free, other roles', free.filter((m) => !m.roles.includes(slot.role))],
    ['Can’t serve, other roles', people.filter((m) => m.conflicts.length > 0 && !m.roles.includes(slot.role))],
  ] as const;
  const assigned = people.find((m) => m.id === slot.memberId);
  const otherRoles = service.slots
    .filter((x) => x.id !== slot.id && x.memberId && x.memberId === slot.memberId)
    .map((x) => x.role);

  return (
    <li>
      <label htmlFor={id}>{slot.role}</label>
      <select
        id={id}
        className={assigned ? '' : 'open'}
        value={assigned?.id ?? ''}
        aria-describedby={`${id}-note`}
        onChange={(e) => onAssign(e.target.value || null)}
      >
        <option value="">Open</option>
        {groups.map(([label, list]) =>
          list.length > 0 && (
            <optgroup key={label} label={label}>
              {list.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}{m.conflicts.length > 0 && ` (${m.conflicts.join('; ')})`}
                </option>
              ))}
            </optgroup>
          ),
        )}
      </select>
      <button type="button" className="quiet" aria-label={`Remove ${slot.role}`} onClick={onRemove}>Remove</button>
      <div id={`${id}-note`} className="slot-notes">
        {assigned && assigned.conflicts.length > 0 && (
          <p className="warning">{assigned.name} is {assigned.conflicts.join(' and ')}.</p>
        )}
        {assigned && !assigned.roles.includes(slot.role) && (
          <p className="hint">{slot.role} isn’t on {assigned.name}’s member profile.</p>
        )}
        {otherRoles.length > 0 && <p className="hint">Also on {otherRoles.join(' and ').toLowerCase()} here.</p>}
      </div>
    </li>
  );
}

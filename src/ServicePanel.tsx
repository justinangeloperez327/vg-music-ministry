import { useId, useState } from 'react';
import type { Actions } from './App';
import { DeleteButton, Dialog } from './Dialog';
import { MemberSelect } from './MemberSelect';
import {
  conflictsFor,
  formatDate,
  inRoleOrder,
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
  const [editingRoles, setEditingRoles] = useState(false);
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

      <div className="lineup-head">
        <h3 id={`${roleId}-lineup`}>Lineup</h3>
        <button type="button" className="quiet" aria-pressed={editingRoles} onClick={() => setEditingRoles(!editingRoles)}>
          {editingRoles ? 'Done' : 'Change roles'}
        </button>
      </div>
      {service.slots.length === 0 && <p>No roles yet. Choose “Change roles” to add the first one.</p>}
      {service.slots.length > 0 && (
        <table className="slots" aria-labelledby={`${roleId}-lineup`}>
          <thead>
            <tr>
              <th scope="col">Role</th>
              <th scope="col">Who</th>
              {editingRoles && <th scope="col"><span className="sr">Remove</span></th>}
            </tr>
          </thead>
          <tbody>
            {inRoleOrder(service.slots).map((slot) => (
              <SlotRow
                key={slot.id}
                slot={slot}
                service={service}
                data={data}
                onAssign={(memberId) =>
                  setSlots(service.slots.map((x) => (x.id === slot.id ? { ...x, memberId } : x)))
                }
                onRemove={
                  editingRoles
                    ? () => setSlots(service.slots.filter((x) => x.id !== slot.id))
                    : undefined
                }
              />
            ))}
          </tbody>
        </table>
      )}
      {editingRoles && (
        <div className="add-role">
          <label htmlFor={roleId}>Another role</label>
          <select id={roleId} value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
          <button type="button" onClick={() => setSlots([...service.slots, { id: newId(), role, memberId: null }])}>
            Add role
          </button>
        </div>
      )}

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
  onRemove?: () => void;
}) {
  const id = useId();
  const assigned = data.members.find((m) => m.id === slot.memberId);
  const conflicts = assigned ? conflictsFor(assigned.id, service, data) : [];
  const otherRoles = service.slots
    .filter((x) => x.id !== slot.id && x.memberId && x.memberId === slot.memberId)
    .map((x) => x.role);

  return (
    <tr>
      <th scope="row"><label htmlFor={id}>{slot.role}</label></th>
      <td>
        <MemberSelect
          id={id}
          aria-describedby={`${id}-note`}
          slot={slot}
          service={service}
          data={data}
          onAssign={onAssign}
        />
        <div id={`${id}-note`} className="slot-notes">
          {assigned && conflicts.length > 0 && (
            <p className="warning">{assigned.name} is {conflicts.join(' and ')}.</p>
          )}
          {assigned && !assigned.roles.includes(slot.role) && (
            <p className="hint">{slot.role} isn’t on {assigned.name}’s member profile.</p>
          )}
          {otherRoles.length > 0 && <p className="hint">Also on {otherRoles.join(' and ').toLowerCase()} here.</p>}
        </div>
      </td>
      {onRemove && (
        <td>
          <button type="button" className="quiet" aria-label={`Remove ${slot.role}`} onClick={onRemove}>Remove</button>
        </td>
      )}
    </tr>
  );
}

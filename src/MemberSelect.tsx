import { conflictsFor, type Data, type Service, type Slot } from './model';

interface Props {
  slot: Slot;
  service: Service;
  data: Data;
  onAssign(memberId: string | null): void;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

/** Everyone who could fill a slot, with the people who are free for the role first. */
export function MemberSelect({ slot, service, data, onAssign, ...props }: Props) {
  const people = [...data.members]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((m) => ({ ...m, conflicts: conflictsFor(m.id, service, data) }));
  const free = people.filter((m) => m.conflicts.length === 0);
  const busy = people.filter((m) => m.conflicts.length > 0);
  const groups = [
    ['Free for this role', free.filter((m) => m.roles.includes(slot.role))],
    ['Can’t serve', busy.filter((m) => m.roles.includes(slot.role))],
    ['Free, other roles', free.filter((m) => !m.roles.includes(slot.role))],
    ['Can’t serve, other roles', busy.filter((m) => !m.roles.includes(slot.role))],
  ] as const;
  const assigned = people.find((m) => m.id === slot.memberId);

  return (
    <select
      {...props}
      className={!assigned ? 'open' : assigned.conflicts.length > 0 ? 'conflict' : ''}
      title={assigned?.conflicts.length ? `${assigned.name} is ${assigned.conflicts.join(' and ')}.` : undefined}
      value={assigned?.id ?? ''}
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
  );
}

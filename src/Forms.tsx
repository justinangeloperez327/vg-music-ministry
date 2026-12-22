import { useId, useState, type FormEvent, type ReactNode } from 'react';
import type { Actions, Panel } from './App';
import { DeleteButton, Dialog } from './Dialog';
import {
  addDays,
  newId,
  ROLES,
  SERVICE_TYPES,
  serviceTitle,
  servicesDuring,
  shortDate,
  SKILLS,
  type Data,
  type Member,
  type Service,
} from './model';

type PanelOf<K extends Panel['kind']> = Extract<Panel, { kind: K }>;
type Errors = Record<string, string>;

function Field({ label, error, hint, children }: {
  label: string;
  error?: string;
  hint?: string;
  children(props: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }): ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        ...(error ? { 'aria-invalid': true as const } : {}),
        ...(note ? { 'aria-describedby': `${id}-note` } : {}),
      })}
      {note && <p id={`${id}-note`} className={error ? 'error' : 'hint'}>{note}</p>}
    </div>
  );
}

/** Shows errors after the first save attempt, then keeps them up to date. */
function useSave(errors: Errors, save: () => Promise<void>) {
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setTried(true);
    if (Object.keys(errors).length > 0) {
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid]')?.focus());
      return;
    }
    setSaving(true);
    void save().finally(() => setSaving(false));
  };
  return { shown: tried ? errors : ({} as Errors), saving, onSubmit };
}

export function ServiceForm({ panel, data, actions }: {
  panel: PanelOf<'edit-service'>;
  data: Data;
  actions: Actions;
}) {
  const { draft, isNew, weeks } = panel;
  const change = (patch: Partial<Service>) =>
    actions.open({ ...panel, draft: { ...draft, ...patch } });
  const errors: Errors = {};
  if (!draft.date) errors.date = 'Choose a date.';
  if (!draft.start) errors.start = 'Choose a start time.';
  if (!draft.end) errors.end = 'Choose an end time.';
  else if (draft.end <= draft.start) errors.end = 'Choose an end time after the start time.';
  const back = () => actions.open(isNew ? null : { kind: 'service', id: draft.id });

  const { shown, saving, onSubmit } = useSave(errors, async () => {
    // Someone may have changed the lineup while this form was open.
    const slots = data.services.find((s) => s.id === draft.id)?.slots ?? draft.slots;
    const services: Service[] = [{ ...draft, name: draft.name.trim(), slots }];
    for (let week = 1; isNew && week < weeks; week++) {
      services.push({
        ...services[0]!,
        id: newId(),
        date: addDays(draft.date, week * 7),
        slots: slots.map((x) => ({ ...x, id: newId() })),
      });
    }
    const saved = await Promise.all(services.map((s) => actions.put('services', s)));
    if (saved.every(Boolean)) actions.open({ kind: 'service', id: draft.id });
  });

  return (
    <Dialog title={isNew ? 'Add a service' : 'Edit service'} onClose={back}>
      <form noValidate onSubmit={onSubmit}>
        <Field label="Type">
          {(p) => (
            <select {...p} value={draft.type} onChange={(e) => change({ type: e.target.value as Service['type'] })}>
              {SERVICE_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          )}
        </Field>
        <Field label="Name (optional)" hint="Shown instead of the type, such as Christmas Eve.">
          {(p) => <input {...p} value={draft.name} onChange={(e) => change({ name: e.target.value })} />}
        </Field>
        <Field label="Date" error={shown.date}>
          {(p) => <input {...p} type="date" value={draft.date} onChange={(e) => change({ date: e.target.value })} />}
        </Field>
        <div className="pair">
          <Field label="Starts" error={shown.start}>
            {(p) => <input {...p} type="time" value={draft.start} onChange={(e) => change({ start: e.target.value })} />}
          </Field>
          <Field label="Ends" error={shown.end}>
            {(p) => <input {...p} type="time" value={draft.end} onChange={(e) => change({ end: e.target.value })} />}
          </Field>
        </div>
        {isNew && (
          <Field label="Repeat">
            {(p) => (
              <select {...p} value={weeks} onChange={(e) => actions.open({ ...panel, weeks: Number(e.target.value) })}>
                <option value={1}>Just once</option>
                {[4, 8, 12].map((n) => <option key={n} value={n}>Every week, {n} services</option>)}
              </select>
            )}
          </Field>
        )}
        <Field label="Notes (optional)">
          {(p) => <textarea {...p} rows={3} value={draft.notes} onChange={(e) => change({ notes: e.target.value })} />}
        </Field>
        <div className="actions">
          <button className="primary" disabled={saving}>
            {!isNew ? 'Save changes' : weeks > 1 ? `Add ${weeks} services` : 'Add service'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function MemberForm({ panel, data, actions, onDelete }: {
  panel: PanelOf<'edit-member'>;
  data: Data;
  actions: Actions;
  onDelete(member: Member): Promise<boolean>;
}) {
  const { draft, isNew } = panel;
  const change = (patch: Partial<Member>) =>
    actions.open({ ...panel, draft: { ...draft, ...patch } });
  const close = () => actions.open(null);
  const errors: Errors = {};
  if (!draft.name.trim()) errors.name = 'Enter the member’s name.';
  if (draft.roles.length === 0) errors.roles = 'Choose at least one role.';
  if (draft.email.trim() && !/^\S+@\S+\.\S+$/.test(draft.email.trim()))
    errors.email = 'Use a full address, such as ana@example.com.';

  const { shown, saving, onSubmit } = useSave(errors, async () => {
    const member = {
      ...draft,
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      email: draft.email.trim(),
    };
    if (await actions.put('members', member)) close();
  });
  const serving = data.services.filter((s) => s.slots.some((x) => x.memberId === draft.id)).length;

  return (
    <Dialog title={isNew ? 'Add a member' : 'Edit member'} onClose={close}>
      <form noValidate onSubmit={onSubmit}>
        <Field label="Name" error={shown.name}>
          {(p) => <input {...p} autoComplete="off" value={draft.name} onChange={(e) => change({ name: e.target.value })} />}
        </Field>
        <fieldset aria-describedby={shown.roles ? 'roles-error' : undefined}>
          <legend>Sings or plays</legend>
          <div className="checks">
            {ROLES.map((role, i) => (
              <label key={role}>
                <input
                  type="checkbox"
                  aria-invalid={i === 0 && shown.roles ? true : undefined}
                  checked={draft.roles.includes(role)}
                  onChange={(e) =>
                    change({
                      roles: ROLES.filter((r) => (r === role ? e.target.checked : draft.roles.includes(r))),
                    })
                  }
                />
                {role}
              </label>
            ))}
          </div>
          {shown.roles && <p id="roles-error" className="error">{shown.roles}</p>}
        </fieldset>
        <Field label="Skill level">
          {(p) => (
            <select {...p} value={draft.skill} onChange={(e) => change({ skill: e.target.value as Member['skill'] })}>
              {SKILLS.map((s) => <option key={s}>{s}</option>)}
            </select>
          )}
        </Field>
        <Field label="Phone (optional)">
          {(p) => <input {...p} type="tel" autoComplete="off" value={draft.phone} onChange={(e) => change({ phone: e.target.value })} />}
        </Field>
        <Field label="Email (optional)" error={shown.email}>
          {(p) => <input {...p} type="email" autoComplete="off" value={draft.email} onChange={(e) => change({ email: e.target.value })} />}
        </Field>
        <div className="actions">
          <button className="primary" disabled={saving}>{isNew ? 'Add member' : 'Save changes'}</button>
          {!isNew && (
            <DeleteButton
              label="Delete member"
              warning={`Delete ${draft.name || 'this member'}, their time away${serving ? ` and their spot in ${serving} ${serving === 1 ? 'service' : 'services'}` : ''}? This can’t be undone.`}
              onDelete={() => void onDelete(draft).then((ok) => ok && close())}
            />
          )}
        </div>
      </form>
    </Dialog>
  );
}

export function AwayForm({ panel, data, actions }: {
  panel: PanelOf<'edit-away'>;
  data: Data;
  actions: Actions;
}) {
  const { draft, isNew } = panel;
  const change = (patch: Partial<typeof draft>) =>
    actions.open({ ...panel, draft: { ...draft, ...patch } });
  const close = () => actions.open(null);
  const errors: Errors = {};
  if (!draft.memberId) errors.memberId = 'Choose who is away.';
  if (!draft.from) errors.from = 'Choose the first day.';
  if (!draft.to) errors.to = 'Choose the last day.';
  else if (draft.to < draft.from) errors.to = 'Choose a last day on or after the first day.';
  const { shown, saving, onSubmit } = useSave(errors, async () => {
    if (await actions.put('away', { ...draft, reason: draft.reason.trim() })) close();
  });
  const members = [...data.members].sort((a, b) => a.name.localeCompare(b.name));
  const clashes = servicesDuring(draft.memberId, draft.from, draft.to, data);

  return (
    <Dialog title={isNew ? 'Add time away' : 'Edit time away'} onClose={close}>
      <form noValidate onSubmit={onSubmit}>
        <Field label="Member" error={shown.memberId}>
          {(p) => (
            <select {...p} value={draft.memberId} onChange={(e) => change({ memberId: e.target.value })}>
              <option value="">Choose a member</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          )}
        </Field>
        <div className="pair">
          <Field label="First day" error={shown.from}>
            {(p) => (
              <input
                {...p}
                type="date"
                value={draft.from}
                onChange={(e) =>
                  change({
                    from: e.target.value,
                    to: draft.to < e.target.value ? e.target.value : draft.to,
                  })
                }
              />
            )}
          </Field>
          <Field label="Last day" error={shown.to}>
            {(p) => <input {...p} type="date" value={draft.to} onChange={(e) => change({ to: e.target.value })} />}
          </Field>
        </div>
        <Field label="Reason (optional)" hint="Everyone who can open the schedule can read this.">
          {(p) => <input {...p} value={draft.reason} onChange={(e) => change({ reason: e.target.value })} />}
        </Field>
        {clashes.length > 0 && (
          <div className="warning">
            <p>Already scheduled during these days. Each one will be marked as a conflict:</p>
            <ul>
              {clashes.map((s) => <li key={s.id}>{serviceTitle(s)}, {shortDate(s.date)}</li>)}
            </ul>
          </div>
        )}
        <div className="actions">
          <button className="primary" disabled={saving}>{isNew ? 'Add time away' : 'Save changes'}</button>
          {!isNew && (
            <DeleteButton
              label="Delete time away"
              warning="Delete this time away? The member will show as free on these days."
              onDelete={() => void actions.remove('away', draft.id).then((ok) => ok && close())}
            />
          )}
        </div>
      </form>
    </Dialog>
  );
}

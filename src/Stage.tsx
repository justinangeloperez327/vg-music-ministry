import { conflictsFor, type Data, type Role, type Service, type Slot } from './model';

/** Left to right across the back of the stage, as seen by the congregation. */
const BACK: Role[] = [
  'Keyboard', 'Strings', 'Acoustic guitar', 'Rhythm guitar', 'Drums', 'Percussion', 'Brass or woodwind', 'Lead guitar', 'Bass guitar',
];

const guitar = (
  <>
    <path d="M13.5 10.5 20 4M18 3l3 3" />
    <path d="M12.6 9.8c-1.6-1.4-3.8-1.3-4.7.3-.5.9-1.2 1.3-2.2 1.6-2.9.9-3.6 4.3-1.3 6.6s5.7 1.6 6.6-1.3c.3-1 .7-1.7 1.6-2.2 1.6-.9 1.7-3.1 0-5z" />
    <circle cx="8.8" cy="14.2" r="1.2" />
  </>
);
const drum = (
  <>
    <ellipse cx="12" cy="10" rx="8" ry="3" />
    <path d="M4 10v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7M7 3l4 6M17 3l-4 6" />
  </>
);
const mic = (
  <>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7" />
  </>
);
const ICONS: Record<Role, React.ReactNode> = {
  'Lead vocal': mic,
  '2nd lead vocal': mic,
  'Backup vocal': mic,
  Keyboard: <path d="M3 6h18v12H3zM9 6v12M15 6v12M7.5 6v6h3V6M13.5 6v6h3V6" />,
  'Acoustic guitar': guitar,
  'Lead guitar': guitar,
  'Rhythm guitar': guitar,
  'Bass guitar': guitar,
  Drums: drum,
  Percussion: drum,
  Strings: guitar,
  'Brass or woodwind': <path d="M3 10v4M3 12h12c3 0 4-2 6-5v10c-2-3-3-5-6-5M8 12v4h5v-4M8.5 9v3M11 9v3" />,
};

export function Stage({ service, data, onOpen }: {
  service: Service;
  data: Data;
  onOpen(): void;
}) {
  const back = service.slots
    .filter((s) => BACK.includes(s.role))
    .sort((a, b) => BACK.indexOf(a.role) - BACK.indexOf(b.role));
  const front = service.slots.filter((s) => !BACK.includes(s.role));
  // The leads stand in the middle of the vocal line.
  const leads = front.filter((s) => s.role !== 'Backup vocal');
  const backing = front.filter((s) => s.role === 'Backup vocal');
  const half = Math.ceil(backing.length / 2);
  const row = (slots: Slot[]) =>
    slots.length > 0 && (
      <ul>
        {slots.map((s) => <Spot key={s.id} slot={s} service={service} data={data} onOpen={onOpen} />)}
      </ul>
    );
  return (
    <div className="stage">
      {row(back)}
      {row([...backing.slice(0, half), ...leads, ...backing.slice(half)])}
      {service.slots.length === 0 && <p>No roles in this lineup yet.</p>}
    </div>
  );
}

function Spot({ slot, service, data, onOpen }: {
  slot: Slot;
  service: Service;
  data: Data;
  onOpen(): void;
}) {
  const member = data.members.find((m) => m.id === slot.memberId);
  const conflict = member && conflictsFor(member.id, service, data).length > 0;
  return (
    <li>
      <button type="button" className={`spot${member ? '' : ' open'}`} onClick={onOpen}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[slot.role]}</svg>
        <strong>{member?.name ?? 'Open'}</strong>
        <span>{slot.role}</span>
        {conflict && <em>Conflict</em>}
      </button>
    </li>
  );
}

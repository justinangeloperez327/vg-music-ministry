import { useCallback, useEffect, useRef, useState } from 'react';
import { AwayForm, MemberForm, ServiceForm } from './Forms';
import { AwayView, MembersView } from './People';
import { ScheduleView } from './Schedule';
import { ServicePanel } from './ServicePanel';
import {
  DEFAULT_LINEUP,
  makeSlots,
  newId,
  nextWeekday,
  toIso,
  upgrade,
  type Away,
  type Collection,
  type Data,
  type Item,
  type Member,
  type Service,
} from './model';
import { sampleData } from './sample';
import { TableView } from './Table';
import { openStore, type Store } from './store';

const VIEWS = { schedule: 'Schedule', table: 'Table', members: 'Members', 'time-away': 'Time away' } as const;
type View = keyof typeof VIEWS;

export type Panel =
  | { kind: 'service'; id: string }
  | { kind: 'edit-service'; draft: Service; isNew: boolean; weeks: number }
  | { kind: 'edit-member'; draft: Member; isNew: boolean }
  | { kind: 'edit-away'; draft: Away; isNew: boolean };

export interface Ui {
  panel: Panel | null;
  layout: 'list' | 'calendar';
  who: string;
}

/** What every screen needs to read and change the schedule. */
export interface Actions {
  put<C extends Collection>(collection: C, item: Item<C>): Promise<boolean>;
  remove(collection: Collection, id: string): Promise<boolean>;
  open(panel: Panel | null): void;
  say(message: string): void;
  newService(date?: string): void;
  newMember(): void;
  newAway(): void;
  loadSample(): void;
}

const viewFromHash = (): View => {
  const name = location.hash.slice(1);
  return name in VIEWS ? (name as View) : 'schedule';
};

export function App({ saved }: { saved: Partial<Ui> }) {
  const [data, setData] = useState<Data | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [view, setView] = useState(viewFromHash);
  const [now, setNow] = useState(() => new Date());
  const [ui, setUi] = useState<Ui>({ panel: null, layout: 'list', who: '', ...saved });
  const [shared, setShared] = useState<boolean | null>(null);
  const store = useRef<Store | null>(null);
  const latestUi = useRef(ui);
  latestUi.current = ui;

  useEffect(() => {
    void openStore({ data: (d) => setData(upgrade(d)), problem: setProblem }).then((s) => {
      store.current = s;
      setShared(s?.shared ?? null);
    });
    window.claude?.hot?.snapshot?.(() => latestUi.current);
    const onHash = () => setView(viewFromHash());
    const clock = setInterval(() => setNow(new Date()), 60_000);
    addEventListener('hashchange', onHash);
    return () => {
      removeEventListener('hashchange', onHash);
      clearInterval(clock);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const attempt = useCallback(async (work: (s: Store) => Promise<unknown>) => {
    try {
      if (!store.current) throw new Error('The store is not open yet');
      await work(store.current);
      return true;
    } catch (error) {
      console.error(error);
      setToast('That change wasn’t saved. Check your connection and that you can edit this schedule, then try again.');
      return false;
    }
  }, []);

  if (!data) {
    return (
      <main className="wrap loading" aria-busy={!problem}>
        <p role="status">{problem ?? 'Loading the schedule…'}</p>
        {problem && <button type="button" onClick={() => location.reload()}>Try again</button>}
      </main>
    );
  }

  const open = (panel: Panel | null) => setUi((u) => ({ ...u, panel }));
  const today = toIso(now);
  const actions: Actions = {
    put: (collection, item) => attempt((s) => s.put(collection, item)),
    remove: (collection, id) => attempt((s) => s.remove(collection, id)),
    open,
    say: setToast,
    newService: (date = nextWeekday(today, 0)) =>
      open({
        kind: 'edit-service',
        isNew: true,
        weeks: 1,
        draft: {
          id: newId(), type: 'Sunday service', name: '', date, start: '09:00', end: '11:00',
          notes: '', slots: makeSlots(DEFAULT_LINEUP),
        },
      }),
    newMember: () =>
      open({
        kind: 'edit-member',
        isNew: true,
        draft: { id: newId(), name: '', phone: '', email: '', roles: [], skill: 'Intermediate' },
      }),
    newAway: () =>
      open({
        kind: 'edit-away',
        isNew: true,
        draft: { id: newId(), memberId: '', from: today, to: today, reason: '' },
      }),
    loadSample: () => {
      const sample = sampleData(today);
      void attempt((s) =>
        Promise.all([
          ...sample.members.map((x) => s.put('members', x)),
          ...sample.services.map((x) => s.put('services', x)),
          ...sample.away.map((x) => s.put('away', x)),
        ]),
      );
    },
  };

  const clearSample = () =>
    attempt(async (s) => {
      const gone = new Set(data.members.filter((m) => m.sample).map((m) => m.id));
      // Real services keep their lineup but lose the invented people.
      await Promise.all([
        ...data.services.map((x) =>
          x.sample
            ? s.remove('services', x.id)
            : x.slots.some((slot) => slot.memberId && gone.has(slot.memberId))
              ? s.put('services', withoutMembers(x, gone))
              : null,
        ),
        ...data.away
          .filter((x) => x.sample || gone.has(x.memberId))
          .map((x) => s.remove('away', x.id)),
        ...[...gone].map((id) => s.remove('members', id)),
      ]);
    });

  const deleteMember = (member: Member) =>
    attempt(async (s) => {
      const gone = new Set([member.id]);
      await Promise.all([
        ...data.services
          .filter((x) => x.slots.some((slot) => slot.memberId === member.id))
          .map((x) => s.put('services', withoutMembers(x, gone))),
        ...data.away.filter((x) => x.memberId === member.id).map((x) => s.remove('away', x.id)),
      ]);
      await s.remove('members', member.id);
    });

  const { panel } = ui;
  const openService = panel?.kind === 'service' && data.services.find((s) => s.id === panel.id);
  const hasSample = [...data.members, ...data.services, ...data.away].some((x) => x.sample);

  return (
    <>
      <header className="top">
        <div className="wrap">
          <a className="brand" href="#schedule">VG Music Ministry</a>
          <nav aria-label="Main">
            {(Object.keys(VIEWS) as View[]).map((v) => (
              <a key={v} href={`#${v}`} aria-current={v === view ? 'page' : undefined}>
                {VIEWS[v]}
              </a>
            ))}
          </nav>
        </div>
      </header>

      {problem && <p className="notice" role="alert"><span className="wrap">{problem}</span></p>}

      <main>
        {view === 'schedule' && (
          <ScheduleView
            data={data}
            now={now}
            layout={ui.layout}
            who={ui.who}
            onLayout={(layout) => setUi((u) => ({ ...u, layout }))}
            onWho={(who) => setUi((u) => ({ ...u, who }))}
            actions={actions}
          />
        )}
        {view === 'table' && <TableView data={data} now={now} actions={actions} />}
        {view === 'members' && <MembersView data={data} now={now} actions={actions} />}
        {view === 'time-away' && <AwayView data={data} today={today} actions={actions} />}
      </main>

      {hasSample && (
        <footer className="wrap sample">
          <p>The sample members, services and time away are invented. Anything you added stays when you clear them.</p>
          <button type="button" onClick={() => void clearSample()}>Clear sample data</button>
        </footer>
      )}

      {shared !== null && (
        <p className="wrap saved">
          {shared
            ? 'Changes save to the shared schedule.'
            : 'Changes save in this browser only. Other devices won’t see them.'}
        </p>
      )}

      {openService && (
        <ServicePanel key={openService.id} service={openService} data={data} actions={actions} />
      )}
      {panel?.kind === 'edit-service' && (
        <ServiceForm key={panel.draft.id} panel={panel} data={data} actions={actions} />
      )}
      {panel?.kind === 'edit-member' && (
        <MemberForm key={panel.draft.id} panel={panel} data={data} actions={actions} onDelete={deleteMember} />
      )}
      {panel?.kind === 'edit-away' && (
        <AwayForm key={panel.draft.id} panel={panel} data={data} actions={actions} />
      )}

      <Toast message={toast} />
    </>
  );
}

const withoutMembers = (service: Service, gone: Set<string>): Service => ({
  ...service,
  slots: service.slots.map((x) =>
    x.memberId && gone.has(x.memberId) ? { ...x, memberId: null } : x,
  ),
});

/** A popover, so it stays above an open panel. */
function Toast({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (message) el.showPopover();
  }, [message]);
  return <div ref={ref} className="toast" popover="manual" role="status">{message}</div>;
}

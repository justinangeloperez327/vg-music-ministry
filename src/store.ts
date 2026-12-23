import { EMPTY, type Collection, type Data, type Item } from './model';

/**
 * Where the schedule is saved.
 *
 * - Hosted as a Claude artifact, everyone the page is shared with uses one database.
 *   If it can't be reached the app doesn't open, because a separate copy on this
 *   device would look like the real schedule while its changes went nowhere.
 * - Anywhere else, it stays in this browser's localStorage.
 *
 * To add a server later, write another function that returns a Store.
 */
export interface Store {
  shared: boolean;
  put<C extends Collection>(collection: C, item: Item<C>): Promise<void>;
  remove(collection: Collection, id: string): Promise<void>;
}

export interface Listener {
  data(data: Data): void;
  /** A message to show while something is wrong, or null once it's fixed. */
  problem(message: string | null): void;
}

const COLLECTIONS: Collection[] = ['members', 'services', 'away'];

interface Snapshot {
  docs: { id: string; data(): Record<string, unknown> | undefined }[];
  metadata: { fromCache: boolean };
}
interface Db {
  doc(path: string): { set(data: object): Promise<void>; delete(): Promise<void> };
  collection(path: string): {
    onSnapshot(next: (s: Snapshot) => void, error: (e: unknown) => void): () => void;
  };
}
declare global {
  interface Window {
    claude?: {
      use?(name: string): Promise<unknown>;
      hot?: {
        data?: unknown;
        ready?(start: (data: unknown) => void): void;
        snapshot?(save: () => unknown): void;
      };
    };
  }
}

const onClaude = () =>
  Boolean(window.claude) || location.hostname.endsWith('claudeusercontent.com');

/** Null when the shared schedule can't be reached. The listener has been told why. */
export async function openStore(listener: Listener): Promise<Store | null> {
  if (onClaude()) {
    const db = (await window.claude?.use?.('db').catch(() => null)) as Db | null | undefined;
    if (db) return sharedStore(db, listener);
    listener.problem('The schedule can’t be reached. Open this app in Claude while signed in to the account that owns it, then try again.');
    return null;
  }
  return deviceStore(listener);
}

function sharedStore(db: Db, listener: Listener): Store {
  const data: Data = { ...EMPTY };
  const waiting = new Set<Collection>(COLLECTIONS);
  const timer = setTimeout(
    () => listener.problem('Still loading the schedule. Check your connection.'),
    10_000,
  );

  for (const collection of COLLECTIONS) {
    db.collection(collection).onSnapshot(
      (snapshot) => {
        data[collection] = snapshot.docs.map((d) => ({ ...d.data(), id: d.id })) as never;
        if (!snapshot.metadata.fromCache && waiting.delete(collection) && waiting.size === 0) {
          clearTimeout(timer);
          listener.problem(null);
        }
        if (waiting.size === 0) listener.data({ ...data });
      },
      () => {
        clearTimeout(timer);
        listener.problem('The connection to the schedule was lost. Reload the page to reconnect.');
      },
    );
  }

  // One write at a time for each document, in the order they were made.
  const queues = new Map<string, Promise<void>>();
  const queue = (path: string, write: () => Promise<void>) => {
    const next = (queues.get(path) ?? Promise.resolve()).catch(() => {}).then(write);
    queues.set(path, next);
    return next;
  };
  return {
    shared: true,
    put: (collection, item) => {
      const path = `${collection}/${item.id}`;
      return queue(path, () => db.doc(path).set(item));
    },
    remove: (collection, id) => {
      const path = `${collection}/${id}`;
      return queue(path, () => db.doc(path).delete());
    },
  };
}

const KEY = 'vg-music-ministry:v1';

function deviceStore(listener: Listener): Store {
  const read = (): Data => {
    const saved = localStorage.getItem(KEY);
    return saved ? { ...EMPTY, ...(JSON.parse(saved) as Partial<Data>) } : EMPTY;
  };
  const write = (data: Data) => {
    localStorage.setItem(KEY, JSON.stringify(data));
    listener.data(data);
  };
  try {
    listener.data(read());
  } catch {
    // Leave whatever is saved untouched: put() will fail and say so.
    listener.problem('The saved schedule can’t be read in this browser. Check that site storage is allowed, then reload.');
    listener.data(EMPTY);
  }
  addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) listener.data(read());
  });
  return {
    shared: false,
    put: async (collection, item) => {
      const data = read();
      const list = data[collection] as Item<typeof collection>[];
      const exists = list.some((x) => x.id === item.id);
      write({
        ...data,
        [collection]: exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item],
      });
    },
    remove: async (collection, id) => {
      const data = read();
      write({ ...data, [collection]: data[collection].filter((x) => x.id !== id) });
    },
  };
}

export type QueueEntry = {
  kind: 'trip' | 'stop';
  id: string;
  op: 'save' | 'delete';
  at: string;
};

const sameRecord = (a: QueueEntry, b: QueueEntry): boolean => a.kind === b.kind && a.id === b.id;

export const enqueue = (entries: QueueEntry[], entry: QueueEntry): QueueEntry[] => [
  ...entries.filter((existing) => !sameRecord(existing, entry)),
  entry,
];

export const dropStops = (entries: QueueEntry[], stopIds: string[]): QueueEntry[] =>
  entries.filter((entry) => entry.kind !== 'stop' || !stopIds.includes(entry.id));

export const dequeue = (entries: QueueEntry[], sent: QueueEntry): QueueEntry[] =>
  entries.filter((entry) => !(sameRecord(entry, sent) && entry.at === sent.at && entry.op === sent.op));

const isEntry = (value: unknown): value is QueueEntry => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const entry = value as Record<string, unknown>;
  return (
    (entry.kind === 'trip' || entry.kind === 'stop') &&
    (entry.op === 'save' || entry.op === 'delete') &&
    typeof entry.id === 'string' &&
    typeof entry.at === 'string'
  );
};

export const parseStoredQueue = (value: unknown): QueueEntry[] | null =>
  Array.isArray(value) ? value.filter(isEntry) : null;

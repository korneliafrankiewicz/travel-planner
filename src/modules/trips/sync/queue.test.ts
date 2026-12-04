import { dequeue, dropStops, enqueue, parseStoredQueue, type QueueEntry } from './queue';

const save = (id: string, at = '2027-01-01T10:00:00.000Z', kind: QueueEntry['kind'] = 'trip'): QueueEntry => ({
  kind,
  id,
  op: 'save',
  at,
});
const remove = (id: string, at = '2027-01-01T11:00:00.000Z', kind: QueueEntry['kind'] = 'trip'): QueueEntry => ({
  kind,
  id,
  op: 'delete',
  at,
});

describe('enqueue', () => {
  it('keeps one entry per record, the latest one, moved to the end', () => {
    const entries = enqueue(enqueue([save('a'), save('b')], save('a', '2027-01-01T10:05:00.000Z')), save('c'));

    expect(entries).toEqual([save('b'), save('a', '2027-01-01T10:05:00.000Z'), save('c')]);
  });

  it('lets a delete replace a save', () => {
    expect(enqueue([save('a')], remove('a'))).toEqual([remove('a')]);
  });

  it('treats a trip and a stop with the same id as different records', () => {
    expect(enqueue([save('a')], save('a', undefined, 'stop'))).toHaveLength(2);
  });
});

describe('dropStops', () => {
  it('removes the entries of the given stops only', () => {
    const entries = [save('t1'), save('s1', undefined, 'stop'), remove('s2', undefined, 'stop'), save('s3', undefined, 'stop')];

    expect(dropStops(entries, ['s1', 's2', 't1'])).toEqual([save('t1'), save('s3', undefined, 'stop')]);
  });
});

describe('dequeue', () => {
  it('removes a sent entry', () => {
    expect(dequeue([save('a'), save('b')], save('a'))).toEqual([save('b')]);
  });

  it('keeps an entry that was replaced by a newer change while it was being sent', () => {
    const newer = save('a', '2027-01-01T10:05:00.000Z');

    expect(dequeue([newer], save('a'))).toEqual([newer]);
  });
});

describe('parseStoredQueue', () => {
  it('keeps valid entries and drops malformed ones', () => {
    expect(parseStoredQueue([save('a'), { kind: 'trip' }, null, { ...save('b'), op: 'merge' }])).toEqual([save('a')]);
  });

  it('is null when what was saved is not a list', () => {
    expect(parseStoredQueue({})).toBeNull();
    expect(parseStoredQueue(undefined)).toBeNull();
  });
});

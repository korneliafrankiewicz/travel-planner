import { buildApp, type BuiltApp } from '../app.js';
import { loadConfig, type Config } from '../config.js';
import { createPgliteDatabase, type Database } from '../db/database.js';
import { migrate } from '../db/migrate.js';
import type { Mailer, Recipient } from '../mail/mailer.js';
import type { RoutingProvider } from '../routing/provider.js';

export type SentReset = { to: Recipient; resetUrl: string; token: string };

export type TestApp = BuiltApp & {
  config: Config;
  db: Database;
  sentResets: SentReset[];
  logs: string[];
  advance: (milliseconds: number) => void;
  clock: { now: Date };
  close: () => Promise<void>;
};

type Overrides = Record<string, string>;

let sharedDatabase: Promise<Database> | undefined;

const getTestDatabase = (): Promise<Database> => {
  sharedDatabase ??= (async () => {
    const database = await createPgliteDatabase();
    await migrate(database);
    return database;
  })();
  return sharedDatabase;
};

export const closeTestDatabase = async (): Promise<void> => {
  if (sharedDatabase !== undefined) {
    const database = await sharedDatabase;
    sharedDatabase = undefined;
    await database.close();
  }
};

export const testConfig = (overrides: Overrides = {}): Config =>
  loadConfig({ NODE_ENV: 'test', SCRYPT_N: '16', LOG_LEVEL: 'silent', ...overrides });

type TestAppOptions = {
  captureLogs?: boolean;
  mailer?: Mailer;
  routing?: RoutingProvider;
};

export const createTestApp = async (
  overrides: Overrides = {},
  { captureLogs = false, mailer: customMailer, routing }: TestAppOptions = {},
): Promise<TestApp> => {
  const config = testConfig(captureLogs ? { LOG_LEVEL: 'info', ...overrides } : overrides);
  const db = await getTestDatabase();
  await db.query('TRUNCATE users CASCADE');

  const clock = { now: new Date('2026-12-01T12:00:00.000Z') };
  const sentResets: SentReset[] = [];
  const logs: string[] = [];
  const recordingMailer: Mailer = {
    sendPasswordReset: async (to, resetUrl) => {
      const token = new URL(resetUrl).searchParams.get('token') ?? '';
      sentResets.push({ to, resetUrl, token });
    },
  };

  const built = await buildApp({
    config,
    db,
    mailer: customMailer ?? recordingMailer,
    routing,
    now: () => new Date(clock.now),
    logger: captureLogs,
    logStream: { write: (line) => void logs.push(line) },
  });
  await built.app.ready();

  return {
    ...built,
    config,
    db,
    sentResets,
    logs,
    clock,
    advance: (milliseconds) => {
      clock.now = new Date(clock.now.getTime() + milliseconds);
    },
    close: async () => {
      await built.app.close();
      await built.auth.settled();
    },
  };
};

export const validRegistration = {
  name: 'Anna Nowak',
  email: 'anna@example.com',
  password: 'Secret123',
};

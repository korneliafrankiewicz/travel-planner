import { createHttpAuthService } from './httpAuthService';

export const BASE = 'https://api.example.com';

export const anna = { id: 'u1', name: 'Anna Nowak', email: 'anna@example.com' };

export type Answer = { status: number; text: () => Promise<string> };
export const answer = (status: number, body?: unknown): Answer => ({
  status,
  text: async () => (body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body)),
});

export const errorAnswer = (status: number, code: string) => answer(status, { error: { code, message: 'x' } });

export const makeFetch = (...answers: (Answer | Error)[]) => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchMock = jest.fn(async (input: unknown, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    const next = answers.shift() ?? answer(500);
    if (next instanceof Error) {
      throw next;
    }
    return next as unknown as Response;
  });
  return { fetchMock: fetchMock as unknown as typeof fetch, calls };
};

export const serviceWith = (...answers: (Answer | Error)[]) => {
  const { fetchMock, calls } = makeFetch(...answers);
  return { service: createHttpAuthService({ baseUrl: BASE, fetch: fetchMock }), calls };
};

export const failureOf = async (action: Promise<unknown>): Promise<unknown> => {
  try {
    await action;
  } catch (error) {
    return error;
  }
  return null;
};

export const headersOf = (init: RequestInit) => init.headers as Record<string, string>;

export const setupHttpAuthServiceTests = () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });
};

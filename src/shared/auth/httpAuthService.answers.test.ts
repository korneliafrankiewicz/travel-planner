import {
  answer,
  anna,
  errorAnswer,
  failureOf,
  serviceWith,
  setupHttpAuthServiceTests,
} from './httpAuthServiceTestHelpers';
import { AuthError, type AuthErrorCode } from './types';

setupHttpAuthServiceTests();

describe('the answers', () => {
  it('log in and sign up give the token and the user', async () => {
    const { service } = serviceWith(
      answer(200, { token: 'token-1', user: anna }),
      answer(201, { token: 'token-2', user: anna }),
    );

    expect(await service.signIn({ email: 'a@b.co', password: 'x' })).toEqual({ token: 'token-1', user: anna });
    expect(await service.signUp({ name: 'A', email: 'a@b.co', password: 'x1x1x1x1' })).toEqual({
      token: 'token-2',
      user: anna,
    });
  });

  it('who am I gives the user and nothing else', async () => {
    const { service } = serviceWith(answer(200, { user: anna }));
    expect(await service.getUser('t')).toEqual(anna);
  });

  it('ignores fields it does not know, so the server can add some', async () => {
    const { service } = serviceWith(
      answer(200, { token: 't', user: { ...anna, plan: 'pro' }, extra: true }),
    );

    expect(await service.signIn({ email: 'a@b.co', password: 'x' })).toEqual({ token: 't', user: anna });
  });

  it.each([
    ['nothing', undefined],
    ['text that is not JSON', 'not json'],
    ['null', 'null'],
    ['an empty object', {}],
    ['no token', { user: anna }],
    ['an empty token', { token: '', user: anna }],
    ['a token that is not text', { token: 123, user: anna }],
    ['no user', { token: 't' }],
    ['a user without an id', { token: 't', user: { name: 'A', email: 'a@b.co' } }],
    ['a user with an empty id', { token: 't', user: { id: '', name: 'A', email: 'a@b.co' } }],
    ['a user whose name is not text', { token: 't', user: { id: 'u', name: 5, email: 'a@b.co' } }],
  ])('refuses an answer to log in that holds %s', async (_name, body) => {
    const { service } = serviceWith(answer(200, body));

    const error = await failureOf(service.signIn({ email: 'a@b.co', password: 'x' }));

    expect(error).toBeInstanceOf(AuthError);
    expect(error).toMatchObject({ code: 'unknown' });
  });

  it.each([
    ['nothing', undefined],
    ['no user', {}],
    ['a user that is not an object', { user: 'anna' }],
    ['a user without an id', { user: { name: 'A', email: 'a@b.co' } }],
  ])('refuses an answer to "who am I" that holds %s', async (_name, body) => {
    const { service } = serviceWith(answer(200, body));
    expect(await failureOf(service.getUser('t'))).toMatchObject({ code: 'unknown' });
  });

  it('refuses a success with the wrong status, because it is not the answer that was expected', async () => {
    const { service } = serviceWith(answer(201, { token: 't', user: anna }), answer(200, { token: 't', user: anna }));

    expect(await failureOf(service.signIn({ email: 'a@b.co', password: 'x' }))).toMatchObject({ code: 'unknown' });
    expect(
      await failureOf(service.signUp({ name: 'A', email: 'a@b.co', password: 'x1x1x1x1' })),
    ).toMatchObject({ code: 'unknown' });
  });

  it('does not treat a redirect or an answer of an unexpected kind as success', async () => {
    const { service } = serviceWith(answer(302), answer(200, { ok: true }));

    expect(await failureOf(service.signOut('t'))).toMatchObject({ code: 'unknown' });
    expect(await failureOf(service.confirmPasswordReset('t', 'x1x1x1x1'))).toMatchObject({ code: 'unknown' });
  });
});

describe('the errors of the server', () => {
  const cases: [string, number, string, AuthErrorCode][] = [
    ['wrong email or password', 401, 'invalidCredentials', 'invalidCredentials'],
    ['an email that is taken', 409, 'emailTaken', 'emailTaken'],
    ['a session that is not valid', 401, 'invalidSession', 'invalidSession'],
    ['a reset link that is not valid', 400, 'invalidResetToken', 'invalidResetToken'],
    ['too many requests', 429, 'rateLimited', 'rateLimited'],
    ['input that is not valid', 400, 'validation', 'unknown'],
    ['a failure of the server', 500, 'internal', 'unknown'],
    ['a payload that is too large', 413, 'payloadTooLarge', 'unknown'],
    ['a route that does not exist', 404, 'notFound', 'unknown'],
    ['a code it does not know', 400, 'somethingNew', 'unknown'],
  ];

  it.each(cases)('turns %s into an AuthError', async (_name, status, serverCode, appCode) => {
    const { service } = serviceWith(errorAnswer(status, serverCode));

    const error = await failureOf(service.signIn({ email: 'a@b.co', password: 'x' }));

    expect(error).toBeInstanceOf(AuthError);
    expect((error as AuthError).code).toBe(appCode);
  });

  it('turns an answer of 429 into "wait" even when the body is not the server\'s own (a proxy)', async () => {
    const { service } = serviceWith(answer(429, '<html>Too many requests</html>'), answer(429));

    expect(await failureOf(service.signIn({ email: 'a@b.co', password: 'x' }))).toMatchObject({ code: 'rateLimited' });
    expect(await failureOf(service.signIn({ email: 'a@b.co', password: 'x' }))).toMatchObject({ code: 'rateLimited' });
  });

  it.each([
    ['an error page of a proxy', answer(502, '<html>Bad gateway</html>')],
    ['an empty answer', answer(503)],
    ['an error in another shape', answer(400, { message: 'bad' })],
    ['an error whose code is not text', answer(400, { error: { code: 42 } })],
    ['null', answer(500, 'null')],
  ])('gives "unknown" for %s', async (_name, response) => {
    const { service } = serviceWith(response);
    expect(await failureOf(service.signIn({ email: 'a@b.co', password: 'x' }))).toMatchObject({ code: 'unknown' });
  });

  it('works the same for every call', async () => {
    const { service } = serviceWith(
      errorAnswer(401, 'invalidSession'),
      errorAnswer(401, 'invalidSession'),
      errorAnswer(400, 'invalidResetToken'),
      errorAnswer(429, 'rateLimited'),
      errorAnswer(409, 'emailTaken'),
    );

    expect(await failureOf(service.getUser('t'))).toMatchObject({ code: 'invalidSession' });
    expect(await failureOf(service.signOut('t'))).toMatchObject({ code: 'invalidSession' });
    expect(await failureOf(service.confirmPasswordReset('t', 'x1x1x1x1'))).toMatchObject({ code: 'invalidResetToken' });
    expect(await failureOf(service.requestPasswordReset('a@b.co'))).toMatchObject({ code: 'rateLimited' });
    expect(
      await failureOf(service.signUp({ name: 'A', email: 'a@b.co', password: 'x1x1x1x1' })),
    ).toMatchObject({ code: 'emailTaken' });
  });

  it('does not copy anything from the answer, or from the request, into the error', async () => {
    const { service } = serviceWith(answer(401, { error: { code: 'invalidCredentials', message: 'for anna@example.com' } }));

    const error = (await failureOf(service.signIn({ email: 'anna@example.com', password: 'Secret123' }))) as Error;

    expect(error.message).toBe('invalidCredentials');
    expect(error.message).not.toContain('Secret123');
    expect(error.message).not.toContain('anna@example.com');
  });
});

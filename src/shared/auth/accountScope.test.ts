import { bindAccountScopes, registerAccountScope } from './accountScope';

describe('account scopes', () => {
  it('tells every registered binder whose data to load, in order', async () => {
    const seen: string[] = [];
    const offFirst = registerAccountScope(async (id) => void seen.push(`first:${id}`));
    const offSecond = registerAccountScope(async (id) => void seen.push(`second:${id}`));

    await bindAccountScopes('u1');
    await bindAccountScopes(null);

    expect(seen).toEqual(['first:u1', 'second:u1', 'first:null', 'second:null']);
    offFirst();
    offSecond();
  });

  it('stops telling a binder that was removed', async () => {
    const binder = jest.fn(async () => {});
    registerAccountScope(binder)();

    await bindAccountScopes('u1');

    expect(binder).not.toHaveBeenCalled();
  });

  it('does not let one failing binder stop the others, or the log in', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const after = jest.fn(async () => {});
    const offBroken = registerAccountScope(async () => {
      throw new Error('storage is broken');
    });
    const offAfter = registerAccountScope(after);

    await expect(bindAccountScopes('u1')).resolves.toBeUndefined();

    expect(after).toHaveBeenCalledWith('u1');
    offBroken();
    offAfter();
    jest.restoreAllMocks();
  });
});

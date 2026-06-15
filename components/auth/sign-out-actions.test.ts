const signOutMock = jest.fn();
const enforceServerActionSameOriginMock = jest.fn();

jest.mock('@/auth', () => ({
  signOut: signOutMock,
}));

jest.mock('@/lib/rate-limit/actions', () => ({
  enforceServerActionSameOrigin: enforceServerActionSameOriginMock,
}));

describe('signOutAction', () => {
  beforeEach(() => {
    signOutMock.mockReset();
    enforceServerActionSameOriginMock.mockReset();
    enforceServerActionSameOriginMock.mockResolvedValue({ ok: true });
  });

  it('signs out to the public entry page after same-origin validation', async () => {
    const { signOutAction } = await import('./sign-out-actions');

    await signOutAction();

    expect(enforceServerActionSameOriginMock).toHaveBeenCalledTimes(1);
    expect(signOutMock).toHaveBeenCalledWith({ redirectTo: '/' });
  });

  it('does not sign out when same-origin validation fails', async () => {
    enforceServerActionSameOriginMock.mockResolvedValueOnce({
      message: 'Rejected',
      ok: false,
    });
    const { signOutAction } = await import('./sign-out-actions');

    await signOutAction();

    expect(signOutMock).not.toHaveBeenCalled();
  });
});

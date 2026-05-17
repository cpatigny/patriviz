describe('seed-admin-pagination-users', () => {
  it('parses count, allowlist cadence, and replace mode', async () => {
    const { parseSeedAdminPaginationUsersOptions } =
      await import('./seed-admin-pagination-users.mjs');

    expect(
      parseSeedAdminPaginationUsersOptions([
        'node',
        'script',
        '--count=80',
        '--allowed-every=4',
        '--replace',
      ]),
    ).toEqual({
      allowedEvery: 4,
      count: 80,
      replace: true,
    });
  });

  it('falls back to safe defaults for invalid numeric options', async () => {
    const { parseSeedAdminPaginationUsersOptions } =
      await import('./seed-admin-pagination-users.mjs');

    expect(
      parseSeedAdminPaginationUsersOptions([
        'node',
        'script',
        '--count=0',
        '--allowed-every=-1',
      ]),
    ).toEqual({
      allowedEvery: 3,
      count: 60,
      replace: false,
    });
  });

  it('creates deterministic fake email addresses', async () => {
    const { createFakeAdminPaginationUsers } =
      await import('./seed-admin-pagination-users.mjs');
    const users = createFakeAdminPaginationUsers(2);

    expect(users).toEqual([
      expect.objectContaining({
        email: 'pagination-user-001@example.test',
        index: 1,
        name: '[Dev pagination] Utilisateur 001',
      }),
      expect.objectContaining({
        email: 'pagination-user-002@example.test',
        index: 2,
        name: '[Dev pagination] Utilisateur 002',
      }),
    ]);
  });

  it('selects every nth fake user for allowlisting', async () => {
    const { shouldAllowlistUser } =
      await import('./seed-admin-pagination-users.mjs');

    expect(
      [1, 2, 3, 4, 5, 6].filter((index) => shouldAllowlistUser(index, 3)),
    ).toEqual([3, 6]);
  });
});

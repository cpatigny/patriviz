const ACCESS_DENIED_REDIRECT = '/login?error=AccessDenied';

type AllowlistReader = {
  allowedUser: {
    findUnique(args: {
      where: { email: string };
      select: { id: true };
    }): Promise<{ id: string } | null>;
  };
};

export async function getAllowlistedSignInResult(
  db: AllowlistReader,
  email?: string | null,
) {
  // Normalize once so allowlist entries stay case-insensitive and whitespace-safe.
  const normalizedEmail = email?.trim().toLowerCase();

  if (!normalizedEmail) {
    return ACCESS_DENIED_REDIRECT;
  }

  const allowedUser = await db.allowedUser.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  return allowedUser ? true : ACCESS_DENIED_REDIRECT;
}

export { ACCESS_DENIED_REDIRECT };

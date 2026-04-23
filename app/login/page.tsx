import { auth } from "@/auth";
import { SignInButton } from "@/components/auth-buttons";

export default async function LoginPage() {
  const session = await auth();

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 py-16">
      <section className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="space-y-3">
          <p className="text-sm font-medium uppercase tracking-[0.16em] text-zinc-500">
            Authentication
          </p>
          <h1 className="text-3xl font-semibold text-zinc-950">
            Sign in to Patriviz
          </h1>
          <p className="text-sm leading-6 text-zinc-600">
            Use Google to access the development dashboard and verify the
            NextAuth setup.
          </p>
        </div>

        <div className="mt-8 space-y-4">
          <SignInButton />
          {session?.user ? (
            <p className="text-sm text-zinc-600">
              Signed in as{" "}
              <span className="font-medium text-zinc-950">
                {session.user.email ?? session.user.name ?? "unknown user"}
              </span>
              .
            </p>
          ) : null}
        </div>
      </section>
    </main>
  );
}

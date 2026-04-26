import { auth } from '@/auth';
import { LoginPageContent } from '@/components/login-page/login-page';
import { AUTH_ERROR_CODES } from '@/lib/constants/routes';

type HomePageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function HomePage({ searchParams }: HomePageProps) {
  const session = await auth();
  const { error } = await searchParams;
  const errorCode = Array.isArray(error) ? error[0] : error;

  return (
    <LoginPageContent
      session={session}
      showAccessDenied={errorCode === AUTH_ERROR_CODES.accessDenied}
    />
  );
}

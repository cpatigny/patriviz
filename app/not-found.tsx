import { StatusScreen } from '@/components/errors/status-screen';

const NOT_FOUND_CONTENT = {
  code: '404',
  description:
    'Désolé, la page que vous recherchez n’existe pas ou a été déplacée.',
  title: 'Page non trouvée',
} as const;

export default function NotFound() {
  return (
    <StatusScreen
      code={NOT_FOUND_CONTENT.code}
      title={NOT_FOUND_CONTENT.title}
      description={NOT_FOUND_CONTENT.description}
    />
  );
}

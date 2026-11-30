import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Badge } from '@luiquecruz/ui/badge';
import { Button } from '@luiquecruz/ui/button';
import * as Card from '@luiquecruz/ui/card';
import { Container } from '@luiquecruz/ui/container';
import { useI18n } from '../../i18n';

export interface NotFoundPageProps {
  title?: string;
  description?: string;
}

export function NotFoundPage({ title, description }: NotFoundPageProps) {
  const { t } = useI18n();
  const resolvedTitle = title ?? t('notFound.title');
  const resolvedDescription = description ?? t('notFound.description');

  return (
    <Container className="flex min-h-[60vh] items-center justify-center py-16">
      <Helmet>
        <title>{t('notFound.metaTitle')}</title>
        <meta name="description" content={t('notFound.metaDescription')} />
      </Helmet>

      <Card.Root
        elevation="md"
        className="flex w-full max-w-lg flex-col items-center gap-4 rounded-3xl px-8 py-12 text-center"
      >
        <Badge tone="brand" className="px-3.5 py-1 text-sm font-extrabold tracking-widest">
          {t('notFound.badge')}
        </Badge>
        <h1 className="m-0 text-2xl font-extrabold tracking-tight text-fg-heading sm:text-3xl">
          {resolvedTitle}
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-fg-muted">
          {resolvedDescription}
        </p>
        <Button
          variant="primary"
          size="lg"
          className="mt-2 no-underline"
          render={<Link to="/" />}
        >
          {t('notFound.backToCatalog')}
        </Button>
      </Card.Root>
    </Container>
  );
}

export default NotFoundPage;

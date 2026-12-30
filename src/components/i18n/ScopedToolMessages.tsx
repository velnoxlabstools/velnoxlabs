import { NextIntlClientProvider } from 'next-intl';
import { getScopedToolMessages } from '@/i18n/tool-messages';

interface ScopedToolMessagesProps {
  locale: string;
  slug: string;
  children: React.ReactNode;
}

export async function ScopedToolMessages({ locale, slug, children }: ScopedToolMessagesProps) {
  const messages = await getScopedToolMessages(locale, slug);
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}

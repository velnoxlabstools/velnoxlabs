import { setRequestLocale } from 'next-intl/server';
import JsonFormatterClient from './JsonFormatterClient';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function JsonFormatterRoute({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <JsonFormatterClient />;
}

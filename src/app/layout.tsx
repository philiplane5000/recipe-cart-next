import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { isRTL } from 'react-aria-components';
import { looksSignedIn } from '@/lib/auth/session';
import { preferredLanguage } from '@/lib/preferredLanguage';
import { ClientProviders } from './provider';
import { lora, nunitoSans } from './fonts';
import './globals.css';

import { MainNavigation } from '@/ui/components/organisms/MainNavigation';
import { SiteFooter } from '@/ui/components/organisms/SiteFooter';

export const metadata: Metadata = {
  title: 'Recipe Cart',
  description:
    'A modern web application that simplifies meal planning by allowing users to curate recipes, dynamically generate shopping lists from their weekly meal selections, and more.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const lang = preferredLanguage((await headers()).get('accept-language'));
  return (
    // The font classes must be on <html>: globals.css reads their variables on :root.
    <html
      lang={lang}
      dir={isRTL(lang) ? 'rtl' : 'ltr'}
      className={`${nunitoSans.variable} ${lora.variable}`}
    >
      <body className="antialiased">
        <header className="border-line-subtle h-20 w-full border-b px-2">
          <Navigation />
        </header>

        <main className="mx-auto max-w-7xl px-2">
          <ClientProviders lang={lang}>{children}</ClientProviders>
        </main>

        <footer className="border-line-subtle h-20 w-full border-t px-2">
          <SiteFooter />
        </footer>
      </body>
    </html>
  );
}

/** Separate from the layout, so that the page doesn't wait for the session lookup. */
async function Navigation() {
  return <MainNavigation isSignedIn={await looksSignedIn()} />;
}

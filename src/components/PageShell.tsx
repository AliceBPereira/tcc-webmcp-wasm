import type { ReactNode } from 'react';
import { AppNav } from './AppNav';

type PageShellProps = {
  eyebrow: string;
  title: string;
  children: ReactNode;
};

export function PageShell({ eyebrow, title, children }: PageShellProps) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-x-hidden px-4 py-10 text-[color:var(--ink)] sm:px-6 lg:px-8">
      <div aria-hidden="true" className="paper-grain" />

      <main className="assemblage flex w-full max-w-6xl flex-col items-center gap-6 sm:gap-8">
        <AppNav />

        <header className="scrap-title px-7 py-3 sm:px-10 sm:py-4">
          <p className="text-[0.65rem] font-medium uppercase tracking-[0.26em] text-black/55">{eyebrow}</p>
          <h1 className="mt-1 text-3xl font-semibold lowercase sm:text-4xl">{title}</h1>
        </header>

        {children}
      </main>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { ConverterStudio } from './components/ConverterStudio';
import { GuideAndSpecs } from './components/GuideAndSpecs';
import { FaqAndContact } from './components/FaqAndContact';
import { Footer } from './components/Footer';
import { getUiCopy } from './i18n';
import type { LangCode } from './i18n';

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('y2mp3-theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [lang, setLang] = useState<LangCode>('en');
  const [externalTrigger, setExternalTrigger] = useState<{ value: string; seq: number } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('y2mp3-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  async function handlePasteLink() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    inputRef.current?.focus();

    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = (await navigator.clipboard.readText()).trim();
        if (
          text &&
          /youtube\.com|youtu\.be|facebook\.com|fb\.watch|instagram\.com|instagr\.am|pinterest\.com|pin\.it/i.test(text)
        ) {
          setExternalTrigger((prev) => ({ value: text, seq: (prev?.seq ?? 0) + 1 }));
          return;
        }
      }
    } catch {
      // Clipboard read not permitted; focusing input is fallback
    }
  }

  const copy = getUiCopy(lang);

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 dark:bg-[#0f0f0f] dark:text-neutral-100">
      <Header copy={copy} onPasteLink={() => void handlePasteLink()} />

      <main className="flex-1">
        <ConverterStudio
          copy={copy}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          inputRef={inputRef}
          externalQueryTrigger={externalTrigger}
        />
        <GuideAndSpecs copy={copy} />
        <FaqAndContact copy={copy} />
      </main>

      <Footer lang={lang} onChangeLang={setLang} copy={copy} />
    </div>
  );
}

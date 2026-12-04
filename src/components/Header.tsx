import { ClipboardPaste } from 'lucide-react';
import type { UiCopy } from '../i18n';

interface HeaderProps {
  copy: UiCopy;
  onPasteLink: () => void;
}

export function Header({ copy, onPasteLink }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-neutral-200/80 dark:border-neutral-800 bg-white/95 dark:bg-[#0f0f0f]/95 backdrop-blur-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single clean wordmark */}
        <a
          href="#converter"
          className="inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-neutral-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-md"
        >
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-md bg-red-600 text-white inline-flex items-center justify-center shrink-0"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
              <path d="M8 5.5v13l10-6.5L8 5.5z" />
            </svg>
          </span>
          <span>Y2MP3</span>
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-600 dark:text-neutral-400">
          <a
            href="#converter"
            className="hover:text-neutral-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-1"
          >
            {copy.navConverter}
          </a>
          <a
            href="#how-it-works"
            className="hover:text-neutral-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-1"
          >
            {copy.navHowTo}
          </a>
          <a
            href="#bitrates"
            className="hover:text-neutral-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-1"
          >
            {copy.navFormats}
          </a>
          <a
            href="#faq"
            className="hover:text-neutral-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-1"
          >
            {copy.navFaq}
          </a>
          <a
            href="#contact"
            className="hover:text-neutral-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-1"
          >
            {copy.navContact}
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onPasteLink}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0f0f0f]"
          >
            <ClipboardPaste className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.pasteLinkBtn}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

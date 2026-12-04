import { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { LANGUAGES } from '../i18n';
import type { LangCode, UiCopy } from '../i18n';

interface FooterProps {
  lang: LangCode;
  onChangeLang: (code: LangCode) => void;
  copy: UiCopy;
}

export function Footer({ lang, onChangeLang, copy }: FooterProps) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  const currentLang = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];

  return (
    <footer className="border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f0f0f]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        {/* Top Row: Brand + Nav Links + Language Picker */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-neutral-200/80 dark:border-neutral-800">
          <div className="flex flex-wrap items-center gap-6 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
            <a href="#converter" className="font-display font-bold text-neutral-900 dark:text-white">
              Y2MP3
            </a>
            <a href="#how-it-works" className="hover:text-neutral-900 dark:hover:text-white transition-colors">
              {copy.navHowTo}
            </a>
            <a href="#bitrates" className="hover:text-neutral-900 dark:hover:text-white transition-colors">
              {copy.navFormats}
            </a>
            <a href="#faq" className="hover:text-neutral-900 dark:hover:text-white transition-colors">
              {copy.navFaq}
            </a>
            <a href="#contact" className="hover:text-neutral-900 dark:hover:text-white transition-colors">
              {copy.navContact}
            </a>
          </div>

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              aria-expanded={open}
              aria-haspopup="menu"
              onClick={() => setOpen((v) => !v)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 rounded-xl hover:border-neutral-300 dark:hover:border-neutral-600 transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-neutral-500" aria-hidden="true" />
              <span>{currentLang.label}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-neutral-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {open && (
              <div
                role="menu"
                className="absolute right-0 bottom-full mb-2 w-44 max-h-72 overflow-y-auto rounded-xl bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 shadow-lg py-1 z-50 text-xs sm:text-sm"
              >
                {LANGUAGES.map((item) => {
                  const active = item.code === lang;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onChangeLang(item.code);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 font-semibold'
                          : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      <span>{item.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Language Quick Links Row (matching Y2MP3 footer layout) */}
        <div className="pb-6 border-b border-neutral-200/80 dark:border-neutral-800">
          <div className="flex items-center gap-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-2.5">
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Languages</span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
            {LANGUAGES.map((item) => {
              const active = item.code === lang;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onChangeLang(item.code)}
                  className={`py-0.5 transition-colors cursor-pointer ${
                    active
                      ? 'text-red-600 dark:text-red-400 font-bold underline decoration-2 underline-offset-4'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Legal & Copyright */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500 dark:text-neutral-400">
          <p>{copy.footerCopyright}</p>
          <p className="text-center sm:text-right">{copy.footerDisclaimer}</p>
        </div>
      </div>
    </footer>
  );
}

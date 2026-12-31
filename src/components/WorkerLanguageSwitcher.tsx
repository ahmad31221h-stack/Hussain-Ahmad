import React, { useEffect, useRef, useState } from 'react';
import { Check, Globe } from 'lucide-react';
import {
  WORKER_PORTAL_LANGUAGES,
  WorkerPortalLang,
  getWorkerTranslations,
} from '../lib/workerPortalI18n';

interface WorkerLanguageSwitcherProps {
  lang: WorkerPortalLang;
  onChange: (lang: WorkerPortalLang) => void;
  variant?: 'on-dark' | 'on-light';
  align?: 'end' | 'start';
}

export const WorkerLanguageSwitcher = React.memo(function WorkerLanguageSwitcher({
  lang,
  onChange,
  variant = 'on-dark',
  align = 'end',
}: WorkerLanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const current =
    WORKER_PORTAL_LANGUAGES.find((item) => item.code === lang) ||
    WORKER_PORTAL_LANGUAGES[0];
  const t = getWorkerTranslations(lang);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const btnClass =
    variant === 'on-dark'
      ? 'inline-flex items-center gap-1 h-8 px-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0'
      : 'inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 text-[#0A3B7A] text-[11px] font-bold shadow-xs transition-colors cursor-pointer shrink-0';

  const alignClass =
    align === 'end'
      ? t.dir === 'rtl'
        ? 'left-0'
        : 'right-0'
      : t.dir === 'rtl'
        ? 'right-0'
        : 'left-0';

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={t.selectLanguage}
        title={t.selectLanguage}
        className={btnClass}
      >
        <Globe className="w-3.5 h-3.5 shrink-0" />
        <span className="leading-none">{current.shortCode}</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.selectLanguage}
          dir="ltr"
          className={`absolute top-full mt-1.5 ${alignClass} z-50 w-52 rounded-2xl bg-white border border-slate-200 shadow-[0_14px_36px_rgba(10,59,122,0.22)] overflow-hidden`}
        >
          <div className="px-3.5 py-2 bg-[#F4F8FD] border-b border-slate-200/80 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#0A3B7A]" />
            <span className="text-[11px] font-bold text-[#0A3B7A] truncate">
              {t.selectLanguage}
            </span>
          </div>
          <div className="py-1 max-h-72 overflow-y-auto divide-y divide-slate-100">
            {WORKER_PORTAL_LANGUAGES.map((item) => {
              const active = item.code === lang;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(item.code);
                    setOpen(false);
                  }}
                  className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EDF5FF] text-[#0A3B7A]'
                      : 'text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-bold leading-tight truncate">
                      {item.nativeName}
                    </span>
                    {item.nativeName !== item.englishName && (
                      <span className="text-[10.5px] font-medium text-slate-500 leading-tight">
                        {item.englishName}
                      </span>
                    )}
                  </div>
                  {active && (
                    <Check className="w-4 h-4 text-[#0057C2] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});

import React from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from 'next-i18next';
import { GlobeAltIcon } from '@heroicons/react/24/outline';

const UI_LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'tr', label: 'Türkçe' },
] as const;

interface LanguageSwitcherProps {
  compact?: boolean;
  className?: string;
}

const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  compact = false,
  className = '',
}) => {
  const router = useRouter();
  const { t } = useTranslation('common');
  const currentLocale = router.locale || router.defaultLocale || 'en';

  const handleLocaleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextLocale = event.target.value;
    if (!nextLocale || nextLocale === currentLocale) return;

    document.cookie = `NEXT_LOCALE=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    void router.push(
      { pathname: router.pathname, query: router.query },
      router.asPath,
      { locale: nextLocale }
    );
  };

  return (
    <div
      className={`flex items-center gap-2 ${compact ? '' : 'w-full'} ${className}`}
    >
      <GlobeAltIcon
        className="text-content-placeholder h-4 w-4 shrink-0"
        aria-hidden="true"
      />
      <select
        aria-label={t('language')}
        value={currentLocale}
        onChange={handleLocaleChange}
        className={`select select-bordered select-sm bg-surface text-content text-xs font-medium ${
          compact ? 'w-auto' : 'w-full flex-1'
        }`}
      >
        {UI_LOCALES.map((loc) => (
          <option key={loc.code} value={loc.code}>
            {loc.label}
          </option>
        ))}
      </select>
    </div>
  );
};

export default LanguageSwitcher;

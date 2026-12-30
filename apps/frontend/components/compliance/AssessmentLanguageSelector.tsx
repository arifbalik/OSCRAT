import React, { useState, useMemo } from 'react';
import { useTranslation } from 'next-i18next';
import { FaLanguage, FaPlay, FaRedo } from 'react-icons/fa';
import { OscratOrganizationRole } from '@oscrat/model';
import { useTeamData } from '@/hooks/useTeamData';
import { Button } from '@/components/shared';
import ConfirmationModal from '@/components/oscrat/versions/versionDetails/tabs/allTabs/repository/confirmationModal';
import {
  BUILTIN_COMPLIANCE_LANGUAGES,
  SUPPORTED_LANGUAGES,
  getTranslationNamespaceKey,
  buildTranslationDataKey,
} from '@/components/team/complianceTranslation';
import type { ComplianceType } from '@/lib/compliance/translations';

interface LanguageOption {
  code: string;
  label: string;
  available: boolean;
  hasCustomTranslation: boolean;
}

interface Props {
  teamSlug: string;
  teamRole: OscratOrganizationRole;
  complianceType: ComplianceType;
  isAssessmentStarted?: boolean;
  /**
   * When true the assessment has been completed and the selector switches
   * its primary button to "Reset assessment" (with confirmation) and locks
   * the language picker so the user can't pretend to start fresh without
   * first resetting.
   */
  isAssessmentCompleted?: boolean;
  /** Reset handler invoked after the user confirms the reset dialog. */
  onReset?: () => Promise<void> | void;
  onLanguageSelect: (
    languageCode: string,
    translations: Record<string, string> | null
  ) => void;
}

/**
 * Build available language options from built-in locales and uploaded translations.
 *
 * Built-in locales (e.g. English, Turkish) are always available and can also be
 * overridden with custom organization translations.
 */
function buildLanguageOptions(
  dataList: Array<{ dataKey: string }> | undefined,
  namespaceKey: string
): LanguageOption[] {
  const prefix = `compliance:translation:${namespaceKey}:`;
  const uploadedLanguages = new Set(
    dataList
      ?.filter((d) => d.dataKey.startsWith(prefix))
      .map((d) => d.dataKey.slice(prefix.length)) ?? []
  );

  const builtinOptions: LanguageOption[] = SUPPORTED_LANGUAGES.filter((lang) =>
    BUILTIN_COMPLIANCE_LANGUAGES.has(lang.code)
  ).map((lang) => {
    const hasCustom = uploadedLanguages.has(lang.code);
    return {
      code: lang.code,
      label: hasCustom ? `${lang.label} (Custom)` : `${lang.label} (Default)`,
      available: true,
      hasCustomTranslation: hasCustom,
    };
  });

  // Other languages are only available if uploaded
  const otherLanguages: LanguageOption[] = SUPPORTED_LANGUAGES.filter(
    (lang) => !BUILTIN_COMPLIANCE_LANGUAGES.has(lang.code)
  ).map((lang) => ({
    code: lang.code,
    label: lang.label,
    available: uploadedLanguages.has(lang.code),
    hasCustomTranslation: uploadedLanguages.has(lang.code),
  }));

  return [...builtinOptions, ...otherLanguages];
}

const AssessmentLanguageSelector: React.FC<Props> = ({
  teamSlug,
  teamRole,
  complianceType,
  isAssessmentStarted = false,
  isAssessmentCompleted = false,
  onReset,
  onLanguageSelect,
}) => {
  const { t, i18n } = useTranslation('common');
  const activeLocale = BUILTIN_COMPLIANCE_LANGUAGES.has(i18n.language)
    ? i18n.language
    : 'en';
  const { dataList, isListLoading, fetchDataItem } = useTeamData(teamSlug);
  const [selectedLanguage, setSelectedLanguage] = useState(activeLocale);
  const [isStarting, setIsStarting] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const handleResetConfirm = async () => {
    if (!onReset) {
      setIsResetModalOpen(false);
      return;
    }
    setIsResetting(true);
    try {
      await onReset();
    } finally {
      setIsResetting(false);
      setIsResetModalOpen(false);
    }
  };

  const namespaceKey = getTranslationNamespaceKey(teamRole, complianceType);
  const availableLanguages = useMemo(
    () => buildLanguageOptions(dataList, namespaceKey),
    [dataList, namespaceKey]
  );

  const handleStart = async () => {
    const langInfo = availableLanguages.find(
      (l) => l.code === selectedLanguage
    );

    // Fetch custom translations if uploaded
    if (langInfo?.hasCustomTranslation) {
      setIsStarting(true);
      try {
        const dataKey = buildTranslationDataKey(namespaceKey, selectedLanguage);
        const data = await fetchDataItem(dataKey);
        if (data?.payload) {
          onLanguageSelect(selectedLanguage, JSON.parse(data.payload));
          setIsStarting(false);
          return;
        }
      } catch {
        // Fall through to use default translations
      }
      onLanguageSelect(selectedLanguage, null);
      setIsStarting(false);
      return;
    }

    // If a built-in language differs from the active UI locale, fetch its built-in template
    if (
      BUILTIN_COMPLIANCE_LANGUAGES.has(selectedLanguage) &&
      selectedLanguage !== activeLocale
    ) {
      setIsStarting(true);
      try {
        const resp = await fetch(
          `/api/teams/${encodeURIComponent(teamSlug)}/compliance-translation-template?namespace=${encodeURIComponent(namespaceKey)}&locale=${encodeURIComponent(selectedLanguage)}`
        );
        if (resp.ok) {
          const json = await resp.json();
          if (json?.data) {
            onLanguageSelect(selectedLanguage, json.data);
            setIsStarting(false);
            return;
          }
        }
      } catch {
        // Fall through to default active locale bundle
      }
      onLanguageSelect(selectedLanguage, null);
      setIsStarting(false);
      return;
    }

    // Use already-loaded next-i18next translations for the active locale
    onLanguageSelect(selectedLanguage, null);
  };

  const selectedLang = availableLanguages.find(
    (l) => l.code === selectedLanguage
  );

  const isLanguageLocked = isAssessmentStarted || isAssessmentCompleted;

  return (
    <div className="bg-surface border-line rounded-card mb-6 border p-6">
      <div className="mb-4 flex items-center gap-3">
        <FaLanguage className="text-primary text-2xl" />
        <h3 className="text-h6 font-bold">
          {t('oscrat.ui.compliance-translation.assessment-language')}
        </h3>
      </div>

      <p className="text-b2 text-content-secondary mb-4">
        {t('oscrat.ui.compliance-translation.select-language')}
      </p>

      <div className="flex flex-col gap-4 sm:flex-row">
        <select
          className="select select-bordered bg-surface w-full flex-1"
          value={selectedLanguage}
          onChange={(e) => setSelectedLanguage(e.target.value)}
          disabled={isListLoading || isStarting || isLanguageLocked}
        >
          {availableLanguages.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.label}
              {!lang.available && ' (Not available)'}
            </option>
          ))}
        </select>

        {isAssessmentCompleted ? (
          <Button
            type="button"
            tone="danger"
            variant="primary"
            startIcon={<FaRedo />}
            onClick={() => setIsResetModalOpen(true)}
            disabled={!onReset || isResetting}
            className="min-w-[210px] justify-center whitespace-nowrap"
          >
            {t('oscrat.ui.dashboard.reset-assessment')}
          </Button>
        ) : (
          <Button
            type="button"
            variant="primary"
            startIcon={<FaPlay />}
            onClick={handleStart}
            disabled={isStarting || isListLoading}
            className="min-w-[210px] justify-center whitespace-nowrap"
          >
            {t(
              isAssessmentStarted
                ? 'oscrat.ui.dashboard.continue-assessment'
                : 'oscrat.ui.dashboard.start-assessment'
            )}
          </Button>
        )}
      </div>

      {selectedLang && !selectedLang.available && !isLanguageLocked && (
        <p className="text-c1 text-warning mt-2">
          {t('oscrat.ui.compliance-translation.default-english')}
        </p>
      )}
      {isLanguageLocked && (
        <p className="text-content-muted mt-2 text-xs">
          {t('oscrat.ui.compliance-translation.language-locked')}
        </p>
      )}

      <ConfirmationModal
        isOpen={isResetModalOpen}
        onClose={() => !isResetting && setIsResetModalOpen(false)}
        onConfirm={handleResetConfirm}
        title={t('oscrat.ui.dashboard.reset-assessment-title')}
        message={t('oscrat.ui.dashboard.confirm-reset-assessment')}
        confirmText={t('oscrat.ui.dashboard.reset-assessment')}
        cancelText={t('cancel')}
        isLoading={isResetting}
        variant="warning"
      />
    </div>
  );
};

export default AssessmentLanguageSelector;

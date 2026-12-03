import { useTranslation } from 'react-i18next';

/**
 * Frosted VI / EN language toggle pill shared across Auth, /tien-do, and AdminPortal.
 */
export default function PortalLangToggle({ className = '' }) {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('en') ? 'en' : 'vi';

  const handleToggleLang = () => {
    i18n.changeLanguage(currentLang === 'vi' ? 'en' : 'vi');
  };

  return (
    <button
      type="button"
      className={`portal-lang-toggle${className ? ` ${className}` : ''}`}
      onClick={handleToggleLang}
      aria-label={t('auth.common.langSwitchAria')}
      title={t('auth.common.langSwitchAria')}
      data-testid="portal-lang-toggle"
    >
      <span className={currentLang === 'vi' ? 'is-active' : ''}>VI</span>
      <span className={currentLang === 'en' ? 'is-active' : ''}>EN</span>
    </button>
  );
}

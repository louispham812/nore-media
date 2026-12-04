import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';

/**
 * Frosted VI / EN sliding language toggle pill shared across Auth, /tien-do, and AdminPortal.
 */
export default function PortalLangToggle({ className = '' }) {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('en') ? 'en' : 'vi';

  const handleToggleLang = () => {
    const nextLang = currentLang === 'vi' ? 'en' : 'vi';
    i18n.changeLanguage(nextLang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = nextLang;
    }
  };

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      className={`portal-lang-toggle${className ? ` ${className}` : ''}`}
      onClick={handleToggleLang}
      aria-label={t('auth.common.langSwitchAria')}
      title={t('auth.common.langSwitchAria')}
      data-testid="portal-lang-toggle"
    >
      <motion.div
        className="portal-lang-pill"
        initial={false}
        animate={{ x: currentLang === 'en' ? '100%' : '0%' }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        aria-hidden="true"
      />
      <span className={currentLang === 'vi' ? 'is-active' : ''}>VI</span>
      <span className={currentLang === 'en' ? 'is-active' : ''}>EN</span>
    </motion.button>
  );
}

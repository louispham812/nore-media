import { Link } from 'react-router-dom';

/**
 * Official NORE MEDIA transparent crest (/logo.png) + uppercase Montserrat wordmark,
 * automatically adapting via CSS filter for dark, light, and photography backgrounds.
 */
export default function BrandLogo({
  to = '/',
  section = '',
  onDarkMedia = false,
  size = 'md',
  title = 'Về trang chủ NORE MEDIA',
}) {
  return (
    <Link
      to={to}
      className={`portal-brand is-${size}${onDarkMedia ? ' is-on-media' : ''}`}
      title={title}
    >
      <img
        src="/logo.png"
        alt="NORE MEDIA"
        className="portal-brand-mark"
        width="24"
        height="36"
      />
      <span className="portal-brand-name">NORE MEDIA</span>
      {section && (
        <>
          <span className="portal-brand-sep" aria-hidden="true" />
          <span className="portal-brand-section">{section}</span>
        </>
      )}
    </Link>
  );
}

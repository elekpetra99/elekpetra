"use client";

import { useLanguage } from "./LanguageContext";

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer>
      <div className="footer-grid">
        <div className="footer-name">
          {t.footer.name}
        </div>
        <div className="footer-copy">
          © {new Date().getFullYear()} {t.footer.name}. {t.footer.rights}
        </div>
      </div>
    </footer>
  );
}

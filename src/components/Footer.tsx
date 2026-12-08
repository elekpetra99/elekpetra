"use client";

import { useLanguage } from "./LanguageContext";

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer>
      <div className="footer-grid">
        <div style={{ fontFamily: "var(--font-display)", fontSize: "1.25rem" }}>
          {t.footer.name}
        </div>
        <div style={{ fontSize: "0.875rem", color: "var(--warm-gray)", textAlign: "center" }}>
          © {new Date().getFullYear()} {t.footer.name}. {t.footer.rights}
        </div>
      </div>
    </footer>
  );
}

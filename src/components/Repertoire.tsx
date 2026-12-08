"use client";

import { useLanguage } from "@/components/LanguageContext";
import { pick } from "@/lib/content";

export function Repertoire() {
  const { t, lang, content } = useLanguage();

  return (
    <section id="repertoire" className="section-alt" tabIndex={-1} aria-label={t.masterclasses.title}>
      <div className="repertoire-grid">
        <h2>{t.masterclasses.title}</h2>
        <p className="repertoire-intro">{t.masterclasses.intro}</p>

        <div className="repertoire-list">
          {content.masterclasses.items.map((m, i) => {
            const detail = pick(m.detail, lang);
            return (
              <div key={i} className="repertoire-item mc-item">
                <span className="mc-year">{m.year}</span>
                <div className="mc-body">
                  <span className="repertoire-title">{pick(m.name, lang)}</span>
                  {detail && <span className="repertoire-composer">{detail}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

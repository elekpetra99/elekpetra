"use client";

import { useLanguage } from "@/components/LanguageContext";
import { pick } from "@/lib/content";

export function About() {
  const { t, lang, content } = useLanguage();
  const { studies, collaborations, competitions } = content.about;

  return (
    <section id="about" tabIndex={-1} aria-label={t.about.title}>
      <div className="about-text">
        <h2>{t.about.title}</h2>
        {t.about.bio.map((p, i) => <p key={i}>{p}</p>)}

        <h3>{t.about.studies}</h3>
        {studies.map((s, i) => (
          <div key={i} className="highlight-item">
            <span className="highlight-year">{s.year}</span>
            <span className="highlight-text">{pick(s.text, lang)}</span>
          </div>
        ))}

        <h3>{t.about.collaborations}</h3>
        {collaborations.map((h, i) => (
          <div key={i} className="highlight-item">
            <span className="highlight-year">{h.year}</span>
            <span className="highlight-text">{pick(h.text, lang)}</span>
          </div>
        ))}

        <h3>{t.about.competitions}</h3>
        {competitions.map((h, i) => (
          <div key={i} className="highlight-item">
            {/* Year rail stays in the layout even when empty, so entries
                without a year keep the same alignment as the rest. */}
            <span className="highlight-year">{h.year}</span>
            <span className="highlight-text">{pick(h.text, lang)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

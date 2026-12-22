"use client";

import { useEffect } from "react";
import { LanguageProvider, useLanguage } from "@/components/LanguageContext";
import { Header } from "@/components/Header";
import { About } from "@/components/About";
import { Repertoire } from "@/components/Repertoire";
import { Media } from "@/components/Media";
import { Videos } from "@/components/Videos";
import { Articles } from "@/components/Articles";
import { Contact } from "@/components/Contact";
import { Footer } from "@/components/Footer";

const WIDTHS = [480, 900, 1350];

function HeroContent() {
  const { t, lang, content } = useLanguage();
  const portrait = content.site.hero.portrait;
  const focus = portrait.focus ?? { x: 50, y: 50 };
  const focusSet = focus.x !== 50 || focus.y !== 50;
  const srcSet = (ext: string) =>
    WIDTHS.map((w) => `${portrait.base}-${w}.${ext} ${w}w`).join(", ");
  const heroVars = {
    "--hero-x": `${focus.x}%`,
    "--hero-y": `${focus.y}%`,
    ...(focusSet ? { "--hero-y-mobile": `${focus.y}%` } : {}),
  } as React.CSSProperties;

  return (
    <section id="hero" tabIndex={-1} aria-label={lang === "en" ? "Intro" : "Bemutatkozás"}>
      <div className="hero-grid">
        {/* Image first on mobile and desktop */}
        <div className="hero-image">
          <picture>
            <source
              type="image/avif"
              srcSet={srcSet("avif")}
              sizes="(min-width: 900px) 46vw, 100vw"
            />
            <source
              type="image/webp"
              srcSet={srcSet("webp")}
              sizes="(min-width: 900px) 46vw, 100vw"
            />
            <img
              src={portrait.src}
              alt="Elek Petra"
              width={portrait.width}
              height={portrait.height}
              fetchPriority="high"
              draggable={false}
              style={heroVars}
            />
          </picture>
        </div>
        
        {/* Text content */}
        <div className="hero-text">
          <p className="subtitle">{t.hero.tagline}</p>
          <h1>
            <span>Elek</span>
            <span className="accent">Petra</span>
          </h1>
          <p className="lead">{t.hero.lead}</p>
          
          <div className="buttons">
            <a href="#repertoire" className="btn btn-primary">{t.hero.ctaMasterclasses}</a>
            <a href="#contact" className="btn btn-secondary">{t.hero.ctaContact}</a>
          </div>
        </div>
      </div>
    </section>
  );
}

function TitleManager() {
  const { lang } = useLanguage();

  // Keep document title AND the html lang attribute in sync with the site language
  useEffect(() => {
    document.title = lang === "en" ? "Petra Elek — Soprano" : "Elek Petra — Szoprán";
    document.documentElement.lang = lang;
  }, [lang]);

  return null;
}

export default function Home() {
  return (
    <LanguageProvider>
      <TitleManager />
      <Header />
      <main>
        <HeroContent />
        <About />
        <Repertoire />
        <Media />
        <Videos />
        <Articles />
        <Contact />
      </main>
      <Footer />
    </LanguageProvider>
  );
}
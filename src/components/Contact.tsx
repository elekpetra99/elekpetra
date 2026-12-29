"use client";

import { useLanguage } from "@/components/LanguageContext";

export function Contact() {
  const { t } = useLanguage();
  const c = t.contact;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const button = form.querySelector<HTMLButtonElement>("button[type=submit]");
    const note = form.querySelector<HTMLElement>(".form-note");
    const label = button?.textContent ?? "";
    if (!button || button.disabled) return;

    button.disabled = true;
    button.dataset.state = "sending";
    button.textContent = c.form.sending;
    if (note) { note.textContent = ""; note.dataset.state = ""; }

    const data = new FormData(form);

    // Honeypot: the hidden "botcheck" field is only filled by bots. Abort
    // silently with a fake success so bots don't retry — nothing is sent.
    if (data.get("botcheck")) {
      form.reset();
      button.disabled = false;
      button.dataset.state = "idle";
      button.textContent = label;
      if (note) { note.textContent = c.form.sent; note.dataset.state = "ok"; }
      return;
    }

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
          botcheck: String(data.get("botcheck") ?? ""),
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        form.reset();
        if (note) { note.textContent = c.form.sent; note.dataset.state = "ok"; }
      } else {
        if (note) { note.textContent = c.form.sendError; note.dataset.state = "err"; }
      }
    } catch {
      if (note) { note.textContent = c.form.sendError; note.dataset.state = "err"; }
    } finally {
      button.disabled = false;
      button.dataset.state = "idle";
      button.textContent = label;
    }
  }

  return (
    <section id="contact" className="section-alt" tabIndex={-1} aria-label={c.title}>
      <div className="contact-grid">
        <div className="contact-info">
          <h2>{c.title}</h2>
          <p>{c.intro}</p>

          <div className="contact-block">
            <h3>{c.management}</h3>
            <a href={`mailto:${c.email}`}>{c.email}</a>
          </div>

          <div className="contact-block">
            <h3>{c.social}</h3>
            <div className="contact-links">
              <a href={c.instagramUrl} target="_blank" rel="noopener noreferrer">
                {c.instagramLabel}
              </a>
            </div>
          </div>
        </div>

        <div className="contact-form">
          <form onSubmit={handleSubmit}>
            <label htmlFor="cf-name">{c.form.name}</label>
            <input id="cf-name" type="text" name="name" autoComplete="name" required />

            <label htmlFor="cf-email">{c.form.email}</label>
            <input id="cf-email" type="email" name="email" autoComplete="email" required />

            <label htmlFor="cf-message">{c.form.message}</label>
            <textarea id="cf-message" name="message" rows={4} required />

            {/* Hidden honeypot — bots type here, humans never see it */}
            <input type="checkbox" name="botcheck" className="hp-box" style={{ display: "none" }} />

            <button type="submit" className="btn btn-primary">{c.form.send}</button>
            <p className="form-note" role="status" />
          </form>
        </div>
      </div>
    </section>
  );
}

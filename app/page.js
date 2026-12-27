"use client";

import { useEffect } from "react";

export default function HomePage() {
  useEffect(() => {
    const existing = document.querySelector("script[data-tracker]");
    if (existing) return;
    const script = document.createElement("script");
    script.src = "/js/app.js";
    script.dataset.tracker = "1";
    document.body.appendChild(script);
  }, []);

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <div className="brand">
          <p className="eyebrow">Household move tracker</p>
          <h1>
            Sevierville <span>→</span> Charlotte
          </h1>
          <p className="sub">
            18 weeks · Jan 4 – May 7, 2027 · Move the first week of May · List the
            Sevierville house after it is empty
          </p>
          <p className="share-note" id="share-note">
            Shared plan for everyone who can open this app.
          </p>
        </div>
        <div className="top-actions">
          <div className="progress-card" id="progress-card" aria-live="polite"></div>
        </div>
      </header>

      <nav className="tabs" aria-label="Tracker sections">
        <a href="#/weeks" data-tab="weeks">
          Week by Week
        </a>
        <a href="#/tasks" data-tab="tasks">
          All tasks
        </a>
        <a href="#/repairs" data-tab="repairs">
          Repairs
        </a>
        <a href="#/furniture" data-tab="furniture">
          Furniture
        </a>
        <a href="#/shed" data-tab="shed">
          Shed
        </a>
      </nav>

      <main id="main">
        <p className="meta">Loading the shared plan…</p>
      </main>

      <footer className="foot">
        <p>Check-offs, edits, and new items save to the shared move plan.</p>
        <button type="button" className="text-btn" id="reset-btn">
          Reset to plan
        </button>
      </footer>
    </>
  );
}

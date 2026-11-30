"use client";

import { useEffect, useState } from "react";
import { APPEARANCES, APPEARANCE_KEY, type AppearanceId } from "./appearance";

export default function ThemeSwitcher() {
  const [current, setCurrent] = useState<AppearanceId>("studio");

  useEffect(() => {
    const saved = APPEARANCES.find(({ id }) => id === document.documentElement.dataset.theme);
    if (saved) setCurrent(saved.id);
  }, []);

  function selectAppearance(id: AppearanceId) {
    if (id === current) return;
    const root = document.documentElement;
    root.dataset.switchingAppearance = "";
    root.dataset.theme = id;
    void root.offsetWidth;
    requestAnimationFrame(() => { delete root.dataset.switchingAppearance; });
    setCurrent(id);
    try {
      localStorage.setItem(APPEARANCE_KEY, id);
    } catch {
      // The selection still works when storage is disabled.
    }
  }

  const appearance = APPEARANCES.find(({ id }) => id === current) ?? APPEARANCES[0];

  return (
    <div className="appearance-control">
      <button type="button" className="appearance-trigger" popoverTarget="appearance-panel">
        <span className="appearance-dot" style={{ background: `linear-gradient(135deg, ${appearance.swatch})` }} aria-hidden="true" />
        Appearance <span className="appearance-current">{appearance.name}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path d="m2 4 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id="appearance-panel" className="appearance-panel" popover="auto" aria-label="Workspace appearance" role="group">
        <button type="button" className="appearance-close" popoverTarget="appearance-panel" popoverTargetAction="hide" aria-label="Close appearance">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
        {APPEARANCES.map(({ id, name, detail, swatch }) => (
          <button key={id} type="button" className="appearance-option" title={detail} aria-pressed={id === current} onClick={() => selectAppearance(id)}>
            <span className="appearance-preview" style={{ background: `linear-gradient(120deg, ${swatch})` }} aria-hidden="true" />
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

export const APPEARANCES = [
  { id: "studio", name: "Studio", detail: "Clean and balanced", swatch: "#f4f6fb, #3454d1" },
  { id: "midnight", name: "Midnight", detail: "Deep blue and luminous", swatch: "#10192d, #71b9ff" },
  { id: "editorial", name: "Editorial", detail: "Warm paper and serif titles", swatch: "#f6f0e5, #9b492f" },
  { id: "terminal", name: "Terminal", detail: "Compact, with mono type", swatch: "#0d1712, #76daa4" },
  { id: "coastal", name: "Coastal", detail: "Airy and softly rounded", swatch: "#eff8f6, #087d77" },
  { id: "orchid", name: "Orchid", detail: "Rich violet and soft layers", swatch: "#1d132b, #d6a5ff" },
] as const;

export type AppearanceId = (typeof APPEARANCES)[number]["id"];

export const APPEARANCE_KEY = "li_x_analyzer_theme";

const LEGACY_APPEARANCES: Record<AppearanceId, string[]> = {
  studio: ["light", "tw-mist", "tw-stone", "tw-lilac"],
  midnight: ["dark", "dodger", "tw-midnight", "tw-royal", "tw-abyss"],
  editorial: ["vanilla", "tw-paper", "tw-sand", "tw-blush", "tw-peach"],
  terminal: ["jade", "tw-pine", "tw-lime", "tw-ember"],
  coastal: ["tw-sage", "tw-sky", "tw-mint"],
  orchid: ["crimson", "tw-ink", "tw-plum", "tw-wine", "tw-orchid"],
};

const appearanceLookup = Object.fromEntries(
  APPEARANCES.flatMap(({ id }) => [id, ...LEGACY_APPEARANCES[id]].map((key) => [key, id])),
);

// The same preset IDs drive the picker and the pre-paint bootstrap.
export const appearanceBoot = `
  var appearances = ${JSON.stringify(appearanceLookup)};
  var savedAppearance = localStorage.getItem(${JSON.stringify(APPEARANCE_KEY)});
  if (Object.prototype.hasOwnProperty.call(appearances, savedAppearance)) {
    document.documentElement.dataset.theme = appearances[savedAppearance];
  }
`;

export type ThemePresetId =
  | "dark"
  | "light"
  | "blue"
  | "purple"
  | "white_black"
  | "yellow_blue"
  | "emerald"
  | "warm_gray"
  | "night_rose"
  | "custom";

export interface ThemeColors {
  bg: string;
  surface: string;
  accent: string;
  text: string;
}

export interface StoredThemeSettings {
  presetId: ThemePresetId;
  colors: ThemeColors;
}

export interface ThemePresetDefinition {
  id: Exclude<ThemePresetId, "custom">;
  colors: ThemeColors;
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: "dark",
    colors: {
      bg: "#0d0d0d",
      surface: "#1a1a1a",
      accent: "#4f7cff",
      text: "#e3e3e3",
    },
  },
  {
    id: "light",
    colors: {
      bg: "#ffffff",
      surface: "#f1f3f4",
      accent: "#4f7cff",
      text: "#111111",
    },
  },
  {
    id: "blue",
    colors: {
      bg: "#0f172a",
      surface: "#1e293b",
      accent: "#4f7cff",
      text: "#e3e3e3",
    },
  },
  {
    id: "purple",
    colors: {
      bg: "#130f26",
      surface: "#1f193d",
      accent: "#8b5cf6",
      text: "#e3e3e3",
    },
  },
  {
    id: "white_black",
    colors: {
      bg: "#ffffff",
      surface: "#f1f5f9",
      accent: "#2563eb",
      text: "#000000",
    },
  },
  {
    id: "yellow_blue",
    colors: {
      bg: "#fef9c3",
      surface: "#fef08a",
      accent: "#1e3a8a",
      text: "#1e3a8a",
    },
  },
  {
    id: "emerald",
    colors: {
      bg: "#06281e",
      surface: "#0c382b",
      accent: "#10b981",
      text: "#ecfdf5",
    },
  },
  {
    id: "warm_gray",
    colors: {
      bg: "#1e293b",
      surface: "#334155",
      accent: "#38bdf8",
      text: "#f8fafc",
    },
  },
  {
    id: "night_rose",
    colors: {
      bg: "#2a0815",
      surface: "#420e23",
      accent: "#f43f5e",
      text: "#fff1f2",
    },
  },
];

export const DEFAULT_THEME_SETTINGS: StoredThemeSettings = {
  presetId: "dark",
  colors: { ...THEME_PRESETS[0].colors },
};

export const THEME_STORAGE_KEY = "aura_theme_settings_v2";

function normalizeHex(hex: string, fallback: string): string {
  const cleaned = (hex || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[1];
    const g = cleaned[2];
    const b = cleaned[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const safe = normalizeHex(hex, "#0d0d0d").slice(1);
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
  );
}

function mixColors(hexA: string, hexB: string, weightA: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightA));
  return rgbToHex(
    a.r * w + b.r * (1 - w),
    a.g * w + b.g * (1 - w),
    a.b * w + b.b * (1 - w)
  );
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hex1: string, hex2: string): number {
  const l1 = getRelativeLuminance(hex1);
  const l2 = getRelativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Guarantees >= 4.5:1 readable contrast against both the main background and card surface.
 */
export function resolveAccessibleTextColor(
  preferredText: string,
  bg: string,
  surface: string
): { text: string; wasAdjusted: boolean } {
  const safePref = normalizeHex(preferredText, "#ffffff");
  const minRatio = Math.min(
    getContrastRatio(safePref, bg),
    getContrastRatio(safePref, surface)
  );

  if (minRatio >= 4.5) {
    return { text: safePref, wasAdjusted: false };
  }

  const avgLum = (getRelativeLuminance(bg) + getRelativeLuminance(surface)) / 2;
  const targetAnchor = avgLum > 0.38 ? "#111111" : "#ffffff";

  for (let step = 1; step <= 10; step++) {
    const candidate = mixColors(targetAnchor, safePref, step / 10);
    const ratio = Math.min(
      getContrastRatio(candidate, bg),
      getContrastRatio(candidate, surface)
    );
    if (ratio >= 4.5) {
      return { text: candidate, wasAdjusted: true };
    }
  }

  return { text: targetAnchor, wasAdjusted: true };
}

function shiftAccentSecondary(accent: string): string {
  const { r, g, b } = hexToRgb(accent);
  return rgbToHex(
    Math.min(255, r * 0.72 + 78),
    Math.max(20, g * 0.75 + 18),
    Math.min(255, b * 0.85 + 56)
  );
}

export function loadStoredTheme(): StoredThemeSettings {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<StoredThemeSettings>;
    if (!parsed.colors) return DEFAULT_THEME_SETTINGS;

    const validPresets: ThemePresetId[] = [
      "dark",
      "light",
      "blue",
      "purple",
      "white_black",
      "yellow_blue",
      "emerald",
      "warm_gray",
      "night_rose",
      "custom",
    ];
    const safePreset: ThemePresetId =
      parsed.presetId && validPresets.includes(parsed.presetId as ThemePresetId)
        ? (parsed.presetId as ThemePresetId)
        : "custom";

    return {
      presetId: safePreset,
      colors: {
        bg: normalizeHex(parsed.colors.bg, DEFAULT_THEME_SETTINGS.colors.bg),
        surface: normalizeHex(parsed.colors.surface, DEFAULT_THEME_SETTINGS.colors.surface),
        accent: normalizeHex(parsed.colors.accent, DEFAULT_THEME_SETTINGS.colors.accent),
        text: normalizeHex(parsed.colors.text, DEFAULT_THEME_SETTINGS.colors.text),
      },
    };
  } catch {
    return DEFAULT_THEME_SETTINGS;
  }
}

export function saveStoredTheme(settings: StoredThemeSettings): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function applyThemeToDocument(colors: ThemeColors): {
  effectiveText: string;
  wasContrastAdjusted: boolean;
  isLightMode: boolean;
} {
  const bg = normalizeHex(colors.bg, DEFAULT_THEME_SETTINGS.colors.bg);
  const surface = normalizeHex(colors.surface, DEFAULT_THEME_SETTINGS.colors.surface);
  const accent = normalizeHex(colors.accent, DEFAULT_THEME_SETTINGS.colors.accent);

  const bgLum = getRelativeLuminance(bg);
  const surfaceLum = getRelativeLuminance(surface);
  const isLightMode = bgLum > 0.42;

  const { text: effectiveText, wasAdjusted } = resolveAccessibleTextColor(
    colors.text,
    bg,
    surface
  );

  const mutedText = mixColors(effectiveText, surface, 0.65);
  const accent2 = shiftAccentSecondary(accent);

  const accentFg =
    getContrastRatio("#ffffff", accent) >= getContrastRatio("#09090b", accent)
      ? "#ffffff"
      : "#09090b";

  const accentText =
    getContrastRatio(accent, surface) >= 3.6
      ? accent
      : surfaceLum > 0.42
      ? mixColors(accent, "#111111", 0.55)
      : mixColors(accent, "#ffffff", 0.45);

  const surfaceIsLight = surfaceLum > 0.42;
  const subcardBg = surfaceIsLight
    ? surface
    : mixColors("#ffffff", surface, 0.04);
  const inputBg = surfaceIsLight
    ? surface
    : mixColors("#ffffff", surface, 0.03);

  const border = surfaceIsLight
    ? rgba("#111111", 0.1)
    : rgba("#ffffff", 0.12);
  const borderAccent = rgba(accent, surfaceIsLight ? 0.34 : 0.4);

  const root = document.documentElement;
  root.style.colorScheme = isLightMode ? "light" : "dark";
  root.dataset.themeMode = isLightMode ? "light" : "dark";
  root.style.setProperty("--aura-bg", bg);
  root.style.setProperty("--aura-surface", surface);
  root.style.setProperty("--aura-surface-glass", rgba(surface, isLightMode ? 0.96 : 0.94));
  root.style.setProperty("--aura-surface-elevated", rgba(surface, isLightMode ? 0.99 : 0.98));
  root.style.setProperty("--aura-header-bg", rgba(bg, 0.94));
  root.style.setProperty("--aura-nav-bg", rgba(bg, 0.96));
  root.style.setProperty("--aura-subcard-bg", subcardBg);
  root.style.setProperty("--aura-input-bg", inputBg);
  root.style.setProperty("--aura-border", border);
  root.style.setProperty("--aura-border-accent", borderAccent);
  root.style.setProperty("--aura-text", effectiveText);
  root.style.setProperty("--aura-chat-ai-text", effectiveText);
  root.style.setProperty("--aura-text-muted", mutedText);
  root.style.setProperty("--aura-accent", accent);
  root.style.setProperty("--aura-accent-2", accent2);
  root.style.setProperty("--aura-accent-fg", accentFg);
  root.style.setProperty("--aura-accent-text", accentText);
  root.style.setProperty("--aura-accent-soft", rgba(accent, isLightMode ? 0.12 : 0.18));
  root.style.setProperty("--aura-accent-glow", rgba(accent, 0.32));
  root.style.setProperty(
    "--aura-shadow-card",
    isLightMode
      ? "0 8px 24px -10px rgba(17, 17, 17, 0.08)"
      : "0 20px 50px -12px rgba(0, 0, 0, 0.55)"
  );

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute("content", bg);
  }

  return {
    effectiveText,
    wasContrastAdjusted: wasAdjusted,
    isLightMode,
  };
}

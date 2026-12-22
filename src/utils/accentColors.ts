import { AccentColorsConfig } from "../types";

export const DEFAULT_ACCENT_COLORS: AccentColorsConfig = {
  income: "#10b981", // Esmeralda (padrão Ganhos & Receitas)
  expenses: "#f43f5e", // Rosa Coral (padrão Despesas)
  planning: "#06b6d4", // Ciano (padrão Metas & Planejamento)
};

export interface AccentColorPreset {
  id: string;
  name: string;
  hex: string;
}

export const ACCENT_COLOR_PRESETS: AccentColorPreset[] = [
  { id: "rose", name: "Rosa Coral", hex: "#f43f5e" },
  { id: "red", name: "Vermelho", hex: "#ef4444" },
  { id: "orange", name: "Laranja", hex: "#f97316" },
  { id: "amber", name: "Âmbar", hex: "#f59e0b" },
  { id: "emerald", name: "Esmeralda", hex: "#10b981" },
  { id: "teal", name: "Azul-Esverdeado", hex: "#14b8a6" },
  { id: "cyan", name: "Ciano", hex: "#06b6d4" },
  { id: "sky", name: "Azul Céu", hex: "#0ea5e9" },
  { id: "blue", name: "Azul Royal", hex: "#3b82f6" },
  { id: "indigo", name: "Índigo", hex: "#6366f1" },
  { id: "purple", name: "Roxo", hex: "#a855f7" },
  { id: "pink", name: "Magenta", hex: "#ec4899" },
];

const STORAGE_KEY_PREFIX = "smartfinancer_accent_colors";
const MONO_STORAGE_KEY_PREFIX = "smartfinancer_monochrome_theme";

function getStorageKey(userId?: string): string {
  return userId ? `${STORAGE_KEY_PREFIX}_${userId}` : STORAGE_KEY_PREFIX;
}

function getMonoStorageKey(userId?: string): string {
  return userId ? `${MONO_STORAGE_KEY_PREFIX}_${userId}` : MONO_STORAGE_KEY_PREFIX;
}

export function getStoredMonochromeTheme(userId?: string): boolean {
  if (typeof window === "undefined") return true;
  try {
    const userVal = userId ? localStorage.getItem(getMonoStorageKey(userId)) : null;
    if (userVal !== null) return userVal === "true";
    const globalVal = localStorage.getItem(MONO_STORAGE_KEY_PREFIX);
    if (globalVal !== null) return globalVal === "true";
    return true;
  } catch {
    return true;
  }
}

export function saveStoredMonochromeTheme(enabled: boolean, userId?: string): void {
  if (typeof window === "undefined") return;
  try {
    const val = String(enabled);
    localStorage.setItem(MONO_STORAGE_KEY_PREFIX, val);
    if (userId) {
      localStorage.setItem(getMonoStorageKey(userId), val);
    }
  } catch {
    // ignore storage errors
  }
}

export function applyMonochromeTheme(enabled: boolean): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (enabled) {
    root.classList.add("mono-theme");
  } else {
    root.classList.remove("mono-theme");
  }
}

export function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function sanitizeAccentColors(raw: any): AccentColorsConfig {
  return {
    income: normalizeHexColor(raw?.income, DEFAULT_ACCENT_COLORS.income),
    expenses: normalizeHexColor(raw?.expenses, DEFAULT_ACCENT_COLORS.expenses),
    planning: normalizeHexColor(raw?.planning, DEFAULT_ACCENT_COLORS.planning),
  };
}

export function getStoredAccentColors(userId?: string): AccentColorsConfig {
  if (typeof window === "undefined") return { ...DEFAULT_ACCENT_COLORS };
  try {
    const raw =
      (userId ? localStorage.getItem(getStorageKey(userId)) : null) ||
      localStorage.getItem(STORAGE_KEY_PREFIX);
    if (!raw) return { ...DEFAULT_ACCENT_COLORS };
    return sanitizeAccentColors(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_ACCENT_COLORS };
  }
}

export function saveStoredAccentColors(config: AccentColorsConfig, userId?: string): void {
  if (typeof window === "undefined") return;
  try {
    const sanitized = sanitizeAccentColors(config);
    const serialized = JSON.stringify(sanitized);
    localStorage.setItem(STORAGE_KEY_PREFIX, serialized);
    if (userId) {
      localStorage.setItem(getStorageKey(userId), serialized);
    }
  } catch {
    // ignore storage errors
  }
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = normalizeHexColor(hex, "#6366f1").slice(1);
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("")}`;
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    a.r * (1 - w) + b.r * w,
    a.g * (1 - w) + b.g * w,
    a.b * (1 - w) + b.b * w
  );
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linear = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function getAccessibleTextColor(hex: string, theme: "dark" | "light"): string {
  const clean = normalizeHexColor(hex, "#6366f1");
  const lum = getRelativeLuminance(clean);

  if (theme === "light") {
    // Em fundos claros, garante contraste escuro legível
    if (lum > 0.45) return mixHex(clean, "#0f172a", 0.52);
    if (lum > 0.26) return mixHex(clean, "#0f172a", 0.36);
    if (lum > 0.16) return mixHex(clean, "#0f172a", 0.2);
    return clean;
  }

  // Em fundos escuros, garante brilho suficiente
  if (lum < 0.08) return mixHex(clean, "#ffffff", 0.56);
  if (lum < 0.18) return mixHex(clean, "#ffffff", 0.36);
  if (lum < 0.35) return mixHex(clean, "#ffffff", 0.2);
  return clean;
}

export function getContrastTextOnSolid(hex: string): string {
  const lum = getRelativeLuminance(hex);
  return lum > 0.42 ? "#020617" : "#ffffff";
}

export function getAccentPresetName(hex: string): string {
  const normalized = normalizeHexColor(hex, "").toLowerCase();
  const match = ACCENT_COLOR_PRESETS.find((p) => p.hex.toLowerCase() === normalized);
  return match ? match.name : normalized.toUpperCase();
}

export function applyAccentColors(
  config: AccentColorsConfig,
  explicitTheme?: "dark" | "light"
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const theme: "dark" | "light" =
    explicitTheme || (root.classList.contains("light") ? "light" : "dark");
  const isLight = theme === "light";
  const effective = sanitizeAccentColors(config);

  const entries: Array<["income" | "expenses" | "planning", string]> = [
    ["income", effective.income],
    ["expenses", effective.expenses],
    ["planning", effective.planning],
  ];

  for (const [key, hex] of entries) {
    const { r, g, b } = hexToRgb(hex);
    const textColor = getAccessibleTextColor(hex, theme);
    const contrast = getContrastTextOnSolid(hex);

    root.style.setProperty(`--accent-${key}`, hex);
    root.style.setProperty(`--accent-${key}-rgb`, `${r}, ${g}, ${b}`);
    root.style.setProperty(`--accent-${key}-text`, textColor);
    root.style.setProperty(
      `--accent-${key}-bg-soft`,
      `rgba(${r}, ${g}, ${b}, ${isLight ? 0.14 : 0.12})`
    );
    root.style.setProperty(
      `--accent-${key}-bg-hover`,
      `rgba(${r}, ${g}, ${b}, ${isLight ? 0.24 : 0.22})`
    );
    root.style.setProperty(
      `--accent-${key}-border`,
      `rgba(${r}, ${g}, ${b}, ${isLight ? 0.36 : 0.28})`
    );
    root.style.setProperty(
      `--accent-${key}-border-strong`,
      `rgba(${r}, ${g}, ${b}, ${isLight ? 0.56 : 0.5})`
    );
    root.style.setProperty(
      `--accent-${key}-glow`,
      `rgba(${r}, ${g}, ${b}, ${isLight ? 0.12 : 0.16})`
    );
    root.style.setProperty(`--accent-${key}-contrast`, contrast);
  }
}

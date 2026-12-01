export const THEME_STORAGE_KEY = "kaalivone.theme";

export type ThemeName = "dark" | "light";

/** Space-separated RGB channels so Tailwind opacity modifiers keep working. */
export const palettes = {
  dark: {
    paper: "18 17 16",
    paperDeep: "44 40 35",
    card: "28 25 22",
    ink: "244 240 231",
    muted: "183 168 152",
    line: "122 112 100",
    pine: "143 208 188",
    pineDeep: "164 221 204",
    pineSoft: "28 51 48",
    clay: "201 165 122",
    onPine: "16 33 30",
    themeColor: "#121110",
  },
  light: {
    paper: "244 240 231",
    paperDeep: "231 224 210",
    card: "255 252 247",
    ink: "27 24 20",
    muted: "94 87 78",
    line: "143 132 116",
    pine: "20 63 60",
    pineDeep: "15 49 46",
    pineSoft: "229 240 238",
    clay: "109 86 64",
    onPine: "255 255 255",
    themeColor: "#f4f0e7",
  },
} as const;

/** Missing or unknown values stay on the default dark theme. */
export function resolveTheme(stored: string | null | undefined): ThemeName {
  return stored === "light" ? "light" : "dark";
}

/**
 * Runs from the document head before first paint.
 * The server HTML already has class `dark`; this only removes it for an explicit light choice.
 */
export const themeInitScript = `(function(){try{var dark=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})!=="light";document.documentElement.classList.toggle("dark",dark);var color=dark?${JSON.stringify(palettes.dark.themeColor)}:${JSON.stringify(palettes.light.themeColor)};function setMeta(name,content){var meta=document.querySelector('meta[name="'+name+'"]');if(!meta){meta=document.createElement("meta");meta.setAttribute("name",name);document.head.appendChild(meta);}meta.setAttribute("content",content);}setMeta("theme-color",color);setMeta("color-scheme",dark?"dark":"light");}catch(e){}})();`;

export function applyTheme(theme: ThemeName): void {
  if (typeof document === "undefined") return;
  const dark = theme === "dark";
  document.documentElement.classList.toggle("dark", dark);
  const color = palettes[theme].themeColor;
  setMeta("theme-color", color);
  setMeta("color-scheme", theme);
}

function setMeta(name: string, content: string): void {
  let meta = document.querySelector(`meta[name="${name}"]`);
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", name);
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", content);
}

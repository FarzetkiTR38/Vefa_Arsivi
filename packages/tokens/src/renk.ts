// Tasarım değişkenleri: web (tokens.css) ve mobil aynı kaynaktan. Kâğıt/taş tonları, tek vurgu: koyu al.

export interface Palet {
  zemin: string;
  yuzey: string;
  yazi: string;
  soluk: string;
  cizgi: string;
  al: string;
  alUstu: string;
  tas: string;
  tasYazi: string;
  tasCizgi: string;
}

export const ACIK: Palet = {
  zemin: "#f4f1ea",
  yuzey: "#fbf9f4",
  yazi: "#26231e",
  soluk: "#655e52",
  cizgi: "#d8d1c3",
  al: "#8a1a21",
  alUstu: "#fffaf5",
  tas: "#e3ddd0",
  tasYazi: "#3a352d",
  tasCizgi: "#cbc3b2",
};

export const KOYU: Palet = {
  zemin: "#161513",
  yuzey: "#1e1c19",
  yazi: "#ece7dc",
  soluk: "#a39b8c",
  cizgi: "#37332c",
  al: "#e58a8d",
  alUstu: "#1d0a0b",
  tas: "#2a2722",
  tasYazi: "#d9d2c4",
  tasCizgi: "#3d382f",
};

export const BOSLUK = { xs: 4, s: 8, m: 16, l: 24, xl: 40, xxl: 64 } as const;
export const YAZI = { kucuk: 14, govde: 17, buyuk: 20, baslik: 28, isim: 40 } as const;

function parlaklik(renk: string): number {
  const k = [1, 3, 5].map((i) => parseInt(renk.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = k.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG karşıtlık oranı. */
export function karsitlik(a: string, b: string): number {
  const [x, y] = [parlaklik(a), parlaklik(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const degiskenler = (p: Palet, girinti: string): string =>
  Object.entries(p)
    .map(
      ([ad, deger]) => `${girinti}--${ad.replace(/[A-Z]/g, (h) => `-${h.toLowerCase()}`)}: ${String(deger)};`,
    )
    .join("\n");

/** tokens.css'in tamamı. Dosya elle düzenlenmez; test eşitliği denetler. */
export function css(): string {
  return `/* packages/tokens/src/renk.ts dosyasından üretilir: node packages/tokens/src/uret.ts */
:root {
  color-scheme: light dark;
${degiskenler(ACIK, "  ")}
}

@media (prefers-color-scheme: dark) {
  :root {
${degiskenler(KOYU, "    ")}
  }
}
`;
}

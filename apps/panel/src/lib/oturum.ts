import { createHmac, timingSafeEqual } from "node:crypto";

export const CEREZ = "vefa_panel";
export const SURE_SN = 12 * 3600;

function parola(): string {
  const p = process.env.PANEL_PASSWORD;
  if (!p || p.length < 12) throw new Error("PANEL_PASSWORD tanımlı değil (en az 12 karakter)");
  return p;
}

// Anahtar paroladan türer: parola değişince eski oturumlar geçersiz olur.
const imza = (veri: string): Buffer => createHmac("sha256", `vefa-oturum:${parola()}`).update(veri).digest();
const esit = (a: Buffer, b: Buffer): boolean => a.length === b.length && timingSafeEqual(a, b);

export function parolaDogru(girilen: string): boolean {
  return esit(imza(`parola:${girilen}`), imza(`parola:${parola()}`));
}

export function jetonUret(simdi = Date.now()): string {
  const bitis = String(Math.floor(simdi / 1000) + SURE_SN);
  return `${bitis}.${imza(bitis).toString("hex")}`;
}

export function jetonGecerli(jeton: string | undefined, simdi = Date.now()): boolean {
  const m = /^(\d{1,12})\.([0-9a-f]{64})$/.exec(jeton ?? "");
  if (!m?.[1] || !m[2]) return false;
  return Number(m[1]) > simdi / 1000 && esit(Buffer.from(m[2], "hex"), imza(m[1]));
}

/** DNS yeniden bağlama ve ağdan erişime karşı: yalnız yerel ad. */
export function yerelKonak(host: string | null): boolean {
  return /^(127\.0\.0\.1|localhost)(:\d{1,5})?$/.test(host ?? "");
}

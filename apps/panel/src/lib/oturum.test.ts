import { beforeEach, expect, test, vi } from "vitest";
import { SURE_SN, jetonGecerli, jetonUret, parolaDogru, yerelKonak } from "./oturum.ts";

const PAROLA = "uydurma-parola-1";
beforeEach(() => {
  vi.stubEnv("PANEL_PASSWORD", PAROLA);
});

test("parola", () => {
  expect(parolaDogru(PAROLA)).toBe(true);
  expect(parolaDogru("yanlış")).toBe(false);
  expect(parolaDogru("")).toBe(false);
});

test("kısa ya da tanımsız parolayla panel çalışmaz", () => {
  for (const p of ["", "kisa"]) {
    vi.stubEnv("PANEL_PASSWORD", p);
    expect(() => parolaDogru(p)).toThrow("PANEL_PASSWORD");
  }
});

test("jeton: geçerli, süresi dolmuş, oynanmış, parola değişmiş", () => {
  const simdi = Date.now();
  const j = jetonUret(simdi);
  expect(jetonGecerli(j, simdi)).toBe(true);
  expect(jetonGecerli(j, simdi + (SURE_SN + 1) * 1000)).toBe(false);
  const [bitis, imza] = j.split(".") as [string, string];
  expect(jetonGecerli(`${String(Number(bitis) + 1)}.${imza}`, simdi)).toBe(false);
  expect(jetonGecerli(`${bitis}.${"0".repeat(64)}`, simdi)).toBe(false);
  for (const bozuk of [undefined, "", ".", `${bitis}.`, `${bitis}.${imza}x`])
    expect(jetonGecerli(bozuk)).toBe(false);
  vi.stubEnv("PANEL_PASSWORD", "baska-parola-12");
  expect(jetonGecerli(j, simdi)).toBe(false);
});

test.each([
  ["127.0.0.1:3100", true],
  ["localhost:3100", true],
  ["192.168.1.5:3100", false],
  ["kotu.example", false],
  ["localhost.kotu.example", false],
  ["127.0.0.1.kotu.example:3100", false],
  [null, false],
])("konak %s → %s", (h, beklenen) => {
  expect(yerelKonak(h)).toBe(beklenen);
});

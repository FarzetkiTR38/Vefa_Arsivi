import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { BAGIMSIZLIK_IBARESI, KAPSAM_BASLANGICI } from "./index.ts";

const ilkeler = readFileSync(new URL("../../../_docs/ILKELER.md", import.meta.url), "utf8");

test("bağımsızlık ibaresi ILKELER.md ile birebir aynı", () => {
  expect(ilkeler).toContain(`> ${BAGIMSIZLIK_IBARESI}`);
});

test("kapsam başlangıcı ILKELER.md ile aynı", () => {
  expect(KAPSAM_BASLANGICI).toBe("1996-01-01");
  expect(ilkeler).toContain("≥ 1 Ocak 1996");
});

import { expect, test } from "vitest";
import { denetle, tcKimlikMi } from "./sizinti-tara.mjs";

const d = (yol, metin = "") => denetle(yol, Buffer.from(metin));

test.each([
  "data/raw/a.json",
  "apps/web/data/kisi.json",
  ".env",
  "apps/web/.env.local",
  "yedek.dump",
  "a.sqlite",
  "foto/KISI.JPG",
  "kaynak.html",
  "liste.csv",
  "gizli.pem",
])("engeller: %s", (yol) => {
  expect(d(yol)).not.toEqual([]);
});

test.each([
  ".env.example",
  "packages/core/src/a.ts",
  "packages/core/src/database.ts",
  "services/collector/tests/ornek/uydurma-liste.html",
])("izin verir: %s", (yol) => {
  expect(d(yol)).toEqual([]);
});

// Örnek sırlar parçalı yazılır; yoksa tarayıcı bu dosyayı da engeller.
test("içerikteki sırları yakalar", () => {
  expect(d("a.ts", `x="data:image/jpeg;base64,${"A".repeat(300)}"`)).toEqual(["gömülü fotoğraf"]);
  expect(d(".env.example", "POSTGRES_" + "PASSWORD=x")).toEqual(["veritabanı parolası"]);
  expect(d(".env.example", "POSTGRES_PASSWORD=\nPOSTGRES_DB=vefa\n")).toEqual([]);
  expect(d("a.ts", "postgresql:" + "//u:p@localhost/db")).toEqual(["parolalı bağlantı adresi"]);
  expect(d("a.ts", "ghp_" + "a".repeat(36))).toEqual(["GitHub anahtarı"]);
});

test("T.C. kimlik numarasını sağlamasıyla tanır", () => {
  const no = "10000000" + "146";
  expect(tcKimlikMi(no)).toBe(true);
  expect(tcKimlikMi("12345678901")).toBe(false);
  expect(d("a.ts", `no ${no}`)).toEqual(["T.C. kimlik numarası"]);
});

test("büyük dosyayı engeller", () => {
  expect(denetle("a.ts", Buffer.alloc(1024 * 1024 + 1, 97))).toEqual(["1 MB'tan büyük dosya"]);
});

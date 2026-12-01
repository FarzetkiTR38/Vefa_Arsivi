// node packages/bundle/src/komut.ts yerel|acik
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { baglan, baglantiAyari } from "@vefa/db";
import { acikAnahtar, anahtarAl } from "./imza.ts";
import { paketAc, paketle } from "./paketle.ts";
import { yukle } from "./yukle.ts";

const tur = process.argv[2];
if (tur !== "yerel" && tur !== "acik") {
  console.error("Kullanım: komut.ts yerel|acik");
  process.exit(1);
}
const kok = fileURLToPath(new URL("../../../", import.meta.url));
const veri = resolve(kok, process.env.VEFA_DATA_DIR ?? "./data");
const ozel = anahtarAl(veri);
const paket = await baglan(baglantiAyari(), (c) => yukle(c, tur));
if (!paket.kisiler.length) {
  console.error(
    tur === "acik"
      ? "Herkese açık paket için önce panelden (sahip olarak) onay verilmeli."
      : "Yayında kimse yok.",
  );
  process.exit(1);
}
const { dizin, manifest } = paketle(paket, { tur, veri, ozel });
paketAc(dizin, acikAnahtar(ozel));
console.log(
  `${manifest.surum} (${tur}): ${String(manifest.kisi)} kişi, ${String(manifest.olay)} olay, ` +
    `${String(Object.keys(manifest.dosyalar).length)} dosya, ${String(manifest.kaldirilan.length)} kaldırılan`,
);
console.log(`Açık anahtar: ${acikAnahtar(ozel)}`);

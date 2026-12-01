import { gocEt, sifirla } from "./goc.ts";
import { TEST_DB, baglan, baglantiAyari } from "./ortam.ts";
import { uydurmaVeri } from "./tohum.ts";

const [komut] = process.argv.slice(2);

switch (komut) {
  case "goc":
    await gocEt();
    console.log("Migrasyonlar uygulandı.");
    break;
  case "sifirla":
    await sifirla(TEST_DB);
    await baglan(baglantiAyari(TEST_DB), uydurmaVeri);
    console.log(`${TEST_DB} sıfırdan kuruldu ve uydurma veriyle dolduruldu.`);
    break;
  default:
    console.error("Kullanım: node src/komut.ts goc|sifirla");
    process.exitCode = 1;
}

// .env yoksa .env.example'dan üretir ve boş parolaları rastgele doldurur. Var olan .env'e dokunmaz.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const kok = new URL("../", import.meta.url);
const ornek = readFileSync(new URL(".env.example", kok), "utf8");
const icerik = ornek.replace(/^(\w+_PASSWORD)=$/gm, (_, ad) => `${ad}=${randomBytes(24).toString("hex")}`);
try {
  writeFileSync(new URL(".env", kok), icerik, { flag: "wx" });
  console.log(".env oluşturuldu (parolalar rastgele).");
} catch (e) {
  if (e.code !== "EEXIST") throw e;
  console.log(".env zaten var, dokunulmadı.");
}

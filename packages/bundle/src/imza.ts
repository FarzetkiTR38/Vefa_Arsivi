// Ed25519. Özel anahtar data/anahtar/ içinde kalır (git dışı, yedeğe girmez); açık anahtar istemcilere gömülür.
import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function anahtarAl(veri: string): KeyObject {
  const dizin = join(veri, "anahtar");
  const yol = join(dizin, "imza.pem");
  if (!existsSync(yol)) {
    mkdirSync(dizin, { recursive: true });
    const { privateKey } = generateKeyPairSync("ed25519");
    writeFileSync(yol, privateKey.export({ type: "pkcs8", format: "pem" }), { flag: "wx", mode: 0o600 });
  }
  return createPrivateKey(readFileSync(yol));
}

/** İstemcinin beklediği ham 32 bayt, base64. */
export function acikAnahtar(ozel: KeyObject): string {
  return Buffer.from(createPublicKey(ozel).export({ type: "spki", format: "der" }).subarray(-32)).toString(
    "base64",
  );
}

export const imzala = (ozel: KeyObject, veri: Buffer): string => sign(null, veri, ozel).toString("base64");

export function imzaGecerli(acik: string, veri: Buffer, imza: string): boolean {
  const der = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(acik, "base64")]);
  try {
    return verify(
      null,
      veri,
      createPublicKey({ key: der, format: "der", type: "spki" }),
      Buffer.from(imza, "base64"),
    );
  } catch {
    return false;
  }
}

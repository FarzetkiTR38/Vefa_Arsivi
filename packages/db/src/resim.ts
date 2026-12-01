// Fotoğraf dosyası denetimi: gerçek tür (imza), boyut ve EXIF/konum bilgisinin ayıklanması.

export type ResimTuru = "image/jpeg" | "image/png";
export const EN_BUYUK_RESIM = 10 * 1024 * 1024;

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
// Görüntünün kendisi ve renk doğruluğu için gerekenler. Metin, zaman, EXIF parçaları atılır.
const PNG_KALAN = new Set([
  "IHDR",
  "PLTE",
  "IDAT",
  "IEND",
  "tRNS",
  "gAMA",
  "cHRM",
  "sRGB",
  "iCCP",
  "sBIT",
  "bKGD",
  "pHYs",
]);

export function resimTuru(b: Buffer): ResimTuru | null {
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  return b.subarray(0, 8).equals(PNG) ? "image/png" : null;
}

function jpegTemizle(b: Buffer): Buffer {
  const parcalar = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) throw new Error("bozuk JPEG");
    const isaret = b[i + 1] ?? 0;
    if (isaret === 0xff) {
      i++;
      continue;
    }
    const son = i + 2 + b.readUInt16BE(i + 2);
    if (son > b.length) throw new Error("bozuk JPEG");
    if (isaret === 0xda) {
      // Taramadan sonrası görüntü verisi. EOI'den sonra eklenmiş veri (ör. gömülü küçük resim) atılır.
      const eoi = b.lastIndexOf(Buffer.from([0xff, 0xd9]));
      if (eoi < son) throw new Error("bozuk JPEG");
      parcalar.push(b.subarray(i, eoi + 2));
      return Buffer.concat(parcalar);
    }
    // APP0 (JFIF), APP2 (renk profili), APP14 (Adobe renk) kalır; APP1 EXIF/XMP, diğer APPn ve yorum atılır.
    const at =
      isaret === 0xfe ||
      (isaret >= 0xe0 && isaret <= 0xef && isaret !== 0xe0 && isaret !== 0xe2 && isaret !== 0xee) ||
      (isaret === 0xe2 && b.toString("latin1", i + 4, i + 15) !== "ICC_PROFILE");
    if (!at) parcalar.push(b.subarray(i, son));
    i = son;
  }
  throw new Error("bozuk JPEG");
}

function pngTemizle(b: Buffer): Buffer {
  const parcalar: Buffer[] = [PNG];
  let i = 8;
  while (i + 12 <= b.length) {
    const boy = b.readUInt32BE(i);
    const tur = b.toString("latin1", i + 4, i + 8);
    const son = i + 12 + boy;
    if (son > b.length) break;
    if (PNG_KALAN.has(tur)) parcalar.push(b.subarray(i, son));
    if (tur === "IEND") return Buffer.concat(parcalar);
    i = son;
  }
  throw new Error("bozuk PNG");
}

/** Görüntü verisine dokunmadan konum, cihaz, yazar ve yorum bilgisini ayıklar. */
export function resimTemizle(b: Buffer): { govde: Buffer; tur: ResimTuru } {
  if (b.length > EN_BUYUK_RESIM) throw new Error("dosya çok büyük (en çok 10 MB)");
  const tur = resimTuru(b);
  if (!tur) throw new Error("yalnız JPEG ve PNG");
  return { govde: tur === "image/jpeg" ? jpegTemizle(b) : pngTemizle(b), tur };
}

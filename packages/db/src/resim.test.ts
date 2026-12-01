import { expect, test } from "vitest";
import { EN_BUYUK_RESIM, resimTemizle, resimTuru } from "./resim.ts";

const bolum = (isaret: number, govde: string) => {
  const g = Buffer.from(govde, "latin1");
  const bas = Buffer.alloc(4);
  bas[0] = 0xff;
  bas[1] = isaret;
  bas.writeUInt16BE(g.length + 2, 2);
  return Buffer.concat([bas, g]);
};
const SOI = Buffer.from([0xff, 0xd8]);
const EOI = Buffer.from([0xff, 0xd9]);
const jpeg = (...b: Buffer[]) =>
  Buffer.concat([SOI, ...b, bolum(0xda, "taramabasi"), Buffer.from("GORUNTU"), EOI]);

const parca = (tur: string, govde: string) => {
  const g = Buffer.from(govde, "latin1");
  const boy = Buffer.alloc(4);
  boy.writeUInt32BE(g.length);
  return Buffer.concat([boy, Buffer.from(tur), g, Buffer.alloc(4)]);
};
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const png = (...p: Buffer[]) =>
  Buffer.concat([PNG, parca("IHDR", "x"), ...p, parca("IDAT", "GORUNTU"), parca("IEND", "")]);

test("JPEG: EXIF, XMP, IPTC, yorum ve sondaki ek veri atılır; görüntü aynen kalır", () => {
  const kirli = Buffer.concat([
    jpeg(
      bolum(0xe0, "JFIF"),
      bolum(0xe1, "Exif GIZLI-KONUM"),
      bolum(0xe1, "http://ns.adobe.com/xap GIZLI"),
      bolum(0xed, "Photoshop GIZLI"),
      bolum(0xe2, "MPF GIZLI"),
      bolum(0xe2, "ICC_PROFILE renk"),
      bolum(0xfe, "GIZLI yorum"),
      bolum(0xdb, "tablo"),
    ),
    Buffer.from("GIZLI-EK"),
  ]);
  const { govde, tur } = resimTemizle(kirli);
  expect(tur).toBe("image/jpeg");
  expect(govde.toString("latin1")).not.toContain("GIZLI");
  expect(govde).toEqual(jpeg(bolum(0xe0, "JFIF"), bolum(0xe2, "ICC_PROFILE renk"), bolum(0xdb, "tablo")));
});

test("PNG: metin, zaman ve EXIF parçaları ile sondaki ek veri atılır", () => {
  const kirli = Buffer.concat([
    png(parca("tEXt", "GIZLI"), parca("eXIf", "GIZLI"), parca("iTXt", "GIZLI"), parca("sRGB", "0")),
    Buffer.from("GIZLI"),
  ]);
  expect(resimTemizle(kirli)).toEqual({ govde: png(parca("sRGB", "0")), tur: "image/png" });
});

test("temiz dosya değişmez, ikinci temizlik aynı sonucu verir", () => {
  for (const b of [jpeg(bolum(0xdb, "t")), png()]) {
    expect(resimTemizle(b).govde).toEqual(b);
    expect(resimTemizle(resimTemizle(b).govde).govde).toEqual(b);
  }
});

test.each([
  ["svg", Buffer.from("<svg onload=alert(1)>")],
  ["html", Buffer.from("<html>")],
  ["boş", Buffer.alloc(0)],
  ["yarım JPEG", Buffer.concat([SOI, bolum(0xe0, "JFIF")])],
  ["sonu olmayan JPEG", Buffer.concat([SOI, bolum(0xda, "t"), Buffer.from("GORUNTU")])],
  ["boyu yalan JPEG", Buffer.concat([SOI, Buffer.from([0xff, 0xe0, 0xff, 0xff, 1, 2])])],
  ["IEND'siz PNG", Buffer.concat([PNG, parca("IHDR", "x")])],
  ["çok büyük", Buffer.concat([jpeg(), Buffer.alloc(EN_BUYUK_RESIM)])],
])("reddeder: %s", (_, b) => {
  expect(() => resimTemizle(b)).toThrow();
});

test("tür uzantıdan değil içerikten anlaşılır", () => {
  expect(resimTuru(jpeg())).toBe("image/jpeg");
  expect(resimTuru(png())).toBe("image/png");
  expect(resimTuru(Buffer.from("GIF89a"))).toBeNull();
});

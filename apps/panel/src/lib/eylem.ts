"use server";
import {
  OnayHatasi,
  adayReddet,
  ayir,
  birlestir,
  fotoKabul,
  fotoReddet,
  gizle,
  islem,
  kabulEt,
  kararGeriAl,
  katkiKapat,
  olayKabul,
  olayReddet,
  reddet,
  yayinla,
} from "@vefa/db/panel";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { PoolClient } from "pg";
import { CEREZ, SURE_SN, jetonGecerli, jetonUret, parolaDogru, yerelKonak } from "./oturum.ts";
import { UUID, baglantiyla } from "./veri.ts";

export type Sonuc = { tamam: true } | { tamam: false; hata: string };

let denemeler: number[] = [];

export async function giris(form: FormData): Promise<void> {
  if (!yerelKonak((await headers()).get("host"))) redirect("/giris?hata=1");
  const simdi = Date.now();
  denemeler = denemeler.filter((t) => simdi - t < 60_000);
  const p = form.get("parola");
  if (denemeler.length >= 5 || typeof p !== "string" || !parolaDogru(p)) {
    denemeler.push(simdi);
    redirect("/giris?hata=1");
  }
  (await cookies()).set(CEREZ, jetonUret(), {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: SURE_SN,
  });
  redirect("/");
}

export async function cikis(): Promise<void> {
  (await cookies()).delete(CEREZ);
  redirect("/giris");
}

// Panelden gelen her karar proje sahibinindir; Claude paneli onay için kullanmaz (packages/db/src/devredilen.ts).
async function yap(kimlikler: string[], is: (c: PoolClient) => Promise<unknown>): Promise<Sonuc> {
  const jeton = (await cookies()).get(CEREZ)?.value;
  if (!jetonGecerli(jeton) || !yerelKonak((await headers()).get("host"))) redirect("/giris");
  if (!kimlikler.every((k) => UUID.test(k))) return { tamam: false, hata: "Geçersiz kimlik" };
  try {
    await baglantiyla((c) => islem(c, "sahip", () => is(c)));
    revalidatePath("/", "layout");
    return { tamam: true };
  } catch (e) {
    if (e instanceof OnayHatasi) return { tamam: false, hata: e.message };
    console.error(e instanceof Error ? e.name : "bilinmeyen hata");
    return { tamam: false, hata: "Beklenmeyen hata; hiçbir şey değişmedi" };
  }
}

/** Seçili iddiaları kabul eder; zorunlu alanlar tamamsa yayına alır. Tek işlemdir. */
export const onayla = async (kisi: string, secilen: string[], yayin: boolean): Promise<Sonuc> =>
  yap([kisi, ...secilen], async (c) => {
    for (const i of secilen) await kabulEt(c, "sahip", i);
    if (yayin) await yayinla(c, kisi);
  });

export const iddiaReddet = async (i: string): Promise<Sonuc> => yap([i], (c) => reddet(c, "sahip", i));
export const iddiaGeriAl = async (i: string): Promise<Sonuc> => yap([i], (c) => kararGeriAl(c, "sahip", i));
export const kisiGizle = async (k: string): Promise<Sonuc> => yap([k], (c) => gizle(c, k));
export const kisileriBirlestir = async (kaynak: string, hedef: string): Promise<Sonuc> =>
  yap([kaynak, hedef], (c) => birlestir(c, "sahip", kaynak, hedef));
export const birlesmeGeriAl = async (m: string): Promise<Sonuc> => yap([m], (c) => ayir(c, "sahip", m));
export const ayriKisiler = async (a: string): Promise<Sonuc> => yap([a], (c) => adayReddet(c, "sahip", a));
export const medyaKabul = async (m: string): Promise<Sonuc> => yap([m], (c) => fotoKabul(c, "sahip", m));
export const medyaReddet = async (m: string, gizli: boolean): Promise<Sonuc> =>
  yap([m], (c) => fotoReddet(c, "sahip", m, gizli ? "gizli" : "ret"));
export const olayOnayla = async (o: string, baslik: string, ozet: string): Promise<Sonuc> =>
  yap([o], (c) => olayKabul(c, "sahip", o, baslik, ozet));
export const olaySil = async (o: string): Promise<Sonuc> => yap([o], (c) => olayReddet(c, "sahip", o));
export const talepKapat = async (id: string, kabul: boolean): Promise<Sonuc> =>
  yap([id], (c) => katkiKapat(c, id, kabul));

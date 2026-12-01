"use client";
import { gununYapraklari } from "@vefa/core";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BOS_SUZGEC,
  bugun,
  emanetOku,
  emanetYaz,
  gunAdi,
  nehir,
  suz,
  tarihMetni,
  type Ozet,
  type Suzgec,
} from "./ortak.ts";
import { KisiSatiri, Levha } from "./parca.tsx";

let bellek: Promise<Ozet[]> | undefined;
const dizinAl = (): Promise<Ozet[]> =>
  (bellek ??= fetch("/veri/index.json")
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<{ kisiler: Ozet[] }>;
    })
    .then((d) => d.kisiler)
    .catch((e: unknown) => {
      bellek = undefined;
      throw e;
    }));

function useDizin(): Ozet[] | "hata" | undefined {
  const [d, setD] = useState<Ozet[] | "hata">();
  useEffect(() => {
    let gecerli = true;
    dizinAl().then(
      (x) => {
        if (gecerli) setD(x);
      },
      () => {
        if (gecerli) setD("hata");
      },
    );
    return () => {
      gecerli = false;
    };
  }, []);
  return d;
}

const Bekle = ({ d }: { d: "hata" | undefined }) => (
  <p role="status" className="soluk">
    {d === "hata" ? "Arşiv yüklenemedi. Bağlantını denetleyip sayfayı yenile." : "Arşiv açılıyor…"}
  </p>
);

/** Bugünün yaprağı cihazın takviminden seçilir. 29 Şubat, artık olmayan yılda 28 Şubat ile anılır. */
export function Bugun() {
  const d = useDizin();
  const [b, setB] = useState<ReturnType<typeof bugun>>();
  useEffect(() => {
    setB(bugun());
    const z = setInterval(() => {
      setB(bugun());
    }, 60_000);
    return () => {
      clearInterval(z);
    };
  }, []);
  if (!b || !Array.isArray(d)) return <Bekle d={d === "hata" ? d : undefined} />;
  const yapraklar = gununYapraklari(b.yil, b.ay, b.gun);
  const kisiler = d.filter(
    (k) =>
      k.tarih.tur === "sehadet" && k.tarih.hassasiyet === "gun" && yapraklar.includes(k.tarih.deger.slice(5)),
  );
  return (
    <section aria-labelledby="bugun">
      <p className="ust-yazi">Bugünün yaprağı</p>
      <h1 id="bugun" className="gun-basligi">
        {gunAdi(b.anahtar)}
      </h1>
      {kisiler.length ? (
        <ul className="satirlar">
          {kisiler.map((k) => (
            <KisiSatiri key={k.slug} k={k} yilGoster />
          ))}
        </ul>
      ) : (
        <p className="bos">
          Arşivimizde bugün için kayıtlı bir isim henüz yok. Bu, bugün kimsenin şehit olmadığı anlamına
          gelmez.
        </p>
      )}
      {yapraklar.length > 1 && <p className="soluk">29 Şubat şehitleri bu yıl bugün anılıyor.</p>}
      <p>
        <Link href={`/gun/${b.anahtar}/`}>Bu günün sayfası</Link>
      </p>
    </section>
  );
}

const PARCA = 120;

/** Zaman Nehri: bölümler kaydırdıkça eklenir; yıl seçilince o yıla kadar açılır. */
export function Nehir() {
  const d = useDizin();
  const [acik, setAcik] = useState(PARCA);
  const son = useRef<HTMLDivElement>(null);
  const kisiler = Array.isArray(d) ? d : [];
  const yillar = useMemo(() => [...new Set(kisiler.map((k) => k.tarih.deger.slice(0, 4)))], [kisiler]);
  useEffect(() => {
    const el = son.current;
    if (!el) return;
    const g = new IntersectionObserver(
      (e) => {
        if (e.some((x) => x.isIntersecting)) setAcik((n) => n + PARCA);
      },
      { rootMargin: "800px" },
    );
    g.observe(el);
    return () => {
      g.disconnect();
    };
  }, [acik, kisiler.length]);
  if (!Array.isArray(d)) return <Bekle d={d} />;
  const git = (yil: string) => {
    const i = kisiler.findIndex((k) => k.tarih.deger.startsWith(yil));
    setAcik((n) => Math.max(n, i + PARCA));
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>(`[data-yil="${yil}"]`);
        el?.scrollIntoView();
        el?.focus({ preventScroll: true });
      });
    });
  };
  let onceki = "";
  return (
    <>
      <label className="yil-sec">
        Yıla git{" "}
        <select
          defaultValue=""
          onChange={(e) => {
            git(e.target.value);
          }}
        >
          <option value="" disabled>
            Seç
          </option>
          {yillar.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </label>
      {nehir(kisiler.slice(0, acik)).map((b) => {
        const yil = b.kimlik.slice(0, 4);
        const ilk = yil !== onceki;
        onceki = yil;
        return (
          <section key={b.kimlik} className="ay">
            <h2 tabIndex={-1} data-yil={ilk ? yil : undefined}>
              {b.baslik}
            </h2>
            <ul className="satirlar">
              {b.kisiler.map((k) => (
                <KisiSatiri key={k.slug} k={k} />
              ))}
            </ul>
          </section>
        );
      })}
      {acik < kisiler.length ? (
        <div ref={son}>
          <button
            type="button"
            onClick={() => {
              setAcik((n) => n + PARCA);
            }}
          >
            Daha eskiler
          </button>
        </div>
      ) : (
        <p className="soluk">Arşivin başlangıcı: 1 Ocak 1996</p>
      )}
    </>
  );
}

const EN_COK = 200;

export function Arama() {
  const d = useDizin();
  const [s, setS] = useState<Suzgec>(BOS_SUZGEC);
  const kisiler = Array.isArray(d) ? d : [];
  const sonuc = useMemo(() => suz(kisiler, s), [kisiler, s]);
  const secenek = (f: (k: Ozet) => string | null) =>
    [...new Set(kisiler.map(f).filter((x): x is string => x !== null))].sort((a, b) =>
      a.localeCompare(b, "tr"),
    );
  const alanlar: [keyof Suzgec, string, string[]][] = [
    ["kurum", "Kurum", secenek((k) => k.kurum)],
    ["rutbe", "Rütbe / unvan", secenek((k) => k.rutbe)],
    ["il", "Şehadet ili", secenek((k) => k.il)],
    ["ilkYil", "Yıldan", secenek((k) => k.tarih.deger.slice(0, 4))],
    ["sonYil", "Yıla", secenek((k) => k.tarih.deger.slice(0, 4))],
  ];
  return (
    <>
      <form
        role="search"
        className="arama"
        onSubmit={(e) => {
          e.preventDefault();
        }}
      >
        <label className="genis">
          İsim, rütbe, yer ya da yıl
          <input
            type="search"
            value={s.yazi}
            autoComplete="off"
            onChange={(e) => {
              setS({ ...s, yazi: e.target.value });
            }}
          />
        </label>
        {alanlar.map(([a, ad, degerler]) => (
          <label key={a}>
            {ad}
            <select
              value={s[a]}
              onChange={(e) => {
                setS({ ...s, [a]: e.target.value });
              }}
            >
              <option value="">Hepsi</option>
              {degerler.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
      </form>
      {Array.isArray(d) ? (
        <>
          <p role="status">
            {sonuc.length} kayıt{sonuc.length > EN_COK && `, ilk ${String(EN_COK)} gösteriliyor`}
          </p>
          <ul className="satirlar">
            {sonuc.slice(0, EN_COK).map((k) => (
              <KisiSatiri key={k.slug} k={k} />
            ))}
          </ul>
        </>
      ) : (
        <Bekle d={d} />
      )}
    </>
  );
}

export function EmanetDugmesi({ slug }: { slug: string }) {
  const [var_, setVar] = useState<boolean>();
  const [hata, setHata] = useState(false);
  useEffect(() => {
    setVar(emanetOku().includes(slug));
  }, [slug]);
  return (
    <>
      <button
        type="button"
        className={var_ ? undefined : "ana"}
        aria-pressed={var_ ?? false}
        disabled={var_ === undefined}
        onClick={() => {
          const yeni = !var_;
          if (emanetYaz(slug, yeni)) setVar(yeni);
          else setHata(true);
        }}
      >
        {var_ ? "Emanetimde" : "Emanet al"}
      </button>
      {hata && <span role="alert">Tarayıcın kayıt tutmaya izin vermiyor.</span>}
    </>
  );
}

/** Sıradaki yıl dönümü, bugünden itibaren gün olarak. */
function kalanGun(k: Ozet, simdi: Date): number {
  const [, a, g] = k.tarih.deger.split("-").map(Number);
  const bas = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate());
  for (const y of [bas.getFullYear(), bas.getFullYear() + 1]) {
    // 29 Şubat, artık olmayan yılda 28 Şubat'ta anılır.
    const gun = a === 2 && g === 29 && new Date(y, 1, 29).getMonth() !== 1 ? 28 : (g ?? 1);
    const t = new Date(y, (a ?? 1) - 1, gun);
    if (t >= bas) return Math.round((t.getTime() - bas.getTime()) / 86_400_000);
  }
  return 366;
}

export function Emanetler() {
  const d = useDizin();
  const [sluglar, setSluglar] = useState<string[]>();
  useEffect(() => {
    setSluglar(emanetOku());
  }, []);
  if (!Array.isArray(d) || !sluglar) return <Bekle d={d === "hata" ? d : undefined} />;
  const simdi = new Date();
  const gunlu = (k: Ozet) => k.tarih.tur === "sehadet" && k.tarih.hassasiyet === "gun";
  const liste = d
    .filter((k) => sluglar.includes(k.slug))
    .map((k) => ({ k, kalan: gunlu(k) ? kalanGun(k, simdi) : null }))
    .sort((a, b) => (a.kalan ?? 999) - (b.kalan ?? 999));
  if (!liste.length)
    return (
      <p className="bos">
        Henüz emanetin yok. Bir şehidimizin sayfasında “Emanet al” dediğinde burada görünür ve yıl dönümünü
        sana gösteririz. <Link href="/akis/">Zaman Nehri&apos;ne git</Link>
      </p>
    );
  return (
    <ul className="satirlar">
      {liste.map(({ k, kalan }) => (
        <li key={k.slug} className="satir">
          <Link href={`/sehit/${k.slug}/`}>
            <span className="satir-ad">{k.ad}</span>
            <span className="satir-alt">{tarihMetni(k.tarih)}</span>
          </Link>
          <span className="satir-tarih">
            {kalan === 0 ? (
              <b className="al">Bugün</b>
            ) : kalan === null ? (
              "günü bilinmiyor"
            ) : (
              `${String(kalan)} gün sonra`
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Bir dakikalık sükût. Sayaç, ses, paylaşım yok; ekran yalnız adı gösterir, Esc ya da dokunuşla biter. */
export function Sukut() {
  const p = useSearchParams();
  const yol = useRouter();
  const d = useDizin();
  const slug = p.get("k") ?? "";
  const k = Array.isArray(d) ? d.find((x) => x.slug === slug) : undefined;
  const [bitti, setBitti] = useState(false);
  useEffect(() => {
    if (!k) return;
    const z = setTimeout(() => {
      setBitti(true);
    }, 60_000);
    const tus = (e: KeyboardEvent) => {
      if (e.key === "Escape") yol.push(`/sehit/${k.slug}/`);
    };
    window.addEventListener("keydown", tus);
    return () => {
      clearTimeout(z);
      window.removeEventListener("keydown", tus);
    };
  }, [k, yol]);
  if (!k) return Array.isArray(d) ? <p className="bos">Kayıt bulunamadı.</p> : <Bekle d={d} />;
  return (
    <div
      className={bitti ? "sukut bitti" : "sukut"}
      role="dialog"
      aria-modal="true"
      aria-label={`${k.ad} için sükût`}
    >
      <p className="sukut-ad">{k.ad}</p>
      <p>{tarihMetni(k.tarih)}</p>
      <Link href={`/sehit/${k.slug}/`} autoFocus>
        {bitti ? "Ruhu şad olsun" : "Bitir"}
      </Link>
    </div>
  );
}

export function DuzeltFormu({ uc }: { uc: string | null }) {
  const p = useSearchParams();
  const [durum, setDurum] = useState<"" | "gidiyor" | "tamam" | "hata">("");
  const [ileti, setIleti] = useState("");
  const slug = /^[a-z0-9-]{0,200}$/.test(p.get("k") ?? "") ? (p.get("k") ?? "") : "";
  if (!uc) return <p className="bos">Başvuru alımı, arşiv herkese açılırken başlayacak.</p>;
  if (durum === "tamam")
    return (
      <p role="status" className="bos">
        Talebin bize ulaştı. Kaldırma taleplerinde içerik önce gizlenir, sonra incelenir.
      </p>
    );
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setDurum("gidiyor");
        fetch(uc, { method: "POST", body: f, credentials: "omit" })
          .then(async (r) => {
            setIleti(r.ok ? "" : await r.text());
            setDurum(r.ok ? "tamam" : "hata");
          })
          .catch(() => {
            setIleti("Bağlantı kurulamadı.");
            setDurum("hata");
          });
      }}
    >
      <input type="hidden" name="slug" value={slug} />
      <fieldset>
        <legend>Talebin</legend>
        {(
          [
            ["duzeltme", "Bilgi düzeltilsin"],
            ["belge", "Bilgi ya da fotoğraf göndereceğim"],
            ["kaldirma", "İçerik kaldırılsın"],
          ] as const
        ).map(([v, ad], i) => (
          <label key={v} className="secim">
            <input type="radio" name="tur" value={v} defaultChecked={i === 0} /> {ad}
          </label>
        ))}
      </fieldset>
      <label>
        Açıklama
        <textarea name="mesaj" rows={6} required minLength={10} maxLength={4000} />
      </label>
      <label>
        Fotoğraf (isteğe bağlı, JPEG/PNG, en çok 10 MB)
        <input type="file" name="dosya" accept="image/jpeg,image/png" />
      </label>
      <label>
        Sana nasıl ulaşalım? (isteğe bağlı)
        <input type="text" name="iletisim" maxLength={200} autoComplete="email" />
      </label>
      {/* İnsanların görmediği alan; dolduran otomatik gönderidir. */}
      <div className="gizli" aria-hidden="true">
        <label>
          Boş bırak
          <input type="text" name="web" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p className="soluk">
        Kimlik belgesi gönderme. Yazdıkların yalnız bu talep için kullanılır, karar verildikten 6 ay sonra
        silinir. <Link href="/gizlilik/">Gizlilik</Link>
      </p>
      <p className="eylemler">
        <button className="ana" disabled={durum === "gidiyor"}>
          Gönder
        </button>
        {durum === "hata" && (
          <span role="alert" className="al">
            Gönderilemedi. {ileti}
          </span>
        )}
      </p>
    </form>
  );
}

export { Levha };

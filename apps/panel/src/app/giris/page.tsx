import { giris } from "../../lib/eylem.ts";

export default async function Giris({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  return (
    <form action={giris} className="kart" style={{ maxWidth: "24rem", margin: "15vh auto" }}>
      <h1>Vefa Arşivi Paneli</h1>
      <label>
        Parola
        <input type="password" name="parola" autoComplete="current-password" autoFocus required />
      </label>
      {(await searchParams).hata && (
        <p role="alert" className="hata">
          Giriş yapılamadı. Parolayı denetle, çok denediysen bir dakika bekle.
        </p>
      )}
      <p>
        <button className="ana">Giriş</button>
      </p>
    </form>
  );
}

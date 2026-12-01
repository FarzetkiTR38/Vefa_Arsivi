"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Sürükle-bırak. Hak kaydı (dayanak + atıf + kaynak künyesi) dolmadan sunucu kabul etmez. */
export function FotoEkle() {
  const [durum, setDurum] = useState("");
  const yol = useRouter();
  return (
    <details className="kart">
      <summary>Fotoğraf ekle</summary>
      <form
        action={async (f) => {
          const r = await fetch("/medya/ekle", { method: "POST", body: f });
          setDurum(r.ok ? "Eklendi, onay bekliyor." : await r.text());
          if (r.ok) yol.refresh();
        }}
      >
        <label>
          Dosya (JPEG/PNG, en çok 10 MB)
          <input type="file" name="dosya" accept="image/jpeg,image/png" required />
        </label>
        <label>
          Kişi sayfasının adresi ya da kimliği
          <input type="text" name="kisi" required />
        </label>
        <label>
          Dayanak
          <select name="dayanak" required defaultValue="">
            <option value="" disabled>
              Seç
            </option>
            <option value="resmi_kaynakli">Resmî kaynakta yayımlanmış</option>
            <option value="aile_izni">Aile izni</option>
            <option value="kurum_izni">Kurum izni</option>
            <option value="acik_lisans">Açık lisans</option>
          </select>
        </label>
        <label>
          Atıf metni (fotoğrafın altında görünür)
          <input type="text" name="atif" required />
        </label>
        <label>
          Kaynak künyesi (nereden, ne zaman, hangi izinle)
          <input type="text" name="kunye" minLength={10} required />
        </label>
        <p className="eylemler">
          <button className="ana">Ekle</button>
          <span role="status">{durum}</span>
        </p>
      </form>
    </details>
  );
}

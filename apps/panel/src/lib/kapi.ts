import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { CEREZ, jetonGecerli, yerelKonak } from "./oturum.ts";

export async function girisli(): Promise<boolean> {
  return yerelKonak((await headers()).get("host")) && jetonGecerli((await cookies()).get(CEREZ)?.value);
}

/** Her sayfanın ilk satırı. Yalnız yerleşime güvenilmez. */
export async function girisSart(): Promise<void> {
  if (!(await girisli())) redirect("/giris");
}

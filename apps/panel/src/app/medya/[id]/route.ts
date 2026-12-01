import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { girisli } from "../../../lib/kapi.ts";
import { veriDizini } from "../../../lib/dizin.ts";
import { UUID, sorgu } from "../../../lib/veri.ts";

const yok = () => new Response("Bulunamadı", { status: 404 });

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!(await girisli())) return new Response("Yetkisiz", { status: 401 });
  const { id } = await params;
  if (!UUID.test(id)) return yok();
  const [m] = await sorgu<{ path: string; mime: string }>("select path, mime from media where id = $1", [id]);
  if (!m || !/^image\/(jpeg|png|webp|gif)$/.test(m.mime)) return yok();
  const yol = resolve(veriDizini(), m.path);
  if (!yol.startsWith(resolve(veriDizini(), "media") + sep)) return yok();
  try {
    return new Response(new Uint8Array(await readFile(yol)), {
      headers: {
        "Content-Type": m.mime,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return yok();
  }
}

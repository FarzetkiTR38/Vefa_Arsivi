import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { veriDizini } from "../../../../lib/dizin.ts";
import { girisli } from "../../../../lib/kapi.ts";

export async function GET(_: Request, { params }: { params: Promise<{ ad: string }> }): Promise<Response> {
  if (!(await girisli())) return new Response("Yetkisiz", { status: 401 });
  const m = /^[0-9a-f]{64}\.(jpg|png)$/.exec((await params).ad);
  if (!m) return new Response("Bulunamadı", { status: 404 });
  try {
    return new Response(new Uint8Array(await readFile(join(veriDizini(), "katki", m[0]))), {
      headers: {
        "Content-Type": m[1] === "png" ? "image/png" : "image/jpeg",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Bulunamadı", { status: 404 });
  }
}

import { resolve } from "node:path";

/** Komut, kökten çalıştırılır (corepack pnpm panel). */
export const veriDizini = (): string =>
  resolve(process.env.VEFA_KOK ?? process.cwd(), process.env.VEFA_DATA_DIR ?? "./data");

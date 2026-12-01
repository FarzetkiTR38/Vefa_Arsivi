import { writeFileSync } from "node:fs";
import { css } from "./renk.ts";

writeFileSync(new URL("./tokens.css", import.meta.url), css());

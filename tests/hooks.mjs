import { registerHooks } from "node:module";
registerHooks({ resolve(s, c, n) { if (s.startsWith("@/")) return n(new URL("../" + s.slice(2) + ".ts", import.meta.url).href, c); try { return n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; } } });

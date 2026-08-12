import http from "node:http";
import { createHandler } from "./api.js";
import { MemoryStore } from "./store.js";

const port = Number.parseInt(process.env.PORT || "8787", 10);

export function createServer() {
  return http.createServer(createHandler({ store: new MemoryStore(), authSecret: process.env.CAREFLOW_AUTH_SECRET || "" }));
}

if (process.argv[1] && import.meta.url === new URL(`file:///${process.argv[1].replaceAll("\\", "/")}`).href) {
  if ((process.env.CAREFLOW_AUTH_SECRET || "").length < 32) { console.error("CAREFLOW_AUTH_SECRET must contain at least 32 characters"); process.exit(1); }
  createServer().listen(port, "127.0.0.1", () => console.log(`CareFlow compliance agent listening on 127.0.0.1:${port}`));
}

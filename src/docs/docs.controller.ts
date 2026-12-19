import type { Request, RequestHandler, Response } from "express";
import { fileURLToPath } from "node:url";

export function showDocs(_req: Request, res: Response): void {
  res.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
  );
  res.sendFile("index.html", { root: import.meta.dirname });
}

export function downloadSpec(_req: Request, res: Response): void {
  res.download(
    fileURLToPath(new URL("../../docs/openapi.yaml", import.meta.url)),
  );
}

export function serveAsset(asset: string): RequestHandler {
  const path = fileURLToPath(import.meta.resolve(`swagger-ui-dist/${asset}`));
  return (_req, res) => {
    res.sendFile(path);
  };
}

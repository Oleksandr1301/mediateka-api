import { Router } from "express";
import { downloadSpec, serveAsset, showDocs } from "./docs.controller.ts";

export const docsRouter = Router();

docsRouter.get("/", showDocs);
docsRouter.get("/openapi.yaml", downloadSpec);

// Expose only the assets used by this page, excluding the default demo initializer.
for (const asset of [
  "swagger-ui.css",
  "swagger-ui-bundle.js",
  "favicon-32x32.png",
]) {
  docsRouter.get(`/${asset}`, serveAsset(asset));
}

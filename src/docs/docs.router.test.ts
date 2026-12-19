import { readFile } from "node:fs/promises";
import request from "supertest";
import { expect, it } from "vitest";
import { app } from "../app.ts";

it("serves Swagger UI and its local assets without a session", async () => {
  const page = await request(app)
    .get("/docs")
    .expect(200)
    .expect("Content-Type", /html/);
  expect(page.headers["content-security-policy"]).toContain(
    "default-src 'self'",
  );
  expect(page.text).toMatch(
    /<script\b[^>]*\bsrc=["']\/docs\/swagger-ui-bundle\.js["']/,
  );
  expect(page.text).toMatch(
    /<link\b[^>]*\bhref=["']\/docs\/swagger-ui\.css["']/,
  );
  expect(page.text).toMatch(/<div\b[^>]*\bid=["']swagger-ui["']/);
  expect(page.text).toMatch(/SwaggerUIBundle\s*\(\s*\{/);
  expect(page.text).toMatch(/dom_id:\s*["']#swagger-ui["']/);
  expect(page.text).toMatch(/url:\s*["']\/docs\/openapi\.yaml["']/);
  expect(page.text).toMatch(/validatorUrl:\s*null/);
  for (const [, path] of page.text.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
    expect(path).toMatch(/^\/docs\//);
    await request(app).get(path).expect(200);
  }
  await request(app).get("/docs/swagger-initializer.js").expect(404);
});

it("downloads the exact OpenAPI source without a session", async () => {
  const file = "docs/openapi.yaml";
  const response = await request(app)
    .get("/docs/openapi.yaml")
    .expect(200)
    .expect("Content-Disposition", /attachment.*openapi.yaml/);
  expect(response.text).toBe(await readFile(file, "utf8"));
});

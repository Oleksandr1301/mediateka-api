import SwaggerParser from "@apidevtools/swagger-parser";
import Ajv from "ajv";
import { expect, it } from "vitest";
import { z } from "zod";
import { loginSchema, registerSchema } from "../auth/auth.schema.ts";
import { applyCompletionRule } from "../media/completion-rule.ts";
import { createMediaSchema, updateMediaSchema } from "../media/media.schema.ts";

const api = await SwaggerParser.validate("docs/openapi.yaml", {
  resolve: { external: false },
});
if (!("openapi" in api) || api.openapi !== "3.0.3")
  throw new Error("Expected OpenAPI 3.0.3");
const ajv = new Ajv();
const json = z.object({
  schema: z.record(z.string(), z.unknown()),
  examples: z.record(z.string(), z.object({ value: z.unknown() })).optional(),
  example: z.unknown().optional(),
});
const body = z.object({ content: z.object({ "application/json": json }) });

function requestBody(value: unknown) {
  const media = body.parse(value).content["application/json"];
  return {
    validate: ajv.compile(media.schema),
    examples: Object.values(media.examples ?? {}).map(({ value }) => value),
  };
}

const create = requestBody(api.paths?.["/media"]?.post?.requestBody);
const update = requestBody(api.paths?.["/media/{id}"]?.patch?.requestBody);
const item = { title: "Arrival", type: "movie" };

it.each([
  [undefined, false, true],
  ["planned", false, false],
  ["in_progress", false, false],
  ["completed", true, true],
] as const)(
  "checks rating eligibility with status %s",
  (status, canCreate, canUpdate) => {
    const fields = status === undefined ? {} : { status };
    expect(create.validate({ ...item, ...fields })).toBe(true);
    expect(update.validate({ title: item.title, ...fields })).toBe(true);
    expect(create.validate({ ...item, ...fields, rating: 4 })).toBe(canCreate);
    expect(update.validate({ ...fields, rating: 4 })).toBe(canUpdate);
  },
);

it.each([0, 1, 2, 3, 4, 5, 6, 2.5, null])(
  "checks rating %s on both writes",
  (rating) => {
    const changes = { status: "completed", rating };
    const expected = updateMediaSchema.safeParse(changes).success;
    expect(create.validate({ ...item, ...changes })).toBe(expected);
    expect(update.validate(changes)).toBe(expected);
  },
);

it.each([
  ["empty", ""],
  ["whitespace", " \n\t "],
  ["one character", "A"],
  ["100 characters", "x".repeat(100)],
  ["101 characters", "x".repeat(101)],
  ["leading space", " " + "x".repeat(100)],
  ["trailing space", "x".repeat(100) + " "],
  ["internal whitespace", "  A\n B  "],
  ["long interior", "A" + " ".repeat(99) + "B"],
])("matches trimmed title validation for %s", (_, title) => {
  const input = { ...item, title };
  expect(create.validate(input)).toBe(
    createMediaSchema.safeParse(input).success,
  );
  expect(update.validate({ title })).toBe(
    updateMediaSchema.safeParse({ title }).success,
  );
});

const operations = [
  ["POST /auth/register", 201, false, [409]],
  ["POST /auth/login", 200, false, [401]],
  ["POST /auth/logout", 204, false, []],
  ["GET /auth/me", 200, true, [401]],
  ["GET /media", 200, true, [401]],
  ["POST /media", 201, true, [401]],
  ["GET /media/{id}", 200, true, [401, 404]],
  ["PATCH /media/{id}", 200, true, [401, 404]],
  ["DELETE /media/{id}", 204, true, [401, 404]],
] as const;

const documented = new Map<string, unknown>();
for (const path of Object.keys(api.paths ?? {})) {
  const entry = api.paths?.[path];
  for (const [method, operation] of Object.entries(entry ?? {})) {
    if (/^(get|post|put|patch|delete|head|options|trace)$/.test(method)) {
      documented.set(`${method.toUpperCase()} ${path}`, operation);
    }
  }
}

it("documents exactly the current operations on this origin with cookie authentication", () => {
  expect(api.servers).toEqual([{ url: "/" }]);
  expect(api.components?.securitySchemes?.session).toMatchObject({
    type: "apiKey",
    in: "cookie",
    name: "session",
  });
  expect([...documented.keys()].sort()).toEqual(
    operations.map(([name]) => name).sort(),
  );
});

const errorBody = z.object({ message: z.string() }).strict();
const validationError = errorBody.extend({
  errors: z.record(z.string(), z.array(z.string())),
});

it.each(operations)(
  "checks security, statuses and error responses for %s",
  (name, success, protectedRoute, errors) => {
    const op = z
      .object({
        security: z.unknown().optional(),
        responses: z.record(z.string(), z.unknown()),
      })
      .parse(documented.get(name));
    expect(op.security ?? api.security ?? []).toEqual(
      protectedRoute ? [{ session: [] }] : [],
    );
    const failures = [400, ...errors, 413, 415, 500];
    expect(Object.keys(op.responses).sort()).toEqual(
      [success, ...failures].map(String).sort(),
    );
    if (success === 204)
      expect(op.responses[success]).not.toHaveProperty("content");
    for (const status of failures) {
      const media = body.parse(op.responses[status]).content[
        "application/json"
      ];
      const expected = status === 400 ? validationError : errorBody;
      const validate = ajv.compile(media.schema);
      const samples = media.examples
        ? Object.values(media.examples).map((e) => e.value)
        : [media.example];
      expect(samples.length).toBeGreaterThan(0);
      for (const sample of samples) {
        expected.parse(sample);
        expect(validate(sample)).toBe(true);
      }
      expect(validate({})).toBe(false);
      if (status === 400)
        expect(validate({ message: "Invalid request" })).toBe(false);
    }
  },
);

it("validates the registration and login examples against both contracts", () => {
  for (const [request, schema] of [
    [
      requestBody(api.paths?.["/auth/register"]?.post?.requestBody),
      registerSchema,
    ],
    [requestBody(api.paths?.["/auth/login"]?.post?.requestBody), loginSchema],
  ] as const) {
    expect(request.examples).toHaveLength(1);
    const [example] = request.examples;
    expect(request.validate(example)).toBe(true);
    schema.parse(example);
  }
});

it("accepts all four creation examples and covers every media type", () => {
  expect(create.examples).toHaveLength(4);
  const types = create.examples.map((example) => {
    expect(create.validate(example)).toBe(true);
    const input = createMediaSchema.parse(example);
    applyCompletionRule(null, input, new Date());
    return input.type;
  });
  expect(types.sort()).toEqual(["book", "game", "movie", "series"]);
});

it("accepts all five edits with their documented starting states", () => {
  expect(update.examples).toHaveLength(5);
  const now = new Date();
  const completed = applyCompletionRule(
    null,
    { status: "completed", rating: 4 },
    now,
  );
  const planned = applyCompletionRule(null, {}, now);
  for (const example of update.examples) {
    expect(update.validate(example)).toBe(true);
    const input = updateMediaSchema.parse(example);
    const current =
      input.status === "planned" ||
      (input.rating !== undefined && input.status === undefined)
        ? completed
        : planned;
    applyCompletionRule(current, input, now);
  }
});

it("documents optional rating sorting and a valid sorted page", () => {
  const list = api.paths?.["/media"]?.get;
  for (const [name, values] of [
    ["sortBy", ["rating"]],
    ["sortOrder", ["asc", "desc"]],
  ] as const) {
    const parameter = list?.parameters?.find(
      (p) => "name" in p && p.name === name,
    );
    expect(parameter).toMatchObject({
      in: "query",
      schema: { type: "string", enum: values },
    });
    expect(parameter).not.toHaveProperty("required", true);
    expect(parameter).not.toHaveProperty("schema.default");
  }
  const page = body.parse(list?.responses[200]).content["application/json"];
  const example = page.examples?.byRating?.value;
  const pageValidator = new Ajv({ nullable: true });
  pageValidator.addFormat(
    "date-time",
    (value: string) => z.iso.datetime().safeParse(value).success,
  );
  const validate = pageValidator.compile(page.schema);
  expect(validate(example), pageValidator.errorsText(validate.errors)).toBe(
    true,
  );
  expect(example).toMatchObject({
    items: [{ rating: 5 }, { rating: 1 }, { rating: null }],
  });
});

it("documents the optional media type filter", () => {
  const list = api.paths?.["/media"]?.get;
  const parameter = list?.parameters?.find(
    (p) => "name" in p && p.name === "type",
  );
  expect(parameter).toMatchObject({
    in: "query",
    schema: { type: "string", enum: ["book", "movie", "series", "game"] },
  });
  expect(parameter).not.toHaveProperty("required", true);
  expect(parameter).not.toHaveProperty("schema.default");
});

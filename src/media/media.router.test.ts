import { z } from "zod";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});

describe("GET /media rating order", () => {
  const pageBody = z.object({
    items: z.array(z.record(z.string(), z.unknown())),
    totalItems: z.number(),
  });

  async function createList() {
    const { id: userId } = await prisma.user.findFirstOrThrow();
    // Insert out of timestamp order so descending id alone cannot pass.
    const rows = [
      ["older four", 4, 1],
      ["first four", 4, 3],
      ["second four", 4, 3],
      ["later id four", 4, 2],
      ["one", 1, 5],
      ["five", 5, 4],
      ["two", 2, 6],
      ["three", 3, 7],
      ["unrated", null, 9],
      ["planned", null, 9],
      ["in_progress", null, 8],
    ] as const;
    for (const [title, rating, day] of rows) {
      const createdAt = new Date(Date.UTC(2026, 0, day));
      const status =
        title === "planned" || title === "in_progress" ? title : "completed";
      await prisma.mediaItem.create({
        data: {
          userId,
          title,
          rating,
          status,
          type: "book",
          createdAt,
          completedAt: status === "completed" ? createdAt : null,
        },
      });
    }
  }

  const fours = ["second four", "first four", "later id four", "older four"];
  const unrated = ["planned", "unrated", "in_progress"];
  const newest = [...unrated, "three", "two", "one", "five", ...fours];
  const orders = {
    asc: ["one", "two", "three", ...fours, "five", ...unrated],
    desc: ["five", ...fours, "three", "two", "one", ...unrated],
  };

  it("keeps the default page and item shape before and after sorting", async () => {
    await createList();
    const before = await agent.get("/media").expect(200);
    expect(before.body).toEqual({
      items: newest.map((title): unknown => expect.objectContaining({ title })),
      page: 1,
      perPage: 20,
      totalItems: 11,
      totalPages: 1,
    });
    expect(Object.keys(pageBody.parse(before.body).items[0]).sort()).toEqual([
      "completedAt",
      "createdAt",
      "id",
      "rating",
      "status",
      "title",
      "type",
      "updatedAt",
    ]);
    await agent.get("/media?sortBy=rating").expect(200);
    const after = await agent.get("/media").expect(200);
    expect(after.body).toEqual(before.body);
  });

  it("defaults to descending when only rating is selected", async () => {
    await createList();
    const implicit = await agent.get("/media?sortBy=rating").expect(200);
    const explicit = await agent
      .get("/media?sortBy=rating&sortOrder=desc")
      .expect(200);
    expect(pageBody.parse(implicit.body).items).toMatchObject(
      orders.desc.map((title) => ({ title })),
    );
    expect(implicit.body).toEqual(explicit.body);
  });

  for (const direction of ["asc", "desc"] as const) {
    const url = `/media?sortBy=rating&sortOrder=${direction}`;
    it(`orders ties and unrated items across pages in ${direction} order`, async () => {
      await createList();
      const expected = orders[direction];
      const all = await agent.get(url).expect(200);
      const { items } = pageBody.parse(all.body);
      expect(items).toMatchObject(expected.map((title) => ({ title })));
      for (let page = 1; page <= 6; page++) {
        const res = await agent
          .get(`${url}&page=${page}&perPage=2`)
          .expect(200);
        expect(res.body).toEqual({
          items: items.slice((page - 1) * 2, page * 2),
          page,
          perPage: 2,
          totalItems: 11,
          totalPages: 6,
        });
      }
    });

    it(`isolates both owners and status totals in ${direction} order`, async () => {
      await createList();
      const other = request.agent(app);
      await other
        .post("/auth/register")
        .send({ email: "second@example.com", password: crypto.randomUUID() })
        .expect(201);
      const foreign = await other
        .post("/media")
        .send({
          title: "Foreign",
          type: "movie",
          status: "completed",
          rating: 5,
        })
        .expect(201);
      const own = await other
        .get(url + "&status=completed&perPage=2")
        .expect(200);
      expect(own.body).toMatchObject({
        items: [foreign.body],
        totalItems: 1,
        totalPages: 1,
      });
      const all = await agent.get(url).expect(200);
      expect(pageBody.parse(all.body).items).toMatchObject(
        orders[direction].map((title) => ({ title })),
      );
      expect(all.body).toHaveProperty("totalItems", 11);
      for (const status of ["planned", "in_progress", "completed"]) {
        const expected = orders[direction].filter((title) =>
          status === "completed"
            ? title !== "planned" && title !== "in_progress"
            : title === status,
        );
        const res = await agent.get(url + "&status=" + status).expect(200);
        expect(res.body).toMatchObject({
          items: expected.map((title) => ({ title, status })),
          totalItems: expected.length,
        });
      }
      const last = await agent
        .get(url + "&status=completed&page=5&perPage=2")
        .expect(200);
      expect(last.body).toMatchObject({
        items: [{ title: "unrated" }],
        totalItems: 9,
        totalPages: 5,
      });
    });
  }

  it("returns empty pages with the requested pagination and filtered totals", async () => {
    const url = "/media?sortBy=rating&status=completed&page=6&perPage=2";
    const empty = await agent.get(url).expect(200);
    expect(empty.body).toEqual({
      items: [],
      page: 6,
      perPage: 2,
      totalItems: 0,
      totalPages: 0,
    });
    await createList();
    const past = await agent.get(url).expect(200);
    expect(past.body).toEqual({
      items: [],
      page: 6,
      perPage: 2,
      totalItems: 9,
      totalPages: 5,
    });
  });
});

describe("GET /media sort validation", () => {
  const validation = z.object({
    message: z.string(),
    errors: z.record(z.string(), z.array(z.string())),
  });
  it("rejects missing, invalid and expired sessions before sorting validation", async () => {
    const url = "/media?sortBy=invalid";
    await request(app).get(url).expect(401);
    await request(app)
      .get(url)
      .set("Cookie", `session=${crypto.randomUUID()}`)
      .expect(401);
    const active = await agent.get("/auth/me").expect(200);
    const { id: userId } = z.object({ id: z.number() }).parse(active.body);
    const sessions = await prisma.session.findMany({
      where: { userId },
      select: { id: true },
    });
    expect(sessions).toHaveLength(1);
    const expired = await prisma.session.updateMany({
      where: { id: sessions[0].id, userId },
      data: { expiresAt: new Date(0) },
    });
    expect(expired.count).toBe(1);
    await agent.get(url).expect(401, { message: "Unauthorized" });
  });

  it.each([
    ["sortBy", "title"],
    ["sortBy", "Rating"],
    ["sortBy", "RATING"],
    ["sortBy", ""],
    ["sortBy", "%20%20"],
    ["sortBy", "%20rating"],
    ["sortBy", "rating%20"],
    ["sortBy", "rating&sortBy=rating"],
    ["sortBy", "rating&sortBy=title"],
    ["sortOrder", "up"],
    ["sortOrder", "ASC"],
    ["sortOrder", "Desc"],
    ["sortOrder", ""],
    ["sortOrder", "%20"],
    ["sortOrder", "%20asc"],
    ["sortOrder", "desc%20"],
    ["sortOrder", "asc&sortOrder=asc"],
    ["sortOrder", "asc&sortOrder=desc"],
  ])("rejects %s=%s with allowed values", async (field, value) => {
    const prefix = field === "sortOrder" ? "sortBy=rating&" : "";
    const res = await agent
      .get(`/media?${prefix}${field}=${value}`)
      .expect(400);
    const error = validation.parse(res.body);
    expect(error.message).toContain(field);
    const messages = error.errors[field];
    expect(messages).toEqual([
      expect.stringMatching(field === "sortBy" ? /rating/ : /asc.*desc/),
    ]);
  });

  it.each(["asc", "desc"])("requires sortBy for %s", async (order) => {
    const res = await agent.get("/media?sortOrder=" + order).expect(400);
    const error = validation.parse(res.body);
    expect(error.message).toContain("sortBy");
    expect(error.errors.sortOrder).toEqual([
      expect.stringMatching(/sortBy.*rating/),
    ]);
  });

  it.each([
    [
      "sortOrder=desc&status=unknown",
      "status",
      /planned.*in_progress.*completed/,
    ],
    ["sortOrder=up", "sortOrder", /asc.*desc/],
    ["sortOrder=", "sortOrder", /asc.*desc/],
    ["sortOrder=asc&sortOrder=desc", "sortOrder", /asc.*desc/],
    ["sortOrder=asc&page=0", "page", />=1/],
    ["sortOrder=desc&perPage=101", "perPage", /<=100/],
  ] as const)(
    "reports missing sortBy alongside errors in %s",
    async (query, field, reason) => {
      const res = await agent.get("/media?" + query).expect(400);
      const { message, errors } = validation.parse(res.body);
      expect(message).toBe(`${field}: ${errors[field][0]}`);
      expect(errors[field][0]).toMatch(reason);
      expect(errors.sortOrder).toEqual(
        expect.arrayContaining([expect.stringContaining("sortBy=rating")]),
      );
    },
  );

  it.each([
    "status=unknown",
    "page=0",
    "page=1.5",
    "perPage=0",
    "perPage=101",
    "perPage=2.5",
  ])("preserves validation of %s", async (query) => {
    const res = await agent.get("/media?sortBy=rating&" + query).expect(400);
    expect(validation.parse(res.body).errors).toHaveProperty(
      query.split("=")[0],
    );
  });
});

describe("GET /media type filter", () => {
  const types = ["book", "movie", "series", "game"] as const;
  const statuses = ["planned", "in_progress", "completed"] as const;

  it("combines each type with every status and ignores unrelated names", async () => {
    const itemSchema = z.object({
      id: z.number(),
      type: z.enum(types),
      status: z.enum(statuses),
    });
    const created: z.infer<typeof itemSchema>[] = [];
    for (const type of types) {
      for (const status of statuses) {
        const res = await agent
          .post("/media")
          .send({ title: type, type, status })
          .expect(201);
        const { id } = z.object({ id: z.number() }).parse(res.body);
        created.push({ id, type, status });
      }
    }

    const unknown = "types=x&typeId=x&mediaType=x&type%255B%255D=x";
    await agent
      .get(`/media?${unknown}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({ totalItems: 12 });
      });
    for (const type of types) {
      const list = await agent
        .get(`/media?type=${type}&${unknown}`)
        .expect(200);
      const expected = created.filter((item) => item.type === type);
      const { items } = z
        .object({ items: itemSchema.array() })
        .parse(list.body);
      expect(items).toHaveLength(expected.length);
      expect(new Set(items.map((item) => item.id)).size).toBe(expected.length);
      expect(items).toEqual(expect.arrayContaining(expected));
      expect(list.body).toMatchObject({
        page: 1,
        perPage: 20,
        totalItems: 3,
        totalPages: 1,
      });
      for (const status of statuses) {
        const res = await agent
          .get(`/media?type=${type}&status=${status}`)
          .expect(200);
        expect(res.body).toMatchObject({
          items: [{ type, status }],
          totalItems: 1,
        });
      }
    }
    const planned = await agent.get("/media?status=planned").expect(200);
    expect(planned.body).toMatchObject({ totalItems: 4 });
  });

  it("orders only matching items before paging and keeps other owners out of totals", async () => {
    const { id: userId } = await prisma.user.findFirstOrThrow();
    const other = await prisma.user.create({
      data: { email: "other@example.com", passwordHash: "unused" },
    });
    const createdAt = new Date();
    for (const [title, rating] of [
      ["low", 1],
      ["first", 5],
      ["second", 5],
      ["unrated", null],
    ] as const) {
      await prisma.mediaItem.create({
        data: {
          userId,
          title,
          type: "book",
          status: "completed",
          rating,
          createdAt,
          completedAt: createdAt,
        },
      });
    }
    await agent
      .post("/media")
      .send({
        title: "Other type",
        type: "movie",
        status: "completed",
        rating: 4,
      })
      .expect(201);
    await prisma.mediaItem.create({
      data: {
        userId: other.id,
        title: "Private",
        type: "book",
        status: "completed",
        rating: 3,
        completedAt: createdAt,
      },
    });
    for (const [sort, titles] of [
      ["", ["unrated", "second", "first", "low"]],
      ["&sortBy=rating&sortOrder=asc", ["low", "second", "first", "unrated"]],
      ["&sortBy=rating&sortOrder=desc", ["second", "first", "low", "unrated"]],
      ["&sortBy=rating", ["second", "first", "low", "unrated"]],
    ] as const) {
      for (const page of [1, 2, 3]) {
        const res = await agent
          .get(
            `/media?type=book&status=completed&perPage=2&page=${page}${sort}`,
          )
          .expect(200);
        expect(res.body).toMatchObject({
          items: titles
            .slice((page - 1) * 2, page * 2)
            .map((title) => ({ title })),
          page,
          perPage: 2,
          totalItems: 4,
          totalPages: 2,
        });
      }
    }
    await agent.get("/media?type=game&page=4&perPage=3").expect(200, {
      items: [],
      page: 4,
      perPage: 3,
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("authenticates before validating type", async () => {
    const url = "/media?type[]=book";
    await request(app).get(url).expect(401);
    await request(app)
      .get(url)
      .set("Cookie", `session=${crypto.randomUUID()}`)
      .expect(401);
    const active = await agent.get("/auth/me").expect(200);
    const { id: userId } = z.object({ id: z.number() }).parse(active.body);
    const sessions = await prisma.session.findMany({
      where: { userId },
      select: { id: true },
    });
    expect(sessions).toHaveLength(1);
    const expired = await prisma.session.updateMany({
      where: { id: sessions[0].id, userId },
      data: { expiresAt: new Date(0) },
    });
    expect(expired.count).toBe(1);
    await agent.get(url).expect(401, { message: "Unauthorized" });
  });

  const typeMessage =
    "Use type exactly once with one of: book, movie, series, game";
  it.each([
    "type=Book",
    "type=BOOK",
    "type=music",
    "type=books",
    "type=",
    "type=%20%20",
    "type=%20book",
    "type=book%20",
    "type=book,movie",
    "type=book&type=movie",
    "type=book&type=book",
    "type=book&type=",
    "type[]=book",
    "type[]=book&type[]=movie",
    "type[0]=book",
    "type[name]=movie",
    "type=game&type[name]=movie",
    "type[=book",
    "type[name=movie",
    "type[]=book&type[=game",
    "type%5Bfilter%5D%5Bname%5D=series",
    "type=book&type%5B%5D=movie",
    "type=bad&type[]=movie&type[name]=game",
  ])("reports one type error for %s", async (query) => {
    await agent.get("/media?" + query).expect(400, {
      message: `type: ${typeMessage}`,
      errors: { type: [typeMessage] },
    });
  });

  it.each([
    ["type=books", "status=unknown&page=0"],
    ["type[]=book", "sortOrder=asc"],
    ["type[=game", "sortOrder=up&perPage=101"],
    ["type=", "sortBy=title&sortOrder=up"],
  ])("keeps every error alongside %s and %s", async (type, query) => {
    const validation = z.object({
      message: z.string(),
      errors: z.record(z.string(), z.array(z.string())),
    });
    const original = validation.parse(
      (await agent.get("/media?" + query).expect(400)).body,
    );
    const result = validation.parse(
      (await agent.get(`/media?${type}&${query}`).expect(400)).body,
    );
    expect(result.errors).toEqual({ ...original.errors, type: [typeMessage] });
    const [field, messages] = Object.entries(result.errors)[0];
    expect(result.message).toBe(`${field}: ${messages[0]}`);
  });
});

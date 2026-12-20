import { z } from "zod";
import { MediaStatus, MediaType } from "../../generated/prisma/enums.ts";

export const mediaTypeSchema = z.enum(MediaType);
export const mediaStatusSchema = z.enum(MediaStatus);

const titleSchema = z.string().trim().min(1).max(100);

export const ratingSchema = z.number().int().min(1).max(5);

export const createMediaSchema = z.strictObject({
  title: titleSchema,
  type: mediaTypeSchema,
  status: mediaStatusSchema.default("planned"),
  rating: ratingSchema.optional(),
});

export const updateMediaSchema = z
  .strictObject({
    title: titleSchema.optional(),
    type: mediaTypeSchema.optional(),
    status: mediaStatusSchema.optional(),
    rating: ratingSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    error: "At least one field is required",
    // Skip when the body already has other errors, such as unknown fields.
    when: (payload) => payload.issues.length === 0,
  });

const listQuery = z
  .object({
    type: z
      .enum(mediaTypeSchema.enum, {
        error: `Use type exactly once with one of: ${mediaTypeSchema.options.join(", ")}`,
      })
      .optional(),
    status: mediaStatusSchema.optional(),
    sortBy: z
      .literal("rating", { error: "Use sortBy=rating exactly once" })
      .optional(),
    sortOrder: z
      .enum(["asc", "desc"], {
        error: "Use sortOrder=asc or sortOrder=desc exactly once",
      })
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    perPage: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(
    ({ sortBy, sortOrder }) => sortOrder === undefined || sortBy !== undefined,
    {
      path: ["sortOrder"],
      error: "sortOrder requires sortBy=rating. Use asc or desc",
      // Check presence even when a field failed its own validation.
      when: ({ value }) => typeof value === "object" && value !== null,
    },
  );

export const listMediaQuerySchema = z.preprocess((query) => {
  // Express already decoded the keys. Route all bracket forms through one
  // invalid type value so the other fields still report their own errors.
  if (
    query &&
    typeof query === "object" &&
    Object.keys(query).some((key) => key.startsWith("type["))
  ) {
    return { ...query, type: null };
  }
  return query;
}, listQuery);

export const mediaIdParamsSchema = z.object({
  id: z.coerce.number().int().min(1).max(2147483647),
});

export type MediaStatusValue = z.infer<typeof mediaStatusSchema>;
export type CreateMediaInput = z.infer<typeof createMediaSchema>;
export type UpdateMediaInput = z.infer<typeof updateMediaSchema>;
export type ListMediaQuery = z.infer<typeof listMediaQuerySchema>;
export type MediaIdParams = z.infer<typeof mediaIdParamsSchema>;

import { z } from "zod";

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1, "Title cannot be empty").max(200).optional(),
  content: z.string().optional(),
  templateId: z.string().trim().max(64).optional(),
  docType: z.enum(["DOCUMENT", "PDF"]).optional(),
});

export const updateDocumentSchema = z
  .object({
    title: z.string().trim().min(1, "Title cannot be empty").max(200).optional(),
    content: z.string().optional(),
    expectedVersion: z.number().int().positive().optional(),
  })
  .refine(
    (data) => data.title !== undefined || data.content !== undefined,
    {
      message: "At least one of title or content must be provided",
    },
  );

export const shareRoleSchema = z.enum([
  "VIEWER",
  "COMMENTER",
  "SUGGESTER",
  "EDITOR",
  "ADMIN",
]);

export const linkAccessSchema = z.enum([
  "RESTRICTED",
  "LINK_VIEW",
  "LINK_COMMENT",
  "LINK_SUGGEST",
  "LINK_EDIT",
]);

export const shareDocumentSchema = z
  .object({
    email: z.string().trim().email("Enter a valid email address").optional(),
    userId: z.string().trim().min(1, "User is required").optional(),
    role: shareRoleSchema,
    allowExport: z.boolean().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
  })
  .refine((data) => Boolean(data.email || data.userId), {
    message: "Either an email address or userId is required",
  });

export const updateShareRoleSchema = z
  .object({
    role: shareRoleSchema.optional(),
    allowExport: z.boolean().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
  })
  .refine(
    (data) =>
      data.role !== undefined ||
      data.allowExport !== undefined ||
      data.expiresAt !== undefined,
    { message: "Provide role, allowExport, or expiresAt" },
  );

export const updateLinkAccessSchema = z
  .object({
    access: linkAccessSchema.optional(),
    rotateToken: z.boolean().optional(),
  })
  .refine(
    (data) => data.access !== undefined || data.rotateToken === true,
    {
      message: "Provide a link access setting or request token rotation",
    },
  );

export const paginationQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Display name cannot be empty")
    .max(80, "Display name must be 80 characters or fewer"),
});

export const createCommentSchema = z.object({
  kind: z.enum(["COMMENT", "SUGGESTION"]).default("COMMENT"),
  quote: z.string().trim().max(500).default(""),
  body: z.string().trim().min(1, "Comment cannot be empty").max(2000),
  suggestionId: z.string().trim().min(1).max(120).optional(),
  insertedText: z.string().max(1000).optional(),
  deletedText: z.string().max(1000).optional(),
});

export const createReplySchema = z.object({
  body: z.string().trim().min(1, "Reply cannot be empty").max(2000),
});

export const updateCommentSchema = z
  .object({
    status: z.enum(["OPEN", "RESOLVED"]).optional(),
    resolution: z.enum(["ACCEPTED", "REJECTED"]).optional(),
    body: z.string().trim().min(1).max(2000).optional(),
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.resolution !== undefined ||
      data.body !== undefined,
    { message: "Provide status, resolution, or updated body" },
  );

export const createVersionSchema = z.object({
  label: z.string().trim().max(100).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().max(2_000_000).optional(),
});

export const realtimePostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("seed"),
    clientId: z.number().int().nonnegative(),
    updateBase64: z.string().min(1).max(2_000_000),
    htmlSnapshot: z.string().max(2_000_000).optional(),
  }),
  z.object({
    action: z.literal("update"),
    clientId: z.number().int().nonnegative(),
    updateBase64: z.string().min(1).max(2_000_000),
    htmlSnapshot: z.string().max(2_000_000).optional(),
  }),
  z.object({
    action: z.literal("title"),
    clientId: z.number().int().nonnegative(),
    title: z.string().trim().min(1).max(200),
  }),
  z.object({
    action: z.literal("awareness"),
    clientId: z.number().int().nonnegative(),
    awarenessBase64: z.string().min(1).max(64_000),
  }),
  z.object({
    action: z.literal("leave"),
    clientId: z.number().int().nonnegative(),
  }),
]);

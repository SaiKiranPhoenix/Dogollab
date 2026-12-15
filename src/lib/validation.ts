import { z } from "zod";

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1, "Title cannot be empty").max(200).optional(),
  content: z.string().optional(),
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

export const shareDocumentSchema = z.object({
  userId: z.string().trim().min(1, "User is required"),
  role: z.enum(["VIEWER", "EDITOR"]),
});

export const paginationQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

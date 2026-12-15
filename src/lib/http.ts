import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { ImportValidationError } from "./import-validation";

export class AppError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}

export function zodErrorResponse(error: ZodError): NextResponse<{ error: string }> {
  return NextResponse.json(
    { error: error.issues[0]?.message ?? "Invalid request payload" },
    { status: 400 },
  );
}

export function errorResponse(
  error: unknown,
  fallbackMessage: string,
): NextResponse<{ error: string }> {
  if (error instanceof AppError || error instanceof ImportValidationError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  console.error(fallbackMessage, error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}

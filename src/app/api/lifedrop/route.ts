import { NextResponse } from "next/server";
import { z } from "zod";
import { analyzeLifeDrop } from "@/features/lifedrop/analyze";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const InputSchema = z.object({
  text: z.string().trim().max(10000).optional(),
  image: z.string().max(
    Math.ceil(MAX_IMAGE_SIZE / 3) * 4 + 100
  ).regex(
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/
  ).optional()
}).refine(
  (data) => Boolean(data.text || data.image),
  { message: "Please provide text or an image." }
);

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid JSON request."
      },
      { status: 400 }
    );
  }

  const input = InputSchema.safeParse(body);

  if (!input.success) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid LifeDrop input.",
        details: input.error.issues
      },
      { status: 400 }
    );
  }

  if (input.data.image) {
    const base64 = input.data.image.split(",")[1];

    if (Buffer.from(base64, "base64").length > MAX_IMAGE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          error: "Image exceeds the 5 MB limit."
        },
        { status: 413 }
      );
    }
  }

  try {
    const trip = await analyzeLifeDrop(input.data);

    return NextResponse.json({
      success: true,
      trip
    });
  } catch (error) {
    console.error("[LifeDrop] Analysis failed:", {
      name: error instanceof Error ? error.name : "UnknownError",
      message: error instanceof Error ? error.message : "Unknown error",
    });

    return NextResponse.json(
      {
        success: false,
        error: "LifeDrop could not analyze your input. Please try again."
      },
      { status: 502 }
    );
  }
}
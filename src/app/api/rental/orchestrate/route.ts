import { NextResponse } from "next/server";

import {
  OrchestrationInputSchema,
  orchestrateRental,
} from "@/features/intelligence/orchestrator";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid JSON request.",
      },
      { status: 400 }
    );
  }

  const input =
    OrchestrationInputSchema.safeParse(body);

  if (!input.success) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid rental orchestration input.",
        details: input.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const result = orchestrateRental(
      input.data
    );

    return NextResponse.json({
      success: true,
      context: result.context,
      action: result.action,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "Could not evaluate your rental.",
      },
      { status: 500 }
    );
  }
}
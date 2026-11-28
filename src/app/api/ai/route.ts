import { NextResponse, connection } from "next/server";
import { llm, LLM_MODEL } from "@/lib/llm";

export async function GET() {
  await connection();

  try {
    const response = await llm.chat.completions.create({
      model: LLM_MODEL,
      messages: [
        {
          role: "user",
          content: "Say hello to SIXT ME UP!",
        },
      ],
    });

    return NextResponse.json({
      success: true,
      model: LLM_MODEL,
      message: response.choices[0].message.content,
    });
  } catch (error) {
    console.error("LLM error:", error);

    return NextResponse.json(
      { success: false, error: "LLM connection failed" },
      { status: 500 }
    );
  }
}


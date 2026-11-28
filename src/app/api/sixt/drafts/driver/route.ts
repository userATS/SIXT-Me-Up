import { createMCPClient } from "@/lib/mcp";
import { z } from "zod";

const DriverRequest = z.object({
  bookingId: z.string().uuid(),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().email(),
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  birthdate: z.string().date(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = DriverRequest.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: "Check the draft ID and all five driver fields." },
      { status: 400 }
    );
  }

  const driver = parsed.data;

  try {
    const client = await createMCPClient();

    try {
      const result = await client.callTool({
        name: "ConfigureDriver",
        arguments: {
          booking_id: driver.bookingId,
          first_name: driver.firstName,
          last_name: driver.lastName,
          email: driver.email,
          phone_number: driver.phone,
          date_of_birth: driver.birthdate,
          currency: "EUR",
          language: "en",
        },
      });

      if (result.isError) {
        return Response.json(
          { error: "SIXT rejected the driver details." },
          { status: 502 }
        );
      }

      return Response.json({ success: true });
    } finally {
      await client.close();
    }
  } catch (error) {
    console.error("SIXT driver setup failed:", error);
    return Response.json(
      { error: "Could not save the SIXT test driver." },
      { status: 502 }
    );
  }
}
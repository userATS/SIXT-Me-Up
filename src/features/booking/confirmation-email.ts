import type {
  BookingReviewSession,
} from "@/types/booking-review";

function escapeHtml(value: unknown): string {
  return String(value ?? "Not specified")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(value: string | null) {
  if (!value) return "Not specified";

  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/
  );

  if (!match) return value;

  const [, year, month, day, time] = match;

  const date = new Date(
    `${year}-${month}-${day}T12:00:00Z`
  );

  return (
    new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(date) +
    ` · ${time}`
  );
}

function detailRow(
  label: string,
  value: unknown
) {
  return `
    <tr>
      <td style="
        padding:14px 0;
        color:#777777;
        font-size:13px;
        border-bottom:1px solid #eeeeee;
        vertical-align:top;
      ">
        ${escapeHtml(label)}
      </td>

      <td align="right" style="
        padding:14px 0 14px 16px;
        color:#101010;
        font-size:14px;
        font-weight:600;
        border-bottom:1px solid #eeeeee;
        vertical-align:top;
      ">
        ${escapeHtml(value)}
      </td>
    </tr>
  `;
}

export function createConfirmationEmail(
  session: BookingReviewSession
) {
  const { summary, configuration } = session;

  const offer = configuration.offer;

  const total = new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: summary.pricing.finalTotal.currency,
  }).format(summary.pricing.finalTotal.amount);

  const extras = summary.addOns.length
    ? summary.addOns
        .map(
          item =>
            `${item.name} × ${item.quantity ?? "?"}`
        )
        .join(", ")
    : "None selected";

  const reference =
    `DEMO-${summary.bookingId.slice(0, 8).toUpperCase()}`;

  const subject =
    "SIXT ME UP — Your demo rental confirmation";

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport"
    content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>

<body style="
  margin:0;
  padding:0;
  background:#eeeeee;
  font-family:Arial,Helvetica,sans-serif;
  color:#101010;
">

<table role="presentation" width="100%"
  cellspacing="0" cellpadding="0"
  style="background:#eeeeee;">
<tr>
<td align="center" style="padding:24px 12px;">

<table role="presentation" width="100%"
  cellspacing="0" cellpadding="0"
  style="
    max-width:600px;
    background:#ffffff;
    border-radius:16px;
    overflow:hidden;
  ">

<tr>
<td style="background:#101010;padding:32px;">

  <p style="
    margin:0;
    font-size:25px;
    font-weight:900;
    letter-spacing:-1px;
    color:#ff5000;
  ">
    SIXT ME UP
  </p>

  <p style="
    margin:28px 0 0;
    font-size:32px;
    line-height:1.15;
    font-weight:800;
    color:#ffffff;
  ">
    Drop your plans.<br>
    <span style="color:#ff5000;">
      Pick up your keys.
    </span>
  </p>

  <p style="
    margin:18px 0 0;
    color:#a3a3a3;
    font-size:13px;
  ">
    Your AI-powered rental experience.
  </p>

</td>
</tr>

<tr>
<td style="padding:32px;">

  <p style="
    margin:0;
    color:#ff5000;
    font-size:11px;
    font-weight:700;
    letter-spacing:2px;
  ">
    DEMO RENTAL CONFIRMATION
  </p>

  <h1 style="
    margin:12px 0;
    font-size:28px;
    letter-spacing:-1px;
  ">
    You're ready to ride.
  </h1>

  <p style="
    font-size:14px;
    line-height:1.7;
    color:#666666;
  ">
    Your personalized rental review is complete.
    From your plans to your ideal ride,
    everything is together in one place.
  </p>

  <p style="
    font-size:12px;
    color:#777777;
    margin:24px 0;
  ">
    Demo reference:
    <strong style="color:#101010;">
      ${escapeHtml(reference)}
    </strong>
  </p>

  <table role="presentation" width="100%"
    cellspacing="0" cellpadding="0"
    style="background:#f5f5f5;border-radius:12px;">

    <tr>
      <td style="padding:24px;">
        <p style="
          margin:0;
          color:#777777;
          font-size:11px;
          font-weight:700;
          letter-spacing:1px;
        ">
          YOUR VEHICLE
        </p>

        <h2 style="
          margin:12px 0 6px;
          font-size:25px;
          color:#101010;
        ">
          ${escapeHtml(offer.title)}
        </h2>

        <p style="
          margin:0;
          color:#666666;
          font-size:13px;
        ">
          ${escapeHtml(offer.subtitle ?? "Rental vehicle")}
        </p>
      </td>
    </tr>

  </table>

  <h2 style="
    margin:32px 0 8px;
    font-size:18px;
  ">
    Your rental details
  </h2>

  <table role="presentation" width="100%"
    cellspacing="0" cellpadding="0">

    ${detailRow("Pick-up", summary.pickupLocation)}

    ${detailRow(
      "Pick-up date",
      formatDate(summary.pickupDateTime)
    )}

    ${detailRow("Return", summary.returnLocation)}

    ${detailRow(
      "Return date",
      formatDate(summary.returnDateTime)
    )}

    ${detailRow(
      "Mileage",
      summary.mileage?.name
    )}

    ${detailRow(
      "Protection",
      summary.protection?.name
    )}

    ${detailRow(
      "Deductible",
      summary.protection?.deductibleText
    )}

    ${detailRow("Rental extras", extras)}

  </table>

  <table role="presentation" width="100%"
    cellspacing="0" cellpadding="0"
    style="
      margin-top:28px;
      background:#101010;
      border-radius:12px;
    ">

    <tr>
      <td style="padding:24px;">
        <p style="
          margin:0;
          color:#a3a3a3;
          font-size:12px;
        ">
          Last verified rental total
        </p>

        <p style="
          margin:10px 0 0;
          color:#ff5000;
          font-size:36px;
          font-weight:800;
        ">
          ${escapeHtml(total)}
        </p>

        <p style="
          margin:10px 0 0;
          color:#ffffff;
          font-size:12px;
        ">
          Amount charged: ${escapeHtml(
            new Intl.NumberFormat("en-IE", {
              style: "currency",
              currency:
                summary.pricing.finalTotal.currency,
            }).format(0)
          )}
        </p>
      </td>
    </tr>

  </table>

  ${
    summary.warnings.length
      ? `
      <div style="
        margin-top:24px;
        padding:16px;
        border:1px solid #dddddd;
        border-radius:8px;
      ">
        <strong style="font-size:13px;">
          Important rental details
        </strong>

        ${summary.warnings.map(
          warning => `
            <p style="
              color:#666666;
              font-size:12px;
              line-height:1.6;
            ">
              ${escapeHtml(warning)}
            </p>
          `
        ).join("")}
      </div>
      `
      : ""
  }

  <p style="
    margin:30px 0 0;
    font-size:14px;
    line-height:1.6;
  ">
    Thank you for experiencing
    <strong>SIXT ME UP.</strong>
  </p>

  <p style="
    margin:8px 0 0;
    color:#777777;
    font-size:13px;
  ">
    Life happens. We'll take care of the ride.
  </p>

</td>
</tr>

<tr>
<td style="
  background:#101010;
  padding:24px 32px;
">

  <p style="
    margin:0;
    color:#ff5000;
    font-size:16px;
    font-weight:800;
  ">
    SIXT ME UP
  </p>

  <p style="
    margin:10px 0 0;
    color:#a3a3a3;
    font-size:11px;
    line-height:1.7;
  ">
    HackaTUM 2026 · Munich<br>
    AI-native car rental prototype.
  </p>

  <p style="
    margin:14px 0 0;
    color:#a3a3a3;
    font-size:11px;
    line-height:1.7;
  ">
    This email confirms a demo rental review only.
    No payment has been charged, no actual reservation
    has been made, and no vehicle is guaranteed.
    This is not an official SIXT booking confirmation.
  </p>

</td>
</tr>

</table>

</td>
</tr>
</table>

</body>
</html>
  `;

  const text = [
    "SIXT ME UP",
    "Your demo rental confirmation",
    "",
    `Demo reference: ${reference}`,
    `Vehicle: ${offer.title}`,
    `Pick-up: ${summary.pickupLocation}`,
    `Pick-up date: ${formatDate(summary.pickupDateTime)}`,
    `Return: ${summary.returnLocation}`,
    `Return date: ${formatDate(summary.returnDateTime)}`,
    `Mileage: ${summary.mileage?.name ?? "Not specified"}`,
    `Protection: ${summary.protection?.name ?? "Not specified"}`,
    `Deductible: ${summary.protection?.deductibleText ?? "Not specified"}`,
    `Extras: ${extras}`,
    `Last verified rental total: ${total}`,
    "",
    ...summary.warnings,
    "",
    "No payment has been charged.",
    "No actual reservation has been made.",
    "This is not an official SIXT booking confirmation.",
    "",
    "HackaTUM 2026 — SIXT ME UP",
  ].join("\n");

  return {
    subject,
    html,
    text,
  };
}
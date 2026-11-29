# SIXT ME UP

SIXT ME UP is a hackaTUM prototype that turns everyday plans into personalized car rental recommendations. Start with a screenshot, a pasted conversation, or a short description. The app extracts the trip details, asks about information it still needs, and looks for SIXT offers that fit the rental.

## What the app does

- **LifeDrop** (`/lifedrop`) accepts text and PNG, JPEG, or WebP screenshots up to 5 MB. It extracts trip details and lets users refine the rental in conversation. The app looks up pickup and return branches and compares SIXT offers against trip details, preferences, and budget.
- **Reality Check and Booking Review** show the chosen offer, estimated costs, and available mileage plans, protection packages, and add-ons. The review opens at `/booking` after a rental is prepared in LifeDrop. Users can review the package and adjust it with the booking assistant. The **Continue to payment** button completes a demo flow. It neither processes a payment nor confirms a SIXT reservation.
- **Calendar suggestions** analyze upcoming events from a server-configured iCalendar feed and surface events that could benefit from a rental. Users can start a LifeDrop plan directly from a suggestion.
- **Customer preferences** can be remembered in the browser and reused on future rentals. Users can turn memory off or clear stored preferences.
- **Vibe** (`/vibe`) uses the titles and artists from a public ListenBrainz playlist to suggest a vehicle style. It can also rank matching vehicles from a SIXT fleet preview at Munich Airport. These are preview matches for the feature’s sample dates.

## Run locally

Use **Node.js 22 or later** and npm. In the repository root, install the dependencies from the lockfile:

```bash
npm ci
```

Create a `.env.local` file in the repository root, next to `package.json`. For AI planning and SIXT rental offers, enter the gateway and MCP values provided to your team:

```dotenv
LLM_GW_API_KEY=your_gateway_key
LLM_BASE_URL=https://your-llm-gateway.example/v1
SIXT_MCP_URL=https://your-sixt-mcp-endpoint.example/mcp
```

The URLs above are placeholders. Use the actual team endpoints. `.env.local` is ignored by Git. Keep credentials and calendar feed links out of the repository.

| Optional setting | What it enables |
| --- | --- |
| `LLM_MODEL` | Overrides the default model, `claude-haiku-5.5`. Use a model with image input for screenshot analysis. |
| `LIFEDROP_CALENDAR_ICS_URL` | Loads events from an HTTPS iCalendar feed for calendar suggestions. `webcal:` is converted to HTTPS. |
| `RESEND_API_KEY` and `RESEND_DEMO_RECIPIENT` | Sends a demo confirmation email through Resend to the configured recipient. Set both to enable email delivery. |

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), select **LifeDrop**, and paste a trip idea or attach a screenshot. The **Vibe** tab takes a public ListenBrainz playlist URL.

## Project structure

- `src/app/` contains the Next.js pages and API routes.
- `src/features/lifedrop/`, `src/features/intelligence/`, and `src/features/proactive/` cover trip analysis, the rental conversation, and calendar suggestions.
- `src/features/sixt/`, `src/features/reality-check/`, and `src/features/booking/` handle SIXT data, rental configuration, and demo review.
- `src/features/customer/` handles browser-stored preferences. The Vibe feature lives in `src/app/vibe/` and `src/app/api/vibe/`.

## Development checks

```bash
npm run lint
npm run build
```

To run the included offline regression checks without contacting the LLM gateway or SIXT:

```bash
npx tsx --test tests/phase6-regression.cjs
```

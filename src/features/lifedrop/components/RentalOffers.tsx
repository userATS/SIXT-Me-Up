"use client";

import { useState, type FormEvent } from "react";

type Offer = {
  offer_id: string;
  offer_matrix_id: string;
  title: string;
  price_total?: {
    display_amount?: {
      currency_code: string;
      value: number;
    };
  };
};
type BookingSummary = {
  vehicle: { title: string };
  pickup_at: string;
  return_at: string;
  pickup_location: string;
  return_location: string;
  total_price: string;
  missing_driver_fields: string[];
  terms: {
  consent_id: string;
  text: string;
  required: boolean;
  confirmation: string;
}[];
  next_step: string;
};
type Station = {
  location_id: string;
  title: string;
  is_sixt_branch: boolean;
};
export default function RentalOffers({
  initialLocation,
}: {
  initialLocation: string;
}) {
  const [stationQuery, setStationQuery] = useState(initialLocation);
  const [stations, setStations] = useState<Station[]>([]);
  const [selectedStation, setSelectedStation] = useState("");
  const [searchingStations, setSearchingStations] = useState(false);
  const [pickup, setPickup] = useState("");
  const [dropoff, setDropoff] = useState("");
  const [budget, setBudget] = useState("50");
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [creatingDraft, setCreatingDraft] = useState(false);
const [bookingId, setBookingId] = useState("");
const [summary, setSummary] = useState<BookingSummary | null>(null);
const [loadingSummary, setLoadingSummary] = useState(false);
const [savingDriver, setSavingDriver] = useState(false);
const [confirming, setConfirming] = useState(false);
const [confirmationSent, setConfirmationSent] = useState(false);
const [reservationId, setReservationId] = useState("");

  async function searchStations() {
  setError("");
  setStations([]);
  setSelectedStation("");
  setOffers(null);

  const query = stationQuery.trim();
  if (!query) {
    setError("Enter a city or station name.");
    return;
  }

  setSearchingStations(true);

  try {
    const params = new URLSearchParams({ query });
    const response = await fetch(`/api/sixt/stations?${params}`);
    const data = await response.json();

    if (!response.ok || !Array.isArray(data.suggestions)) {
      throw new Error(data.error || "Could not search SIXT stations.");
    }

    const branches = (data.suggestions as { location: Station }[])
      .map((suggestion) => suggestion.location)
      .filter((station) => station?.is_sixt_branch && station.location_id);

    setStations(branches);
    if (branches.length === 0) {
      setError("No SIXT branch found. Try an airport or train station.");
    }
  } catch (error) {
    setError(error instanceof Error ? error.message : "Station search failed.");
  } finally {
    setSearchingStations(false);
  }
}
  async function loadOffers() {
    setError("");
    setOffers(null);
    if (!selectedStation) {
    setError("Search for and select a SIXT station first.");
  return;
}

    if (!pickup || !dropoff || dropoff <= pickup) {
      setError("Choose a pickup date and a later return date.");
      return;
    }

    setLoading(true);

    try {
      const params = new URLSearchParams({
        station: selectedStation,
        pickup,
        dropoff,
      });

      const response = await fetch(`/api/sixt/offers?${params}`);
      const data = await response.json();

      if (!response.ok || !Array.isArray(data.offers)) {
        throw new Error(data.error || "Could not load SIXT offers.");
      }

      setOffers(data.offers);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Offer search failed.");
    } finally {
      setLoading(false);
    }
  }

  async function createDraft(offerId: string, offerMatrixId: string) {
  if (creatingDraft || bookingId) return;

  setError("");
  setCreatingDraft(true);

  try {
    const response = await fetch("/api/sixt/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ offerId, offerMatrixId }),
    });

    const data = await response.json();

    if (!response.ok || typeof data.bookingId !== "string") {
      throw new Error(data.error || "Could not create a test draft.");
    }

    setBookingId(data.bookingId);
  } catch (error) {
    setError(error instanceof Error ? error.message : "Draft creation failed.");
  } finally {
    setCreatingDraft(false);
  }
}
async function loadBookingSummary() {
  setError("");
  setSummary(null);
  setLoadingSummary(true);

  try {
    const params = new URLSearchParams({ bookingId });
    const response = await fetch(`/api/sixt/drafts/summary?${params}`, {
      cache: "no-store",
    });
    const data = await response.json();

    if (!response.ok || typeof data.total_price !== "string") {
      throw new Error(data.error || "Could not load the SIXT summary.");
    }

    setSummary(data);
  } catch (error) {
    setError(error instanceof Error ? error.message : "Summary failed.");
  } finally {
    setLoadingSummary(false);
  }
}  
async function saveDriver(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (!bookingId || savingDriver || loadingSummary) return;

  const fields = new FormData(event.currentTarget);
  setError("");
  setSavingDriver(true);

  try {
    const response = await fetch("/api/sixt/drafts/driver", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId,
        firstName: fields.get("firstName"),
        lastName: fields.get("lastName"),
        email: fields.get("email"),
        phone: fields.get("phone"),
        birthdate: fields.get("birthdate"),
      }),
    });

    const data = await response.json();

    if (!response.ok || data.success !== true) {
      throw new Error(data.error || "Could not save the test driver.");
    }

    await loadBookingSummary();
  } catch (error) {
    setError(error instanceof Error ? error.message : "Driver setup failed.");
  } finally {
    setSavingDriver(false);
  }
}
async function confirmTestBooking(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (!summary || !bookingId || confirmationSent || loadingSummary || savingDriver) return;

  const fields = new FormData(event.currentTarget);
  if (fields.get("approveBooking") !== "on") return;

  setError("");
  setConfirming(true);
  setConfirmationSent(true);

  try {
    const response = await fetch("/api/sixt/drafts/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId,
        totalPrice: summary.total_price,
        confirmed: true,
        consentIds: fields.getAll("consentId"),
      }),
    });

    const data = await response.json();

    if (response.status === 409) {
      setSummary(null);
      setConfirmationSent(false);
      throw new Error(data.error);
    }

    if (!response.ok || typeof data.reservationId !== "string") {
      throw new Error(data.error || "Check the booking status before retrying.");
    }

    setReservationId(data.reservationId);
  } catch (error) {
    setError(error instanceof Error ? error.message : "Confirmation could not be verified.");
  } finally {
    setConfirming(false);
  }
}
const euroOffers = (offers ?? []).flatMap((offer) => {
    const price = offer.price_total?.display_amount;

    if (price?.currency_code !== "EUR" || !Number.isFinite(price.value)) {
      return [];
    }

    return [{
  id: offer.offer_id,
  matrixId: offer.offer_matrix_id,
  title: offer.title,
  total: price.value,
}];
  });

  const matching = euroOffers
    .filter((offer) => budget !== "" && offer.total <= Number(budget))
    .sort((first, second) => first.total - second.total);

  const field = "mt-1 block w-full rounded-lg border border-current/30 p-2";

  return (
    <section className="mt-6 space-y-4 rounded-2xl border border-current/20 p-4">
      <h2 className="text-xl font-semibold">Match your budget</h2>
      <p className="text-sm text-muted">
  SIXT stage · Same station for pickup and return · 10:00 local time
</p>

<label className="block">
  City or station
  <input
    className={field}
    value={stationQuery}
    disabled={searchingStations || loading}
    onChange={(event) => {
      setStationQuery(event.target.value);
      setStations([]);
      setSelectedStation("");
      setOffers(null);
      setError("");
    }}
  />
</label>

<button
  type="button"
  disabled={searchingStations || loading}
  className="rounded-lg bg-sixt px-4 py-2 font-semibold text-black disabled:opacity-50"
  onClick={() => void searchStations()}
>
  {searchingStations ? "Searching…" : "Search stations"}
</button>

{stations.length > 0 && (
  <label className="block">
    SIXT station
    <select
      className={field}
      value={selectedStation}
      disabled={loading}
      onChange={(event) => {
        setSelectedStation(event.target.value);
        setOffers(null);
        setError("");
      }}
    >
      <option value="">Choose a station</option>
      {stations.map((station) => (
        <option key={station.location_id} value={station.location_id}>
          {station.title}
        </option>
      ))}
    </select>
  </label>
)}

      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          void loadOffers();
        }}
      >
        <label>
          Pickup date
          <input className={field} type="date" required value={pickup}
            onChange={(event) => {
              setPickup(event.target.value);
              setOffers(null);
            }} disabled={loading} />
        </label>

        <label>
          Return date
          <input className={field} type="date" required value={dropoff}
            onChange={(event) => {
              setDropoff(event.target.value);
              setOffers(null);
            }} disabled={loading} />
        </label>

        <label>
          Budget in EUR
          <input className={field} type="number" min="1" step="0.01" required
            value={budget} onChange={(event) => setBudget(event.target.value)} />
        </label>

        <button
          type="submit"
          disabled={loading || searchingStations}
          className="self-end rounded-lg bg-sixt px-4 py-2 font-semibold text-black disabled:opacity-50"
        >
          {loading ? "Loading offers…" : "Find SIXT offers"}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}
      {creatingDraft && <p role="status">Creating SIXT test draft…</p>}
{bookingId && (
  <div>
    <p role="status">Test draft created · ID: {bookingId}</p>

    <button
  type="button"
  disabled={loadingSummary}
  className="rounded-lg bg-sixt px-3 py-2 font-semibold text-black disabled:opacity-50"
  onClick={() => void loadBookingSummary()}
>
  {loadingSummary ? "Loading summary…" : "View test draft summary"}
</button>

{summary && (
  <div className="mt-3 space-y-2 rounded-lg border border-current/20 p-3">
    <h3 className="font-semibold">{summary.vehicle.title}</h3>
    <p>Pickup · {summary.pickup_location} · {summary.pickup_at}</p>
    <p>Return · {summary.return_location} · {summary.return_at}</p>
    <p><strong>Total · {summary.total_price}</strong></p>

    {summary.missing_driver_fields.length > 0 && (
  <form
    className="grid gap-3 rounded-lg border border-current/20 p-3 sm:grid-cols-2"
    onSubmit={saveDriver}
  >
    <h4 className="font-semibold sm:col-span-2">Test driver details</h4>

    <label>
      First name
      <input className={field} name="firstName" required />
    </label>

    <label>
      Last name
      <input className={field} name="lastName" required />
    </label>

    <label>
      Email
      <input className={field} name="email" type="email" required />
    </label>

    <label>
      Phone with country code
      <input className={field} name="phone" type="tel" placeholder="+49…" required />
    </label>

    <label>
      Date of birth
      <input className={field} name="birthdate" type="date" required />
    </label>

    <button
      type="submit"
      disabled={savingDriver || loadingSummary}
      className="self-end rounded-lg bg-sixt px-3 py-2 font-semibold text-black disabled:opacity-50"
    >
      {savingDriver ? "Saving…" : "Save test driver"}
    </button>
  </form>
)}

    <details>
      <summary>SIXT rental terms and preferences</summary>
      <ul className="mt-2 space-y-2 text-sm">
        {summary.terms.map((term) => (
          <li key={term.consent_id}>{term.text}</li>
        ))}
      </ul>
    </details>
    {summary.next_step === "ConfirmBooking" &&
  summary.missing_driver_fields.length === 0 &&
  !reservationId && (
    <form className="mt-3 space-y-3" onSubmit={confirmTestBooking}>
      {summary.terms
        .filter((term) => term.required && term.confirmation !== "none")
        .map((term) => (
          <label key={term.consent_id} className="block">
            <input type="checkbox" name="consentId" value={term.consent_id} required />
            {" "}{term.text}
          </label>
        ))}

      <label className="block">
        <input type="checkbox" name="approveBooking" required />
        {" "}I approve this SIXT test reservation at {summary.total_price}.
      </label>

      <button
        type="submit"
        disabled={confirming || confirmationSent}
        className="rounded-lg bg-sixt px-3 py-2 font-semibold text-black disabled:opacity-50"
      >
        {confirming ? "Confirming…" : "Confirm test reservation"}
      </button>
    </form>
  )}

{reservationId && (
  <p role="status">SIXT test reservation confirmed · ID: {reservationId}</p>
)}
  </div>
)}
  </div>
)}

      {offers && (
        <div aria-live="polite">
          {matching.length ? (
            <ul className="space-y-2">
              {matching.map((offer) => (
                <li key={offer.id} className="flex flex-wrap items-center gap-2">
  <span>
    {offer.title} · <strong>{offer.total.toFixed(2)} EUR total</strong>
  </span>

  <button
    type="button"
    disabled={creatingDraft || Boolean(bookingId) || !offer.matrixId}
    className="rounded-lg bg-sixt px-3 py-1 font-semibold text-black disabled:opacity-50"
    onClick={() => void createDraft(offer.id, offer.matrixId)}
  >
    Create test draft
  </button>
</li>
              ))}
            </ul>
          ) : (
            <p>No EUR offers within this budget.</p>
          )}
        </div>
      )}
    </section>
  );
}
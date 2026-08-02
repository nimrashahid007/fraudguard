const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

export async function submitClaim(payload) {
  const res = await fetch(`${BASE_URL}/claims`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Submit failed: ${res.status}`);
  return res.json();
}

export async function listClaims(band) {
  const url = new URL(`${BASE_URL}/claims`);
  if (band) url.searchParams.set("band", band);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
  return res.json();
}

export async function getStats() {
  const res = await fetch(`${BASE_URL}/stats`);
  if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
  return res.json();
}

export const PLANS = [
  { value: '1', label: '1 day', price: '₹29' },
  { value: '3', label: '3 days', price: '₹59' },
  { value: '7', label: '7 days', price: '₹99' },
  { value: '30', label: '30 days', price: '₹299' },
  { value: '0', label: 'Lifetime', price: '₹799' },
] as const;

export const planLabel = (p: string | number) =>
  PLANS.find(x => x.value === String(p))?.label ?? String(p);

export async function postJson<T>(
  url: string,
  body?: unknown,
  headers?: Record<string, string>,
): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

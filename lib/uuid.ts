// ids in this app (auth users, bookings) are uuids. checking the shape first
// keeps junk from the URL out of queries
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseUuid(value: unknown): string | null {
  return typeof value === "string" && UUID.test(value) ? value : null;
}

import { parseUuid } from "@/lib/uuid";

// a link to a reservations page with one reservation's details panel open:
// ?reservation=<booking id>. used by the usage statistics session cards

export function reservationHref(
  page: "/chef/reservations" | "/admin/reservations",
  id: string,
): string {
  return `${page}?reservation=${encodeURIComponent(id)}`;
}

export function parseReservationId(value: unknown): string | null {
  return parseUuid(value);
}

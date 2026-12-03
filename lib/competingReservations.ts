import type { CalendarReservation } from "@/types/reservations";

export function groupCompetingReservations<T extends CalendarReservation>(
  reservations: readonly T[],
): Map<string, T[]> {
  const active = reservations
    .filter(
      booking =>
        booking.approval_status === "pending" ||
        booking.approval_status === "approved",
    )
    .map(booking => ({
      booking,
      start: Date.parse(booking.start_time),
      end: Date.parse(booking.end_time),
    }))
    .filter(({ start, end }) => start < end)
    .sort((a, b) => a.start - b.start);

  const byId = new Map<string, T[]>();
  const add = (id: string, other: T) => {
    const existing = byId.get(id);
    if (existing) existing.push(other);
    else byId.set(id, [other]);
  };

  for (const [index, { booking, end }] of active.entries()) {
    for (
      let next = index + 1;
      next < active.length && active[next].start < end;
      next++
    ) {
      const other = active[next].booking;
      if (!other.amenities.some(amenity => booking.amenities.includes(amenity)))
        continue;
      add(booking.id, other);
      add(other.id, booking);
    }
  }
  return byId;
}

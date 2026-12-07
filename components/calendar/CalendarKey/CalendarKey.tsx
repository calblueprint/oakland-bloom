import { Key, KeyItem, Swatch, SwatchKind } from "./styles";

const BOOKINGS: [SwatchKind, string][] = [
  ["approved", "Approved"],
  ["pending", "Pending"],
];

// the cell shading CalendarView draws while amenities are chosen
const AVAILABILITY: [SwatchKind, string][] = [
  ["available", "All selected available"],
  ["partial", "More than half available"],
  ["limited", "Half or fewer available"],
  ["unavailable", "Unavailable"],
];

// what the calendar's colors mean, under the chef and admin calendars. the
// booking styles always show; availability only while slots are shaded
export function CalendarKey({ availability }: { availability: boolean }) {
  const items = availability ? [...BOOKINGS, ...AVAILABILITY] : BOOKINGS;
  return (
    <Key aria-label="Calendar key">
      {items.map(([kind, label]) => (
        <KeyItem key={kind}>
          <Swatch $kind={kind} aria-hidden="true" />
          {label}
        </KeyItem>
      ))}
    </Key>
  );
}

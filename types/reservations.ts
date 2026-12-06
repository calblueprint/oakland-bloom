import type { Tables } from "./database.types";

export type Reservation = Pick<
  Tables<"booking_event">,
  | "id"
  | "amenity"
  | "start_time"
  | "end_time"
  | "num_people"
  | "approval_status"
>;

export type CalendarReservation = Reservation & {
  title: string;
  amenities: string[];
  additional_contacts: string[];
};

export type CalendarChef = { id: string; name: string; email: string };

export type AdminCalendarReservation = CalendarReservation & {
  chef: CalendarChef & { phone: string };
};

export type AdminReservation = CalendarReservation & {
  owner: {
    email: string;
    phone: string;
  };
};

// Intentionally excludes booking IDs, owner IDs, people counts, and personal data.
export type OccupiedPeriod = {
  amenity: string;
  start_time: string;
  end_time: string;
};

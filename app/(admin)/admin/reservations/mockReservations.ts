import type { CalendarReservation } from "@/types/reservations";

export type AdminReservation = CalendarReservation & {
  owner: {
    email: string;
    phone: string;
  };
};

export const mockReservations: AdminReservation[] = [
  {
    id: "1",
    title: "Kitchen Preparation",
    amenity: "bar_prep_table",
    amenities: ["bar_prep_table", "salad_bar_table", "oven"],
    start_time: "2026-12-04T09:00:00-08:00",
    end_time: "2026-12-04T12:00:00-08:00",
    num_people: 4,
    approval_status: "pending",
    additional_contacts: [],
    owner: {
      email: "liana@example.com",
      phone: "4085550001",
    },
  },
  {
    id: "2",
    title: "Food Preparation",
    amenity: "salad_bar_table",
    amenities: ["salad_bar_table", "oven"],
    start_time: "2026-12-05T10:00:00-08:00",
    end_time: "2026-12-05T14:00:00-08:00",
    num_people: 2,
    approval_status: "pending",
    additional_contacts: [],
    owner: {
      email: "kyle@example.com",
      phone: "4085550001",
    },
  },
  {
    id: "3",
    title: "Catering Preparation",
    amenity: "bar_prep_table",
    amenities: ["bar_prep_table"],
    start_time: "2026-12-07T08:00:00-08:00",
    end_time: "2026-12-07T15:00:00-08:00",
    num_people: 6,
    approval_status: "pending",
    additional_contacts: [],
    owner: {
      email: "william@example.com",
      phone: "4085550001",
    },
  },
  {
    id: "4",
    title: "Weekly Meal Preparation",
    amenity: "oven",
    amenities: ["oven"],
    start_time: "2026-12-08T09:00:00-08:00",
    end_time: "2026-12-08T12:00:00-08:00",
    num_people: 3,
    approval_status: "approved",
    additional_contacts: [],
    owner: {
      email: "sania@example.com",
      phone: "4085550001",
    },
  },
  {
    id: "5",
    title: "Private Event Preparation",
    amenity: "bar_prep_table",
    amenities: ["bar_prep_table", "oven"],
    start_time: "2026-12-09T13:00:00-08:00",
    end_time: "2026-12-09T17:00:00-08:00",
    num_people: 5,
    approval_status: "denied",
    additional_contacts: [],
    owner: {
      email: "dhruva@example.com",
      phone: "4085550001",
    },
  },
];

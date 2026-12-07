import type { ActiveUser } from "@/types/users";

export const mockUsers: ActiveUser[] = [
  {
    userId: "1",
    name: "Dhruva Bhat",
    email: "dhruva@example.com",
    isAdmin: true,
    restaurantName: null,
  },
  {
    userId: "2",
    name: "Diana Wu",
    email: "diana@example.com",
    isAdmin: true,
    restaurantName: null,
  },
  {
    userId: "3",
    name: "Kyle Chen",
    email: "kyle@example.com",
    isAdmin: false,
    restaurantName: "Naan & Curry House",
  },
  {
    userId: "4",
    name: "Liana Lee",
    email: "liana@example.com",
    isAdmin: false,
    restaurantName: "Bloom Kitchen",
  },
  {
    userId: "5",
    name: "Sania Patel",
    email: "sania@example.com",
    isAdmin: false,
    restaurantName: "Spice Garden",
  },
];

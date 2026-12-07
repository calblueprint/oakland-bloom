import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

// one person on the admin All Users page
export type ActiveUser = {
  userId: string;
  name: string;
  email: string;
  role: "admin" | "chef";
  // the chef's restaurant, "" for admins or a chef without one
  restaurantName: string;
};

// everyone who can use the app: every admin, then every approved chef, each
// sorted by name. pending chefs live on /admin/accounts instead.
// RLS only lets users read their own rows, so this uses the service role. call
// it only after checking the caller is an admin
export async function listActiveUsers(): Promise<ActiveUser[]> {
  const supabase = getSupabaseAdminClient();
  const usersResult = await supabase
    .from("users")
    .select("userid, name, email, is_admin")
    .or("is_admin.eq.true,is_approved.eq.true");
  if (usersResult.error) {
    throw new Error("Unable to load users.", { cause: usersResult.error });
  }
  if (usersResult.data.length === 0) return [];

  const chefIds = usersResult.data
    .filter(user => !user.is_admin)
    .map(user => user.userid);
  const restaurants = new Map<string, string>();
  if (chefIds.length > 0) {
    const restaurantsResult = await supabase
      .from("restaurants")
      .select("userid, name")
      .in("userid", chefIds);
    if (restaurantsResult.error) {
      throw new Error("Unable to load restaurants.", {
        cause: restaurantsResult.error,
      });
    }
    for (const restaurant of restaurantsResult.data) {
      restaurants.set(restaurant.userid, restaurant.name?.trim() ?? "");
    }
  }

  return usersResult.data
    .map((user): ActiveUser => ({
      userId: user.userid,
      name: user.name.trim(),
      email: user.email,
      role: user.is_admin ? "admin" : "chef",
      restaurantName: restaurants.get(user.userid) ?? "",
    }))
    .sort(
      (a, b) =>
        Number(a.role === "chef") - Number(b.role === "chef") ||
        (a.name || a.email).localeCompare(b.name || b.email) ||
        a.userId.localeCompare(b.userId),
    );
}

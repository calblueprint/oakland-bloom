import "server-only";
import type { ActiveUser } from "@/types/users";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAccount } from "./account";

export async function listActiveUsers(): Promise<ActiveUser[]> {
  const admin = await getAccount();

  if (!admin?.isAdmin) {
    throw new Error("Unauthorized to view users.");
  }

  const supabase = getSupabaseAdminClient();

  const usersResult = await supabase
    .from("users")
    .select("userid, name, email, is_admin")
    .or("is_admin.eq.true,and(is_admin.eq.false,is_approved.eq.true)")
    .order("is_admin", { ascending: false })
    .order("name", { ascending: true });

  if (usersResult.error) {
    throw new Error("Unable to load active users.", {
      cause: usersResult.error,
    });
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
      throw new Error("Unable to load restaurant information.", {
        cause: restaurantsResult.error,
      });
    }

    for (const restaurant of restaurantsResult.data) {
      restaurants.set(restaurant.userid, restaurant.name?.trim() ?? "");
    }
  }
  return usersResult.data.map(user => ({
    userId: user.userid,
    name: user.name.trim(),
    email: user.email,
    isAdmin: user.is_admin,
    restaurantName: user.is_admin ? null : restaurants.get(user.userid) || null,
  }));
}

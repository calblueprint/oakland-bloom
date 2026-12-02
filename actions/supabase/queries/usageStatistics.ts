import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/getUser";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// reads for /admin/statistics and /chef/statistics. the RPCs check the
// signed-in user through auth.uid(), so they need the session client, not the
// secret key: admins can read everything, a chef only calls that pass their
// own id as chefId. p_from and p_to are first-of-month dates ("2026-11-01"), p_to exclusive.
// numeric columns can arrive as strings, so every number goes through Number()

export type MonthlyUsage = {
  month: string;
  chefsUsed: number;
  totalHours: number;
  freeHours: number;
  paidHours: number;
};

export type ChefMonthlyUsage = {
  month: string;
  chefId: string;
  chefName: string;
  sessions: number;
  totalHours: number;
  freeHours: number;
  paidHours: number;
};

export type AmenityUsage = { amenity: string; hours: number };

export type ChefSession = {
  id: string;
  title: string;
  amenities: string[];
  start_time: string;
  end_time: string;
  num_people: number;
  approval_status: string;
};

/** One row per month in the range, empty months as zeros. */
export async function getMonthlyUsage(
  from: string,
  to: string,
): Promise<MonthlyUsage[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_monthly_usage", {
    p_from: from,
    p_to: to,
  });
  if (error) throw new Error("Unable to load usage.", { cause: error });
  return (data ?? []).map(row => ({
    month: row.month,
    chefsUsed: Number(row.chefs_used),
    totalHours: Number(row.total_hours),
    freeHours: Number(row.free_hours),
    paidHours: Number(row.rental_hours),
  }));
}

/**
 * One row per chef per month, only for chefs who used the kitchen. For every
 * chef or just one.
 */
export async function getMonthlyUsageByChef(
  from: string,
  to: string,
  chefId?: string,
): Promise<ChefMonthlyUsage[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_monthly_usage_by_chef", {
    p_from: from,
    p_to: to,
    ...(chefId ? { p_chef: chefId } : {}),
  });
  if (error) throw new Error("Unable to load chef usage.", { cause: error });
  return (data ?? []).map(row => ({
    month: row.month,
    chefId: row.chef_id,
    chefName: row.chef_name,
    sessions: Number(row.sessions),
    totalHours: Number(row.total_hours),
    freeHours: Number(row.free_hours),
    paidHours: Number(row.rental_hours),
  }));
}

/** Hours each amenity was in use, for every chef or just one. */
export async function getUsageByAmenity(
  from: string,
  to: string,
  chefId?: string,
): Promise<AmenityUsage[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_usage_by_amenity", {
    p_from: from,
    p_to: to,
    ...(chefId ? { p_chef: chefId } : {}),
  });
  if (error) throw new Error("Unable to load amenity usage.", { cause: error });
  return (data ?? []).map(row => ({
    amenity: row.amenity,
    hours: Number(row.hours),
  }));
}

/** One chef's used bookings in the range, newest first. */
export async function getChefSessions(
  chefId: string,
  from: string,
  to: string,
): Promise<ChefSession[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_chef_sessions", {
    p_chef: chefId,
    p_from: from,
    p_to: to,
  });
  if (error) throw new Error("Unable to load sessions.", { cause: error });
  return (data ?? []).map(row => ({
    ...row,
    num_people: Number(row.num_people),
  }));
}

// the chef page's title and free-hours allowance. null when no user has this
// id. RLS only lets users read their own row, so this uses the service role.
// call it only after checking the caller is an admin
export async function getChefAllowance(
  chefId: string,
): Promise<{ name: string; monthlyFreeHours: number } | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from("users")
    .select("name, monthly_free_hours")
    .eq("userid", chefId)
    .maybeSingle();
  if (error) throw new Error("Unable to load chef.", { cause: error });
  if (!data) return null;
  return {
    name: data.name.trim(),
    monthlyFreeHours: Number(data.monthly_free_hours),
  };
}

// the signed-in user's own free-hours allowance, 0 when they have no row. uses
// their session, so the "read own user" RLS policy applies
export async function getOwnAllowance(): Promise<number> {
  const user = await getCurrentUser();
  if (!user) return 0;

  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("users")
    .select("monthly_free_hours")
    .eq("userid", user.id)
    .maybeSingle();
  if (error) throw new Error("Unable to load allowance.", { cause: error });
  return data ? Number(data.monthly_free_hours) : 0;
}

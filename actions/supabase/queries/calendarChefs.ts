import "server-only";
import type { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type { CalendarChef } from "@/types/reservations";

export async function getCalendarChefs(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
): Promise<CalendarChef[]> {
  const chefs: CalendarChef[] = [];
  const pageSize = 500;
  let lastId: string | undefined;
  while (true) {
    const query = supabase
      .from("users")
      .select("userid, name, email")
      .eq("is_admin", false)
      .eq("is_approved", true)
      .order("userid")
      .limit(pageSize);
    if (lastId) query.gt("userid", lastId);
    const { data, error } = await query;
    if (error)
      throw new Error("Unable to load chefs for booking.", { cause: error });
    chefs.push(
      ...data.map(row => ({
        id: row.userid,
        name: row.name,
        email: row.email ?? "",
      })),
    );
    if (data.length < pageSize)
      return chefs.sort((a, b) => a.name.localeCompare(b.name));
    lastId = data.at(-1)?.userid;
  }
}

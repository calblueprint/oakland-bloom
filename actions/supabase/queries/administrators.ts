import "server-only";
import Logger from "@/actions/logging";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

// one person on the admin Administrators page
export type Administrator = {
  userId: string;
  name: string;
  email: string;
  // pending: invited, but hasn't opened the emailed link yet
  status: "active" | "pending";
};

// an invite is confirmed by opening its link, and that lives on the Auth user.
// a failed lookup counts as active so it never hides an admin
async function getStatus(userId: string): Promise<Administrator["status"]> {
  const { data, error } =
    await getSupabaseAdminClient().auth.admin.getUserById(userId);
  if (error) {
    await Logger.error(
      `Error checking administrator status: ${error.message} (${error.code})`,
    );
    return "active";
  }
  return data.user.email_confirmed_at ? "active" : "pending";
}

// every admin: active ones by name, then pending invites by email.
// RLS only lets users read their own rows, so this uses the service role. call
// it only after checking the caller is an admin
export async function listAdministrators(): Promise<Administrator[]> {
  const { data, error } = await getSupabaseAdminClient()
    .from("users")
    .select("userid, name, email")
    .eq("is_admin", true);
  if (error) {
    throw new Error("Unable to load administrators.", { cause: error });
  }

  const administrators = await Promise.all(
    data.map(async (user): Promise<Administrator> => ({
      userId: user.userid,
      name: user.name.trim(),
      email: user.email,
      status: await getStatus(user.userid),
    })),
  );

  const sortKey = (admin: Administrator) =>
    admin.status === "active" ? admin.name || admin.email : admin.email;
  return administrators.sort(
    (a, b) =>
      Number(a.status === "pending") - Number(b.status === "pending") ||
      sortKey(a).localeCompare(sortKey(b)) ||
      a.userId.localeCompare(b.userId),
  );
}

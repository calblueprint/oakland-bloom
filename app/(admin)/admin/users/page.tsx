import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import { listActiveUsers } from "@/actions/supabase/queries/users";
import {
  Card,
  CardEmail,
  CardName,
  CardRole,
  EmptyState,
  Header,
  List,
  Page,
  Subtitle,
  Title,
} from "./styles";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Figma: 1378-7712. every admin, then every approved chef. the design's trash
// icon (removing a user) isn't built yet: a chef with bookings can't be
// deleted without losing their history, so removal needs its own decision
export default async function AdminUsersPage() {
  // the (admin) layout checks this too, but pages render alongside layouts,
  // so check here before reading every user
  const admin = await getAccount();
  if (!admin?.isAdmin) redirect(admin ? admin.homePath : "/login");

  const users = await listActiveUsers();

  return (
    <Page className={instrumentSans.className}>
      <Header>
        <Title>All Users</Title>
        <Subtitle>Active chefs and administrators</Subtitle>
      </Header>

      {users.length === 0 ? (
        <EmptyState>There are no active users yet.</EmptyState>
      ) : (
        <List>
          {users.map(user => (
            <Card key={user.userId}>
              <CardName>{user.name || user.email}</CardName>
              {user.role === "admin" ? (
                <CardRole>Administrator</CardRole>
              ) : (
                <>
                  <CardEmail href={`mailto:${user.email}`}>
                    {user.email}
                  </CardEmail>
                  <CardRole>
                    {user.restaurantName
                      ? `Chef @ ${user.restaurantName}`
                      : "Chef"}
                  </CardRole>
                </>
              )}
            </Card>
          ))}
        </List>
      )}
    </Page>
  );
}

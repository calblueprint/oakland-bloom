import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import { listActiveUsers } from "@/actions/supabase/queries/users";
import { Header, Subtitle, Title } from "../accounts/styles";
import { UsersPage } from "./styles";
import UserList from "./UserList";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export default async function AdminUsersPage() {
  const admin = await getAccount();

  if (!admin?.isAdmin) {
    redirect(admin ? admin.homePath : "/login");
  }

  const users = await listActiveUsers();

  return (
    <UsersPage className={instrumentSans.className}>
      <Header>
        <Title>All Users</Title>
        <Subtitle>Active chefs and administrators</Subtitle>
      </Header>
      <UserList users={users} currentUserId={admin.userId} />
    </UsersPage>
  );
}

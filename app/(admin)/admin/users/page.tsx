import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import { Header, Subtitle, Title } from "../accounts/styles";
import { mockUsers } from "./mockUsers";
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

  return (
    <UsersPage className={instrumentSans.className}>
      <Header>
        <Title>All Users</Title>
        <Subtitle>Active chefs and administrators</Subtitle>
      </Header>
      <UserList users={mockUsers} />
    </UsersPage>
  );
}

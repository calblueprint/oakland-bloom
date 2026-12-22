import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import { listAdministrators } from "@/actions/supabase/queries/administrators";
import AdministratorList from "./AdministratorList";
import { Page } from "./styles";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Figma: 1373-7230. every administrator, then the invites still waiting to be
// accepted
export default async function AdministratorsPage() {
  // the (admin) layout checks this too, but pages render alongside layouts,
  // so check here before reading every administrator
  const admin = await getAccount();
  if (!admin?.isAdmin) redirect(admin ? admin.homePath : "/login");

  const administrators = await listAdministrators();

  return (
    <Page className={instrumentSans.className}>
      <AdministratorList
        administrators={administrators}
        currentUserId={admin.userId}
      />
    </Page>
  );
}

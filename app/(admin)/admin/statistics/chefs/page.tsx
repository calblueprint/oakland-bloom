import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import { getMonthlyUsageByChef } from "@/actions/supabase/queries/usageStatistics";
import { Header, Page, Subtitle, Title } from "@/components/statistics/styles";
import {
  monthControl,
  monthRange,
  parseMonth,
  withMonth,
} from "@/lib/admin/statisticsView";
import ChefUsageList from "./ChefUsageList";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Figma: 1273-5534. every chef who used the kitchen in ?month=YYYY-MM, busiest
// first, each opening that chef's page
export default async function ChefUsagePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // the (admin) layout checks this too, but pages render alongside layouts,
  // so check here before reading any usage
  const admin = await getAccount();
  if (!admin?.isAdmin) redirect(admin ? admin.homePath : "/login");

  const month = parseMonth((await searchParams).month);
  const selected = monthRange(month);

  const usage = await getMonthlyUsageByChef(selected.from, selected.to);
  // a Month can't cross into the client list, so each link is built here
  const rows = [...usage]
    .sort((a, b) => b.totalHours - a.totalHours)
    .map(chef => ({
      chefId: chef.chefId,
      chefName: chef.chefName,
      totalHours: chef.totalHours,
      freeHours: chef.freeHours,
      paidHours: chef.paidHours,
      href: withMonth(`/admin/statistics/chefs/${chef.chefId}`, month),
    }));

  return (
    <Page className={instrumentSans.className}>
      <Header>
        <Title>Usage by Chef</Title>
        <Subtitle>See how each chef is using the kitchen.</Subtitle>
      </Header>

      <ChefUsageList
        rows={rows}
        monthControl={monthControl("/admin/statistics/chefs", month)}
      />
    </Page>
  );
}

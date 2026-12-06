import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import {
  getMonthlyUsage,
  getMonthlyUsageByChef,
  getUsageByAmenity,
} from "@/actions/supabase/queries/usageStatistics";
import AmenityHours from "@/components/statistics/AmenityHours";
import MonthControl from "@/components/statistics/MonthControl";
import MonthlyHoursChart from "@/components/statistics/MonthlyHoursChart";
import StatCards from "@/components/statistics/StatCards";
import {
  ChartRow,
  Header,
  HeaderRow,
  Page,
  Sections,
  Subtitle,
  Title,
} from "@/components/statistics/styles";
import {
  CHART_MONTHS,
  chartMonths,
  formatHours,
  monthControl,
  monthKey,
  monthRange,
  parseMonth,
} from "@/lib/admin/statisticsView";
import TopChefs from "./TopChefs";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Figma: 1184-2790. the selected month lives in ?month=YYYY-MM
export default async function UsageStatisticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // the (admin) layout checks this too, but pages render alongside layouts,
  // so check here before reading any usage
  const admin = await getAccount();
  if (!admin?.isAdmin) redirect(admin ? admin.homePath : "/login");

  const month = parseMonth((await searchParams).month);
  const chart = monthRange(month, CHART_MONTHS);
  const selected = monthRange(month);

  const [monthly, byChef, byAmenity] = await Promise.all([
    getMonthlyUsage(chart.from, chart.to),
    getMonthlyUsageByChef(selected.from, selected.to),
    getUsageByAmenity(selected.from, selected.to),
  ]);
  const totals = monthly.find(row => monthKey(row.month) === month.toString());

  return (
    <Page className={instrumentSans.className}>
      <Header>
        <Title>Usage Statistics</Title>
        <HeaderRow>
          <Subtitle>See how chefs are using the kitchen.</Subtitle>
          <MonthControl {...monthControl("/admin/statistics", month)} />
        </HeaderRow>
      </Header>

      <Sections>
        <StatCards
          stats={[
            { label: "Chefs", value: totals?.chefsUsed ?? 0 },
            {
              label: "Total Hours",
              value: formatHours(totals?.totalHours ?? 0),
            },
            { label: "Free Hours", value: formatHours(totals?.freeHours ?? 0) },
            // the database calls these rental hours
            { label: "Paid Hours", value: formatHours(totals?.paidHours ?? 0) },
          ]}
        />

        <ChartRow>
          <MonthlyHoursChart months={chartMonths(month, monthly)} />
          <AmenityHours usage={byAmenity} />
        </ChartRow>

        <TopChefs usage={byChef} month={month} />
      </Sections>
    </Page>
  );
}

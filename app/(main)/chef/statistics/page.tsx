import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import {
  getChefSessions,
  getMonthlyUsageByChef,
  getOwnAllowance,
  getUsageByAmenity,
} from "@/actions/supabase/queries/usageStatistics";
import AmenityHours from "@/components/statistics/AmenityHours";
import MonthControl from "@/components/statistics/MonthControl";
import MonthlyHoursChart from "@/components/statistics/MonthlyHoursChart";
import SessionCard from "@/components/statistics/SessionCard";
import StatCards from "@/components/statistics/StatCards";
import {
  CardTitle,
  ChartRow,
  EmptyText,
  Header,
  HeaderRow,
  Page,
  SessionList,
  SessionsSection,
  StatOf,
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
import { reservationHref } from "@/lib/reservationLink";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// the signed-in chef's own usage for the month in ?month=YYYY-MM. the same
// layout and numbers as the admin's page for one chef
// (/admin/statistics/chefs/[chefId]), always for the caller's own id
export default async function ChefStatisticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // (main)/layout.tsx has already checked the account is approved. the id
  // comes from the session, never the URL, so a chef only ever reads their own
  const account = await getAccount();
  if (!account) redirect("/login");
  const chefId = account.userId;

  const month = parseMonth((await searchParams).month);
  const chart = monthRange(month, CHART_MONTHS);
  const selected = monthRange(month);

  const [freeAllowance, usage, byAmenity, sessions] = await Promise.all([
    getOwnAllowance(),
    getMonthlyUsageByChef(chart.from, chart.to, chefId),
    getUsageByAmenity(selected.from, selected.to, chefId),
    getChefSessions(chefId, selected.from, selected.to),
  ]);
  // the RPC only returns months the chef used the kitchen, so a missing
  // month is zeros
  const totals = usage.find(row => monthKey(row.month) === month.toString());

  return (
    <Page className={instrumentSans.className}>
      <Header>
        <Title>Usage Statistics</Title>
        <HeaderRow>
          <Subtitle>See how you&apos;ve been using the kitchen.</Subtitle>
          <MonthControl {...monthControl("/chef/statistics", month)} />
        </HeaderRow>
      </Header>

      <StatCards
        stats={[
          { label: "Total Hours", value: formatHours(totals?.totalHours ?? 0) },
          {
            label: "Free Hours",
            value: (
              <>
                {formatHours(totals?.freeHours ?? 0)}
                <StatOf>/{formatHours(freeAllowance)}</StatOf>
              </>
            ),
          },
          // the database calls these rental hours
          { label: "Paid Hours", value: formatHours(totals?.paidHours ?? 0) },
          { label: "Sessions", value: totals?.sessions ?? 0 },
        ]}
      />

      <ChartRow>
        <MonthlyHoursChart months={chartMonths(month, usage)} />
        <AmenityHours usage={byAmenity} />
      </ChartRow>

      <SessionsSection aria-labelledby="sessions">
        <CardTitle id="sessions">Sessions</CardTitle>
        {sessions.length === 0 ? (
          <EmptyText>No sessions this month.</EmptyText>
        ) : (
          <SessionList>
            {sessions.map(session => (
              <SessionCard
                key={session.id}
                session={session}
                href={reservationHref("/chef/reservations", session.id)}
              />
            ))}
          </SessionList>
        )}
      </SessionsSection>
    </Page>
  );
}

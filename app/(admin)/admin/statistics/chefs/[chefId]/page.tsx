import { Instrument_Sans } from "next/font/google";
import { notFound, redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import {
  getChefAllowance,
  getChefSessions,
  getMonthlyUsageByChef,
  getUsageByAmenity,
} from "@/actions/supabase/queries/usageStatistics";
import AmenityHours from "@/components/statistics/AmenityHours";
import MonthControl from "@/components/statistics/MonthControl";
import MonthlyHoursChart from "@/components/statistics/MonthlyHoursChart";
import SessionCard from "@/components/statistics/SessionCard";
import StatCards from "@/components/statistics/StatCards";
import {
  BackLink,
  CardTitle,
  ChartRow,
  EmptyText,
  Header,
  HeaderRow,
  Page,
  SessionList,
  SessionsSection,
  StatOf,
  Title,
} from "@/components/statistics/styles";
import { parseAccountId } from "@/lib/admin/accountsView";
import {
  CHART_MONTHS,
  chartMonths,
  formatHours,
  monthControl,
  monthKey,
  monthRange,
  parseMonth,
  withMonth,
} from "@/lib/admin/statisticsView";
import { IconSvgs } from "@/lib/icons";
import { reservationHref } from "@/lib/reservationLink";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Figma: 1191-5175. one chef's usage for the month in ?month=YYYY-MM
export default async function ChefUsagePage({
  params,
  searchParams,
}: {
  params: Promise<{ chefId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // the (admin) layout checks this too, but pages render alongside layouts,
  // and the allowance below is read with the service role
  const admin = await getAccount();
  if (!admin?.isAdmin) redirect(admin ? admin.homePath : "/login");

  // userids are uuids; anything else can't be a user, so skip the query
  const chefId = parseAccountId((await params).chefId);
  if (!chefId) notFound();
  const chef = await getChefAllowance(chefId);
  if (!chef) notFound();

  const month = parseMonth((await searchParams).month);
  const chart = monthRange(month, CHART_MONTHS);
  const selected = monthRange(month);

  const [usage, byAmenity, sessions] = await Promise.all([
    getMonthlyUsageByChef(chart.from, chart.to, chefId),
    getUsageByAmenity(selected.from, selected.to, chefId),
    getChefSessions(chefId, selected.from, selected.to),
  ]);
  // the RPC only returns months this chef used the kitchen, so a missing
  // month is zeros
  const totals = usage.find(row => monthKey(row.month) === month.toString());

  return (
    <Page className={instrumentSans.className}>
      <Header>
        <BackLink href={withMonth("/admin/statistics", month)}>
          {IconSvgs.chevronRight}
          Usage Statistics
        </BackLink>
        <HeaderRow>
          <Title>{chef.name || "Chef"}</Title>
          <MonthControl
            {...monthControl(`/admin/statistics/chefs/${chefId}`, month)}
          />
        </HeaderRow>
      </Header>

      <StatCards
        stats={[
          // the frame labels this "Chefs"; it's this chef's total hours
          { label: "Total Hours", value: formatHours(totals?.totalHours ?? 0) },
          {
            label: "Free Hours",
            value: (
              <>
                {formatHours(totals?.freeHours ?? 0)}
                <StatOf>/{formatHours(chef.monthlyFreeHours)}</StatOf>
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
                href={reservationHref("/admin/reservations", session.id)}
              />
            ))}
          </SessionList>
        )}
      </SessionsSection>
    </Page>
  );
}

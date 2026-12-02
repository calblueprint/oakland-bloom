import type { ChefMonthlyUsage } from "@/actions/supabase/queries/usageStatistics";
import {
  Card,
  CardHeader,
  CardLink,
  CardTitle,
  ChefHours,
  ChefList,
  ChefName,
  ChefRow,
  EmptyText,
  Fill,
  Track,
  VisuallyHidden,
} from "@/components/statistics/styles";
import { formatHours, Month, withMonth } from "@/lib/admin/statisticsView";
import { IconSvgs } from "@/lib/icons";
import COLORS from "@/styles/colors";

const TOP = 5;

// the busiest chefs in the selected month. each bar is split into free and
// paid, scaled to the busiest chef; each row opens that chef's page
export default function TopChefs({
  usage,
  month,
}: {
  usage: ChefMonthlyUsage[];
  month: Month;
}) {
  const top = [...usage]
    .sort((a, b) => b.totalHours - a.totalHours)
    .slice(0, TOP);
  const most = top[0]?.totalHours ?? 0;
  const pct = (hours: number) =>
    most > 0 ? Math.round((hours / most) * 100) : 0;

  return (
    <Card aria-labelledby="top-chefs">
      <CardHeader>
        <CardTitle id="top-chefs">Top Chefs</CardTitle>
        <CardLink href="/admin/statistics/chefs">View all chefs</CardLink>
      </CardHeader>

      {top.length === 0 ? (
        <EmptyText>No chefs used the kitchen this month.</EmptyText>
      ) : (
        <ChefList>
          {top.map(chef => (
            <li key={chef.chefId}>
              <ChefRow
                href={withMonth(
                  `/admin/statistics/chefs/${chef.chefId}`,
                  month,
                )}
              >
                <ChefName>{chef.chefName}</ChefName>
                <Track $height="thick" aria-hidden="true">
                  {chef.freeHours > 0 && (
                    <Fill
                      $pct={pct(chef.freeHours)}
                      $color={COLORS.chartFree}
                    />
                  )}
                  {chef.paidHours > 0 && (
                    <Fill
                      $pct={pct(chef.paidHours)}
                      $color={COLORS.chartPaid}
                    />
                  )}
                </Track>
                <ChefHours>
                  {formatHours(chef.totalHours)}h
                  <VisuallyHidden>
                    {" "}
                    ({formatHours(chef.freeHours)} free,{" "}
                    {formatHours(chef.paidHours)} paid)
                  </VisuallyHidden>
                  {IconSvgs.chevronRight}
                </ChefHours>
              </ChefRow>
            </li>
          ))}
        </ChefList>
      )}
    </Card>
  );
}

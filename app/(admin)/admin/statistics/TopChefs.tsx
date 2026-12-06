import type { ChefMonthlyUsage } from "@/actions/supabase/queries/usageStatistics";
import ChefUsage from "@/components/statistics/ChefUsage";
import {
  Card,
  CardHeader,
  CardLink,
  CardTitle,
  ChefList,
  ChefRow,
  EmptyText,
} from "@/components/statistics/styles";
import { Month, withMonth } from "@/lib/admin/statisticsView";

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

  return (
    <Card aria-labelledby="top-chefs">
      <CardHeader>
        <CardTitle id="top-chefs">Top Chefs</CardTitle>
        <CardLink href={withMonth("/admin/statistics/chefs", month)}>
          View all chefs
        </CardLink>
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
                <ChefUsage chef={chef} most={most} />
              </ChefRow>
            </li>
          ))}
        </ChefList>
      )}
    </Card>
  );
}

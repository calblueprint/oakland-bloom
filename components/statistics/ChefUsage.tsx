import type { ChefMonthlyUsage } from "@/actions/supabase/queries/usageStatistics";
import { formatHours } from "@/lib/admin/statisticsView";
import { IconSvgs } from "@/lib/icons";
import COLORS from "@/styles/colors";
import { ChefHours, ChefName, Fill, Track, VisuallyHidden } from "./styles";

// a chef's name, free/paid bar, and total hours: the three cells of a top
// chefs row or a by-chef card. `most` is the busiest chef's total, which the
// bar is scaled to
export default function ChefUsage({
  chef,
  most,
}: {
  chef: Pick<
    ChefMonthlyUsage,
    "chefName" | "totalHours" | "freeHours" | "paidHours"
  >;
  most: number;
}) {
  const pct = (hours: number) =>
    most > 0 ? Math.round((hours / most) * 100) : 0;

  return (
    <>
      <ChefName>{chef.chefName}</ChefName>
      <Track $height="thick" aria-hidden="true">
        {chef.freeHours > 0 && (
          <Fill $pct={pct(chef.freeHours)} $color={COLORS.chartFree} />
        )}
        {chef.paidHours > 0 && (
          <Fill $pct={pct(chef.paidHours)} $color={COLORS.chartPaid} />
        )}
      </Track>
      <ChefHours>
        {formatHours(chef.totalHours)}h
        <VisuallyHidden>
          {" "}
          ({formatHours(chef.freeHours)} free, {formatHours(chef.paidHours)}{" "}
          paid)
        </VisuallyHidden>
        {IconSvgs.chevronRight}
      </ChefHours>
    </>
  );
}

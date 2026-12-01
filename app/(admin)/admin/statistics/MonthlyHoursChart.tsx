import { formatHours } from "@/lib/admin/statisticsView";
import COLORS from "@/styles/colors";
import {
  Bar,
  BarArea,
  BarMonth,
  BarPart,
  BarTotal,
  Card,
  CardHeader,
  CardTitle,
  Legend,
  LegendItem,
  MonthBars,
  MonthColumn,
  VisuallyHidden,
} from "./styles";

export type MonthHours = {
  key: string;
  label: string;
  fullLabel: string;
  freeHours: number;
  paidHours: number;
};

// stacked bars, free on the bottom and paid on top, oldest month first.
// bars are scaled to the busiest month; plain elements, no chart library
export default function MonthlyHoursChart({
  months,
}: {
  months: MonthHours[];
}) {
  const tallest = Math.max(
    ...months.map(month => month.freeHours + month.paidHours),
  );

  return (
    <Card aria-labelledby="hours-by-month">
      <CardHeader>
        <CardTitle id="hours-by-month">Hours by month</CardTitle>
        <Legend aria-hidden="true">
          <LegendItem $color={COLORS.chartFree}>Free</LegendItem>
          <LegendItem $color={COLORS.chartPaid}>Paid</LegendItem>
        </Legend>
      </CardHeader>

      <MonthBars>
        {months.map(month => {
          const total = month.freeHours + month.paidHours;
          // whole percents keep the number of generated classes small
          const pct = tallest > 0 ? Math.round((total / tallest) * 100) : 0;
          return (
            <MonthColumn key={month.key}>
              <VisuallyHidden>
                {month.fullLabel}: {formatHours(total)} hours,{" "}
                {formatHours(month.freeHours)} free and{" "}
                {formatHours(month.paidHours)} paid
              </VisuallyHidden>
              <BarArea aria-hidden="true">
                <BarTotal>{formatHours(total)}</BarTotal>
                <Bar
                  $pct={pct}
                  $split={month.freeHours > 0 && month.paidHours > 0}
                >
                  <BarPart $hours={month.paidHours} $paid />
                  <BarPart $hours={month.freeHours} />
                </Bar>
              </BarArea>
              <BarMonth aria-hidden="true">{month.label}</BarMonth>
            </MonthColumn>
          );
        })}
      </MonthBars>
    </Card>
  );
}

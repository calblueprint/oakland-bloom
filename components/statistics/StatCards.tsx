import { ReactNode } from "react";
import { Stat, StatLabel, StatRow, StatValue } from "./styles";

// the four figures across the top of both pages
export default function StatCards({
  stats,
}: {
  stats: { label: string; value: ReactNode }[];
}) {
  return (
    <StatRow>
      {stats.map(stat => (
        <Stat key={stat.label}>
          <StatLabel>{stat.label}</StatLabel>
          <StatValue>{stat.value}</StatValue>
        </Stat>
      ))}
    </StatRow>
  );
}

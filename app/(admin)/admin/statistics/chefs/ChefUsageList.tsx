"use client";

import { ComponentProps, useState } from "react";
import ChefUsage from "@/components/statistics/ChefUsage";
import MonthControl from "@/components/statistics/MonthControl";
import {
  ChefCard,
  EmptyText,
  RowList,
  SearchBox,
  SearchInput,
  Toolbar,
  VisuallyHidden,
} from "@/components/statistics/styles";
import { IconSvgs } from "@/lib/icons";

type ChefUsageRow = {
  chefId: string;
  chefName: string;
  totalHours: number;
  freeHours: number;
  paidHours: number;
  href: string;
};

// the search box filters the cards by name. rows arrive busiest first, and
// bars stay scaled to the busiest chef whatever the search hides
export default function ChefUsageList({
  rows,
  monthControl,
}: {
  rows: ChefUsageRow[];
  monthControl: ComponentProps<typeof MonthControl>;
}) {
  const [search, setSearch] = useState("");
  const most = rows[0]?.totalHours ?? 0;
  const query = search.trim().toLowerCase();
  const shown = rows.filter(chef =>
    chef.chefName.toLowerCase().includes(query),
  );

  return (
    <>
      <Toolbar>
        <SearchBox>
          <VisuallyHidden>Search chefs</VisuallyHidden>
          {IconSvgs.search}
          <SearchInput
            type="search"
            placeholder="Search"
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </SearchBox>
        <MonthControl {...monthControl} />
      </Toolbar>

      {rows.length === 0 ? (
        <EmptyText>No chefs used the kitchen this month.</EmptyText>
      ) : shown.length === 0 ? (
        <EmptyText>No chefs match your search.</EmptyText>
      ) : (
        <RowList>
          {shown.map(chef => (
            <li key={chef.chefId}>
              <ChefCard href={chef.href}>
                <ChefUsage chef={chef} most={most} />
              </ChefCard>
            </li>
          ))}
        </RowList>
      )}
    </>
  );
}

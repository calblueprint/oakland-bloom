"use client";

// a client component only because it reuses ReservationCard's amenity tag,
// whose styles file isn't marked "use client"
import type { AmenityUsage } from "@/actions/supabase/queries/usageStatistics";
import { AmenityTag } from "@/components/ReservationCard/styles";
import { formatHours } from "@/lib/admin/statisticsView";
import { AMENITIES } from "@/lib/bookingRequest";
import { IconSvgs } from "@/lib/icons";
import COLORS from "@/styles/colors";
import {
  AmenityRow,
  Card,
  CardTitle,
  Fill,
  RowHours,
  RowList,
  Track,
} from "./styles";

// one row per amenity the kitchen has, including ones nobody used (0h).
// a booking counts toward every amenity it reserved, so these can add up to
// more than the month's total hours
export default function AmenityHours({ usage }: { usage: AmenityUsage[] }) {
  const hoursFor = (value: string) =>
    usage.find(row => row.amenity === value)?.hours ?? 0;
  const most = Math.max(...AMENITIES.map(amenity => hoursFor(amenity.value)));

  return (
    <Card aria-labelledby="hours-by-amenity">
      <CardTitle id="hours-by-amenity">Hours by amenity</CardTitle>
      <RowList>
        {AMENITIES.map(amenity => {
          const hours = hoursFor(amenity.value);
          return (
            <AmenityRow key={amenity.value}>
              <AmenityTag $amenity={amenity.value}>
                {IconSvgs.amenityTable}
                {amenity.label}
              </AmenityTag>
              <Track $height="thin" aria-hidden="true">
                <Fill
                  $pct={most > 0 ? Math.round((hours / most) * 100) : 0}
                  $color={COLORS.chartFree}
                />
              </Track>
              <RowHours>{formatHours(hours)}h</RowHours>
            </AmenityRow>
          );
        })}
      </RowList>
    </Card>
  );
}

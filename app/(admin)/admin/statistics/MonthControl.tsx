"use client";

import { useRouter } from "next/navigation";
import { IconSvgs } from "@/lib/icons";
import {
  MonthControlRow,
  MonthSelect,
  MonthSelectWrap,
  StepButtons,
  StepDisabled,
  StepLink,
  VisuallyHidden,
} from "./styles";

export type MonthOption = { value: string; label: string; href: string };

// month dropdown plus previous/next. every option is a link the server built,
// so the page stays a server component and the month lives in the URL
export default function MonthControl({
  selected,
  options,
  prevHref,
  nextHref,
}: {
  selected: string;
  options: MonthOption[];
  prevHref: string | null;
  nextHref: string | null;
}) {
  const router = useRouter();

  return (
    <MonthControlRow>
      <MonthSelectWrap>
        <VisuallyHidden>Month</VisuallyHidden>
        <MonthSelect
          value={selected}
          onChange={event => {
            const option = options.find(o => o.value === event.target.value);
            if (option) router.push(option.href, { scroll: false });
          }}
        >
          {options.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </MonthSelect>
        {IconSvgs.chevronRight}
      </MonthSelectWrap>

      <StepButtons>
        {prevHref ? (
          <StepLink
            href={prevHref}
            scroll={false}
            $back
            aria-label="Previous month"
          >
            {IconSvgs.chevronRight}
          </StepLink>
        ) : (
          <StepDisabled $back aria-hidden="true">
            {IconSvgs.chevronRight}
          </StepDisabled>
        )}
        {nextHref ? (
          <StepLink href={nextHref} scroll={false} aria-label="Next month">
            {IconSvgs.chevronRight}
          </StepLink>
        ) : (
          // can't go past the current month
          <StepDisabled aria-hidden="true">
            {IconSvgs.chevronRight}
          </StepDisabled>
        )}
      </StepButtons>
    </MonthControlRow>
  );
}

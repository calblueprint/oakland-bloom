"use client";

import Link from "next/link";
import styled, { css } from "styled-components";
import { SIDEBAR_BREAKPOINT } from "@/components/Sidebar/styles";
import COLORS from "@/styles/colors";
import { PAGE_MAX_WIDTH } from "@/styles/containers";

// Figma: overview 1184-2790, chef 1191-5175. shared by both pages

const focusRing = css`
  &:focus-visible {
    outline: 2px solid ${COLORS.accent};
    outline-offset: 2px;
  }
`;

// the design's small grey caption: stat labels, legend, month names
const eyebrow = css`
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1rem;
  letter-spacing: 0.06rem;
  color: ${COLORS.heading};
`;

// screen-reader-only text, e.g. a chart bar's numbers
export const VisuallyHidden = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;

// AppShell's Content already pads the page; this fills the width beside the
// sidebar like the calendar does, with the design's extra room above the title
export const Page = styled.main`
  display: flex;
  flex-direction: column;
  gap: 2rem;
  max-width: ${PAGE_MAX_WIDTH};
  padding-top: 1.5rem;
  color: ${COLORS.ink};
`;

export const Header = styled.header`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

export const BackLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 0.6875rem;
  align-self: flex-start;
  margin-bottom: 1rem;
  border-radius: 0.25rem;
  font-size: 1rem;
  line-height: 1.5rem;
  color: ${COLORS.heading};
  text-decoration: none;
  ${focusRing}

  svg {
    transform: rotate(180deg);
  }

  &:hover {
    color: ${COLORS.ink};
  }
`;

// title (and, on the overview, subtitle) on the left, month control right
export const HeaderRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
`;

export const Title = styled.h1`
  margin: 0;
  font-size: 1.875rem;
  font-weight: 500;
  line-height: 2.375rem;
  letter-spacing: -0.01875rem;
`;

export const Subtitle = styled.p`
  margin: 0;
  font-size: 1rem;
  line-height: 1.5rem;
  color: ${COLORS.heading};
`;

export const Sections = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

// month control

export const MonthControlRow = styled.div`
  display: flex;
  align-items: center;
  gap: 2rem;
`;

export const MonthSelectWrap = styled.label`
  position: relative;
  display: inline-flex;
  align-items: center;

  /* the down chevron sits over the select's right edge */
  svg {
    position: absolute;
    right: 0;
    transform: rotate(90deg) scale(0.7);
    color: ${COLORS.heading};
    pointer-events: none;
  }
`;

export const MonthSelect = styled.select`
  appearance: none;
  padding: 0 1rem 0 0;
  border: none;
  border-radius: 0.25rem;
  background: transparent;
  font: inherit;
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1.25rem;
  color: ${COLORS.text};
  cursor: pointer;
  ${focusRing}
`;

export const StepButtons = styled.div`
  display: flex;
  gap: 0.25rem;
`;

// $back turns the right-pointing chevron around for "previous"
const stepButton = css<{ $back?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.375rem;
  border: 1px solid ${COLORS.divider};
  border-radius: 0.625rem;
  background: ${COLORS.white};
  color: ${COLORS.ink};
  ${focusRing}

  svg {
    transform: ${({ $back }) => ($back ? "rotate(180deg)" : "none")};
  }
`;

export const StepLink = styled(Link)<{ $back?: boolean }>`
  ${stepButton}

  &:hover {
    background: ${COLORS.buttonFill};
  }
`;

// at either end of the available months
export const StepDisabled = styled.span<{ $back?: boolean }>`
  ${stepButton}
  color: ${COLORS.divider};
`;

// cards

export const Card = styled.section`
  display: flex;
  flex-direction: column;
  gap: 2rem;
  min-width: 0;
  padding: 1.5rem 2rem;
  border: 1px solid ${COLORS.divider};
  border-radius: 0.625rem;
  background: ${COLORS.white};

  @media (max-width: ${SIDEBAR_BREAKPOINT}) {
    padding: 1.25rem;
  }
`;

export const CardHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
`;

export const CardTitle = styled.h2`
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.25rem;
`;

export const CardLink = styled(Link)`
  border-radius: 0.25rem;
  ${eyebrow}
  color: ${COLORS.accent};
  text-decoration: none;
  ${focusRing}

  &:hover {
    text-decoration: underline;
  }
`;

export const EmptyText = styled.p`
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: ${COLORS.heading};
`;

// stat cards: four figures in one bordered row, split by thin dividers

export const StatRow = styled.dl`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin: 0;
  padding: 1.5rem 2rem;
  border: 1px solid ${COLORS.divider};
  border-radius: 0.625rem;

  @media (max-width: ${SIDEBAR_BREAKPOINT}) {
    grid-template-columns: repeat(2, 1fr);
    row-gap: 1.5rem;
    padding: 1.25rem;
  }
`;

export const Stat = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;

  & + & {
    padding-left: 2rem;
    border-left: 1px solid ${COLORS.divider};
  }

  @media (max-width: ${SIDEBAR_BREAKPOINT}) {
    &:nth-child(odd) {
      padding-left: 0;
      border-left: none;
    }
  }
`;

export const StatLabel = styled.dt`
  ${eyebrow}
`;

export const StatValue = styled.dd`
  margin: 0;
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.5rem;
  letter-spacing: -0.015rem;
  color: ${COLORS.text};
`;

// the "/10" after a chef's free hours
export const StatOf = styled.span`
  font-size: 1rem;
  color: ${COLORS.muted};
`;

// "Hours by month" and "Hours by amenity" side by side, stacked when narrow

export const ChartRow = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;

  @media (max-width: 64rem) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export const Legend = styled.ul`
  display: flex;
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const LegendItem = styled.li<{ $color: string }>`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  ${eyebrow}

  &::before {
    content: "";
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: ${({ $color }) => $color};
  }
`;

// stacked monthly bars

export const MonthBars = styled.ol`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const MonthColumn = styled.li`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
`;

export const BarTotal = styled.span`
  ${eyebrow}
  color: ${COLORS.ink};
`;

// the area every bar grows in, with its total sitting right on top of it
export const BarArea = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  width: 100%;
  height: 13.75rem;
  border-bottom: 0.5px solid ${COLORS.divider};
`;

// $pct is this month's total as a share of the tallest month, whose bar is
// 12rem (the area minus room for the total). paid sits on top of free, with a
// thin white gap when both are there
export const Bar = styled.div<{ $pct: number; $split: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ $split }) => ($split ? "0.25rem" : "0")};
  width: 100%;
  max-width: 3.375rem;
  height: calc(12rem * ${({ $pct }) => $pct} / 100);
  overflow: hidden;
  border-radius: 0.25rem 0.25rem 0 0;
`;

export const BarPart = styled.div<{ $hours: number; $paid?: boolean }>`
  flex: ${({ $hours }) => $hours * 100} 0 0;
  background: ${({ $paid }) => ($paid ? COLORS.chartPaid : COLORS.chartFree)};
`;

export const BarMonth = styled.span`
  ${eyebrow}
`;

// rows with a label, a bar, and hours: amenities and top chefs

export const RowList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const AmenityRow = styled.li`
  display: grid;
  grid-template-columns: 8.625rem minmax(0, 1fr) 2.5rem;
  align-items: center;
  gap: 1.5rem;

  /* the shared tag comes with a top margin for card layouts */
  > :first-child {
    justify-self: start;
    margin-top: 0;
  }
`;

// grey track with a filled share. $pct is this row's share of the largest
export const Track = styled.div<{ $height: "thin" | "thick" }>`
  display: flex;
  gap: 0.25rem;
  height: ${({ $height }) => ($height === "thin" ? "0.25rem" : "0.5rem")};
  border-radius: 0.25rem;
  background: ${COLORS.chartTrack};
  overflow: hidden;
`;

export const Fill = styled.div<{ $pct: number; $color: string }>`
  width: ${({ $pct }) => $pct}%;
  border-radius: 0.25rem;
  background: ${({ $color }) => $color};
`;

export const RowHours = styled.span`
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.25rem;
  letter-spacing: -0.0175rem;
  text-align: right;
`;

export const ChefList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

// the whole row opens that chef's page
export const ChefRow = styled(Link)`
  display: grid;
  grid-template-columns: 10.5rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 3rem;
  padding: 0.25rem 0;
  border-radius: 0.375rem;
  color: ${COLORS.ink};
  text-decoration: none;
  ${focusRing}

  &:hover {
    background: ${COLORS.buttonFill};
  }

  @media (max-width: ${SIDEBAR_BREAKPOINT}) {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.5rem 1rem;

    > :nth-child(2) {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
`;

export const ChefName = styled.span`
  overflow: hidden;
  font-size: 0.875rem;
  line-height: 1.5rem;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const ChefHours = styled.span`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.5rem;

  svg {
    color: ${COLORS.heading};
  }
`;

// by chef: search and month control above one card per chef

export const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
`;

export const SearchBox = styled.label`
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 0.75rem;
  max-width: 24.25rem;
  padding: 0.5rem 1rem;
  border: 1px solid ${COLORS.divider};
  border-radius: 0.625rem;
  background: ${COLORS.white};

  &:focus-within {
    outline: 2px solid ${COLORS.accent};
    outline-offset: 2px;
  }

  svg {
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
  }
`;

export const SearchInput = styled.input`
  flex: 1;
  min-width: 0;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  font: inherit;
  font-size: 1rem;
  line-height: 1.5rem;
  color: ${COLORS.ink};

  &::placeholder {
    color: ${COLORS.muted};
  }
`;

// a bordered top chefs row. the bar starts 230px in, as in the design
export const ChefCard = styled(ChefRow)`
  grid-template-columns: 11.375rem minmax(0, 1fr) auto;
  padding: 1.5rem 2rem;
  border: 1px solid ${COLORS.divider};
  border-radius: 0.625rem;
  background: ${COLORS.white};

  > :first-child {
    font-weight: 600;
  }

  @media (max-width: ${SIDEBAR_BREAKPOINT}) {
    grid-template-columns: minmax(0, 1fr) auto;
    padding: 1.25rem;
  }
`;

// sessions

export const SessionsSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

export const SessionList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

// same look as ReservationCard. a link rather than a button: it opens the
// session on the reservations page
export const SessionCardLink = styled(Link)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  min-height: 5.875rem;
  padding: 0.75rem 2rem;
  border: 1px solid ${COLORS.divider};
  border-radius: 0.625rem;
  background: ${COLORS.white};
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s ease;

  &:hover {
    border-color: ${COLORS.heading};
  }

  ${focusRing}

  @media (max-width: 30rem) {
    flex-wrap: wrap;
    gap: 0.75rem;
    padding: 0.75rem;
  }
`;

"use client";

import styled, { css } from "styled-components";
import COLORS from "@/styles/colors";

// one row of swatches under the calendar, wrapping on narrow screens
export const Key = styled.ul`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  color: ${COLORS.heading};
  font-size: 10px;
  line-height: 14px;
`;

export const KeyItem = styled.li`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const SWATCHES = {
  approved: css`
    border: 1px solid ${COLORS.calendarApprovedBorder};
    border-left-width: 3px;
    background: ${COLORS.calendarApprovedFill};
  `,
  pending: css`
    border: 1px dashed ${COLORS.calendarPendingBorder};
    background: ${COLORS.calendarPendingFill};
  `,
  available: css`
    border: 1px solid ${COLORS.legendBorder};
    background: ${COLORS.legendAvailable};
  `,
  partial: css`
    border: 1px solid ${COLORS.legendBorder};
    background: ${COLORS.legendPartial};
  `,
  limited: css`
    border: 1px solid ${COLORS.legendBorder};
    background: ${COLORS.legendLimited};
  `,
  unavailable: css`
    border: 1px solid ${COLORS.legendBorder};
    background: ${COLORS.white};
  `,
};

export type SwatchKind = keyof typeof SWATCHES;

export const Swatch = styled.span<{ $kind: SwatchKind }>`
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 2px;
  ${({ $kind }) => SWATCHES[$kind]}
`;

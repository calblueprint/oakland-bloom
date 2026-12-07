"use client";

import styled from "styled-components";
import COLORS from "@/styles/colors";
import { COMPACT, MOBILE } from "../breakpoints";

export const ControlRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  min-height: 38px;
  margin-bottom: 16px;
`;

export const Navigation = styled.nav`
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;

  @media ${COMPACT} {
    gap: 4px;
  }
  @media ${MOBILE} {
    width: 100%;
    justify-content: flex-end;
  }
`;

// the week label that opens the date picker. Figma 910:6014: 12px medium
// text, then the same down chevron the Amenities dropdown uses, 8px after it.
// the 26px margin plus Navigation's 6px gap is the design's 32px before Today
export const DateRangeButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  margin-right: 26px;
  padding: 0;
  border: 0;
  background: transparent;
  color: ${COLORS.text};
  font-size: 12px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;

  img {
    display: block;
    transform: rotate(-90deg);
  }
  &[aria-expanded="true"] img {
    transform: rotate(90deg);
  }

  @media ${COMPACT} {
    margin-right: 8px;
  }
`;

export const TodayButton = styled.button`
  min-height: 38px;
  padding: 8px 16px;
  border: 1px solid ${COLORS.divider};
  border-radius: 12px;
  color: ${COLORS.heading};
  background: ${COLORS.white};
  font-size: 12px;
  margin-right: 10px;
`;

export const ArrowButton = styled.button`
  width: 40px;
  height: 38px;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  display: flex;
  padding: 0;
  border: 0;
  background: none;

  img {
    display: block;
  }
`;

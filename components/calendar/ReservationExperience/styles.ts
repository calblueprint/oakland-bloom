"use client";

import styled, { css } from "styled-components";
import COLORS from "@/styles/colors";
import { COMPACT, MOBILE, TABLET, WIDE } from "../breakpoints";

export const Shell = styled.div`
  overflow-wrap: anywhere;
  color: ${COLORS.ink};
  background: ${COLORS.white};

  button,
  input,
  summary {
    font-family: inherit;
  }
  button,
  summary {
    cursor: pointer;
  }
  button:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
  :is(button, summary, input, a):focus-visible {
    outline: 2px solid ${COLORS.calendarGreen};
    outline-offset: 3px;
  }

  @media (prefers-reduced-motion: reduce) {
    * {
      scroll-behavior: auto;
      transition: none;
    }
  }
`;

// AppShell (chef/layout.tsx) already pads the page by 32px. This adds the rest
// of the original calendar spacing: 48px above and clamp(24px, 4.75vw, 64px)
// at the sides on wide screens
export const Page = styled.main`
  min-width: 0;
  padding: 16px clamp(0px, calc(4.75vw - 32px), 32px) 0;

  @media ${WIDE} {
    max-width: 1500px;
  }
  @media ${COMPACT} {
    padding: 0;
  }
  @media ${MOBILE} {
    margin-left: 0;
    padding: 24px 12px;
  }
`;

export const PageHeader = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 32px;

  h1 {
    margin: 0;
    font-size: 30px;
    line-height: 1.2;
    font-weight: 500;
    letter-spacing: -0.3px;
  }

  @media ${MOBILE} {
    margin-bottom: 24px;

    h1 {
      font-size: 24px;
    }
  }
`;

export const Experience = styled.div<{ $editing: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: 32px;

  ${({ $editing }) =>
    $editing &&
    css`
      grid-template-columns: minmax(0, 1fr) 251px;

      @media ${COMPACT} {
        grid-template-columns: minmax(0, 1fr) 251px;
        gap: 20px;
      }
      @media ${TABLET} {
        grid-template-columns: minmax(0, 1fr);
      }
      @media ${MOBILE} {
        grid-template-columns: minmax(0, 1fr);
      }
    `}
`;

export const Workspace = styled.section`
  min-width: 0;
`;

export const Notice = styled.p`
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
  padding: 12px 20px;
  margin: 0;
  border-radius: 10px;
  background: ${COLORS.ink};
  color: ${COLORS.white};
  box-shadow: 0 4px 20px #20201e26;
  font-size: 12px;
  line-height: 1.5;
`;

const smallPrint = css`
  margin-top: 12px;
  color: ${COLORS.muted};
  font-size: 11px;
  line-height: 1.6;
`;

export const Instruction = styled.p`
  ${smallPrint}
  text-align: center;
  color: #8a8a8a;

  margin-left: 47px;

  button {
    border: 0;
    padding: 0;
    background: none;
    color: ${COLORS.calendarGreen};
    text-decoration: underline;
    font-size: inherit;
  }
`;

export const Legend = styled.p`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
  color: ${COLORS.heading};
  font-size: 10px;
`;

const LEGEND_FILLS = {
  available: COLORS.legendAvailable,
  partial: COLORS.legendPartial,
  limited: COLORS.legendLimited,
  unavailable: COLORS.white,
};

export const LegendSwatch = styled.span<{
  $kind: keyof typeof LEGEND_FILLS;
}>`
  width: 10px;
  height: 10px;
  margin-left: 12px;
  border: 1px solid ${COLORS.legendBorder};
  border-radius: 2px;
  background: ${({ $kind }) => LEGEND_FILLS[$kind]};

  &:first-child {
    margin-left: 0;
  }
`;

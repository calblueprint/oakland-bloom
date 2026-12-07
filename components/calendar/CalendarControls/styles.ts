"use client";

import styled from "styled-components";
import COLORS from "@/styles/colors";

// the row above both calendars: the amenities dropdown and the button that
// starts or leaves booking ("+ Book for chef" / "Back to calendar")
export const CalendarControls = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
`;

// filled while it starts booking, outlined while it leaves it. medium weight
// like the "+ Book amenities" dropdown
export const CalendarModeButton = styled.button<{ $primary: boolean }>`
  min-height: 36px;
  padding: 0 16px;
  border: 1px solid
    ${({ $primary }) => ($primary ? COLORS.accent : COLORS.divider)};
  border-radius: 999px;
  background: ${({ $primary }) => ($primary ? COLORS.accent : COLORS.white)};
  color: ${({ $primary }) => ($primary ? COLORS.white : COLORS.ink)};
  font-size: 12px;
  font-weight: 500;

  &:disabled {
    opacity: 0.55;
  }
`;

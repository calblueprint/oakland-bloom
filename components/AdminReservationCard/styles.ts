"use client";

import styled from "styled-components";
import COLORS from "@/styles/colors";

// outer container for each admin reservation card
export const AdminStyledCard = styled.div<{ $selected: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;

  width: 100%;
  min-height: 94px;
  padding: 12px 32px;
  box-sizing: border-box;

  border: 1px solid
    ${({ $selected }) => ($selected ? COLORS.ink : COLORS.divider)};
  border-radius: 10px;
  background-color: ${COLORS.white};

  &:hover {
    border-color: ${({ $selected }) =>
      $selected ? COLORS.ink : COLORS.heading};
  }

  @media (max-width: 600px) {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
    padding: 16px;
  }
`;

// clickable area that opens the reservation details panel
export const ClickableReservationContent = styled.button`
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;

  padding: 0;
  border: none;
  background: transparent;

  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid ${COLORS.accent};
    outline-offset: 2px;
  }

  @media (max-width: 600px) {
    width: 100%;
  }
`;

// groups the approve and deny buttons together
export const AdminActions = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  @media (max-width: 600px) {
    flex-wrap: wrap;
    gap: 8px;
  }
`;

// groups the action buttons and chevron on the right side of the card
export const AdminActionSection = styled.div`
  display: flex;
  align-items: center;
  gap: 48px;
  flex-shrink: 0;

  @media (max-width: 600px) {
    width: 100%;
    justify-content: space-between;
    gap: 12px;
  }
`;

// shared styling for the approve and deny request buttons
const ActionButton = styled.button`
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;

  padding: 4px 12px;
  border-radius: 8px;

  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  line-height: 20px;
  letter-spacing: -0.22px;

  white-space: nowrap;
  cursor: pointer;
  /* makes border color change smoothly rather than abruptly */
  transition: border-color 0.15s ease;

  svg {
    width: 11px;
    height: 11px;
    flex-shrink: 0;
  }

  &:focus-visible {
    outline: 2px solid ${COLORS.accent};
    outline-offset: 2px;
  }
`;

// blue approve request button
export const ApproveButton = styled(ActionButton)`
  color: ${COLORS.badgeApprovedText};
  background-color: ${COLORS.badgeApprovedFill};
  border: 1px solid ${COLORS.badgeApprovedBorder};

  &:hover {
    border-color: ${COLORS.badgeApprovedText};
  }
`;

// pink deny request button
export const DenyButton = styled(ActionButton)`
  color: ${COLORS.badgeDeniedText};
  background-color: ${COLORS.badgeDeniedFill};
  border: 1px solid ${COLORS.badgeDeniedBorder};

  &:hover {
    border-color: ${COLORS.badgeDeniedText};
  }
`;

// opens the reservation details panel
export const ChevronButton = styled.button`
  display: flex;
  justify-content: center;
  align-items: center;

  padding: 0;
  border: none;
  background: transparent;
  color: ${COLORS.heading};

  cursor: pointer;

  svg {
    width: 5.778px;
    height: 10px;
  }

  &:focus-visible {
    outline: 2px solid ${COLORS.accent};
    outline-offset: 2px;
  }
`;

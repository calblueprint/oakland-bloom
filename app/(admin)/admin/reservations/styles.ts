"use client";

import styled from "styled-components";
import { DETAILS_BREAKPOINT } from "@/components/ReservationDetails/styles";
import COLORS from "@/styles/colors";
import { PAGE_MAX_WIDTH } from "@/styles/containers";

// outer container for the admin reservation page. AppShell's Content already
// pads the page, so like the other admin pages this only adds room on top and
// fills the width beside the sidebar
export const PageContainer = styled.main`
  display: flex;
  flex-direction: column;

  width: 100%;
  max-width: ${PAGE_MAX_WIDTH};
  padding-top: 1rem;
  box-sizing: border-box;

  background-color: ${COLORS.white};
`;

// groups the header and reservation section
export const ListColumn = styled.div`
  display: flex;
  flex-direction: column;
  gap: 32px;

  width: 100%;
  min-width: 0;
`;

// groups the page title and subtitle
export const Header = styled.header`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
`;

export const PageTitle = styled.h1`
  color: ${COLORS.ink};
  font-size: 30px;
  font-weight: 500;
  line-height: 24px;
  letter-spacing: -0.3px;

  margin: 0;
`;

export const PageSubtitle = styled.p`
  color: #707070;
  font-size: 16px;
  font-weight: 400;
  line-height: 24px;

  margin: 0;
`;

// groups the tabs and reservation cards
export const ReservationSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
`;

// horizontal row containing the three status tabs
export const TabContainer = styled.div`
  display: flex;
  width: 100%;
  border-bottom: 1px solid ${COLORS.tabDivider};
`;

// controls the appearance of active and inactive tabs
export const TabButton = styled.button<{ $active: boolean }>`
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;

  padding: 16px 24px;

  background: transparent;
  border: none;
  border-bottom: 1px solid
    ${({ $active }) => ($active ? COLORS.accent : "transparent")};

  color: ${({ $active }) => ($active ? COLORS.ink : "#8A8A8A")};

  font-family: inherit;
  font-size: 15px;
  font-weight: 500;
  line-height: 20px;

  cursor: pointer;
`;

// vertical list of admin reservation cards
export const AdminReservationList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
`;

// controls the layout depending on whether a reservation is selected
export const Layout = styled.div<{ $withDetails: boolean }>`
  display: grid;

  grid-template-columns: ${({ $withDetails }) =>
    $withDetails ? "minmax(0, 1fr) 251px" : "minmax(0, 1fr)"};

  gap: 32px;
  align-items: start;

  width: 100%;

  @media (max-width: ${DETAILS_BREAKPOINT}) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

// message displayed when there are no reservations in the selected tab
export const EmptyState = styled.p`
  width: 100%;
  padding: 32px 0;
  margin: 0;

  color: ${COLORS.heading};
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  text-align: center;
`;

// shown while an approve or deny is being saved
export const StatusNotice = styled.p`
  margin: 0;

  color: ${COLORS.heading};
  font-size: 14px;
  line-height: 20px;
`;

// shown when an approve or deny couldn't be saved
export const StatusError = styled.p`
  margin: 0;
  padding: 12px 16px;

  border: 1px solid ${COLORS.errorBorder};
  border-radius: 8px;
  background-color: ${COLORS.errorFill};

  color: ${COLORS.errorText};
  font-size: 14px;
  line-height: 20px;
`;

"use client";

import styled from "styled-components";
import {
  ApproveButton,
  DenyButton,
} from "@/components/AdminReservationCard/styles";
import { Divider, Panel } from "@/components/ReservationDetails/styles";
import COLORS from "@/styles/colors";

// extends the existing chef-facing details panel
export const AdminPanel = styled(Panel)`
  gap: 8px;
  box-sizing: border-box;
`;

// groups the reservation information, amenities, and contact sections
export const DetailsContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
`;

// extends the existing divider to match the admin Figma design
export const AdminDivider = styled(Divider)`
  border-radius: 1px;
`;

// extends the existing approve button for the details panel
export const PanelApproveButton = styled(ApproveButton)`
  width: 100%;
  height: 37px;
  padding: 0 16px;
  gap: 10px;

  font-size: 12px;
  font-weight: 500;
  line-height: 20px;
  letter-spacing: normal;

  &:hover {
    border-color: ${COLORS.badgeApprovedText};
  }
`;

// extends the existing deny button for the details panel
export const PanelDenyButton = styled(DenyButton)`
  width: 100%;
  height: 37px;
  padding: 0 16px;
  gap: 10px;

  font-size: 12px;
  font-weight: 500;
  line-height: 20px;
  letter-spacing: normal;

  &:hover {
    border-color: ${COLORS.badgeDeniedText};
  }
`;

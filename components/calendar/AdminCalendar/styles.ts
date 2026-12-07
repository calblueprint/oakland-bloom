"use client";

import styled from "styled-components";
import COLORS from "@/styles/colors";
import { DateLine, DetailsPanel, PanelHeader } from "../ReservationForm/styles";

export const AdminDetails = styled(DetailsPanel)`
  ${PanelHeader} {
    align-items: start;
    margin: 0;
  }

  ${DateLine} > :first-child {
    flex-shrink: 0;
  }

  a {
    min-width: 0;
    color: ${COLORS.heading};
    text-decoration: none;
    overflow-wrap: anywhere;

    &:hover {
      text-decoration: underline;
    }
  }
`;

export const DetailHeading = styled.h2`
  && {
    font-weight: 500;
  }
`;

export const DetailLabel = styled.p`
  color: ${COLORS.heading};
  font-size: 8px;
  font-weight: 600;
  line-height: 16px;
  letter-spacing: 0.56px;
  text-transform: uppercase;
`;

export const DetailSection = styled.section`
  display: grid;
  gap: 8px;
  padding-top: 12px;
  border-top: 0.5px solid ${COLORS.divider};
`;

export const ConflictNotice = styled.section`
  display: grid;
  gap: 8px;
  padding: 12px;
  border: 1px solid ${COLORS.accentSoftPressed};
  border-radius: 10px;
  background: #fdf5f2;
  font-size: 12px;

  p,
  ul {
    margin: 0;
  }

  button {
    justify-self: start;
    padding: 0;
    background: none;
    border: 0;
    color: #a5493d;
    text-align: left;
    text-decoration: underline;
  }
`;

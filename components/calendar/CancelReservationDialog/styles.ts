"use client";

import styled from "styled-components";
import COLORS from "@/styles/colors";

// the confirm step before cancelling a reservation. there's no Figma frame for
// it, so it reuses the reservation panel's button sizes (Figma 910:6256):
// 37px tall, 8px radius, 12px medium text

export const DialogBody = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(320px, 80vw);
  padding: 12px;

  h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 500;
    line-height: 24px;
    color: ${COLORS.ink};
  }

  p {
    margin: 0 0 8px;
    font-size: 12px;
    line-height: 20px;
    color: ${COLORS.heading};
  }
`;

export const DialogActions = styled.div`
  display: flex;
  gap: 8px;
`;

// "&&" outranks the shared ".dialog button" rule in week.module.css, which
// would otherwise make these display: block with 8px padding
const dialogButton = `
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 37px;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`;

export const KeepButton = styled.button`
  && {
    ${dialogButton}
    border: 1px solid ${COLORS.heading};
    background: ${COLORS.white};
    color: ${COLORS.ink};
  }

  &&:hover:not(:disabled) {
    background: ${COLORS.buttonFill};
  }
`;

export const ConfirmCancelButton = styled.button`
  && {
    ${dialogButton}
    border: 1px solid ${COLORS.accent};
    background: ${COLORS.accent};
    color: ${COLORS.white};
  }

  &&:hover:not(:disabled) {
    border-color: ${COLORS.accentHover};
    background: ${COLORS.accentHover};
  }
`;

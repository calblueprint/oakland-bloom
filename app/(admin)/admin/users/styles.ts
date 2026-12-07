"use client";

import styled from "styled-components";
import COLORS from "@/styles/colors";
import { Card, CardName, List, Page } from "../accounts/styles";

export const UsersPage = styled(Page)`
  flex-direction: column;
  width: 100%;
  padding-bottom: 1.5rem;
`;

export const UserCardContainer = styled(Card)`
  box-sizing: border-box;
  width: 100%;
`;

export const UserName = styled(CardName)`
  margin-bottom: 0;
`;

export const DeleteButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  flex-shrink: 0;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 0.375rem;
  background: transparent;
  cursor: pointer;
  transition: border-color 0.15s ease;

  &:hover {
    border-color: ${COLORS.heading};
  }

  &:focus-visible {
    outline: 2px solid ${COLORS.accent};
    outline-offset: 2px;
  }
`;

export const UsersList = styled(List)`
  width: 100%;
`;

export const DeleteDialog = styled.dialog`
  width: min(400px, calc(100% - 32px));
  box-sizing: border-box;
  margin: auto;
  padding: 24px;
  border: 1px solid ${COLORS.divider};
  border-radius: 12px;
  background: ${COLORS.white};
  color: ${COLORS.ink};
  font-family: inherit;

  &::backdrop {
    background: rgba(32, 32, 30, 0.32);
  }
`;

export const DialogTitle = styled.h2`
  margin: 0;
  font-size: 18px;
  font-weight: 500;
  line-height: 24px;
`;

export const DialogDescription = styled.p`
  margin: 16px 0;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  color: ${COLORS.heading};
`;

export const DialogActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
`;

const DialogButton = styled.button`
  padding: 8px 16px;
  border: 1px solid;
  border-radius: 8px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 20px;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid ${COLORS.accent};
    outline-offset: 2px;
  }
`;

export const CancelDialogButton = styled(DialogButton)`
  background: ${COLORS.white};
  border-color: ${COLORS.divider};
  color: ${COLORS.ink};
`;

export const ConfirmDeleteButton = styled(DialogButton)`
  background: ${COLORS.accent};
  border-color: ${COLORS.accent};
  color: ${COLORS.white};

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
`;

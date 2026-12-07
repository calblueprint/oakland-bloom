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

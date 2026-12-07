"use client";

import styled, { css } from "styled-components";
import { SIDEBAR_BREAKPOINT } from "@/components/Sidebar/styles";
import COLORS from "@/styles/colors";
import { PAGE_MAX_WIDTH } from "@/styles/containers";

// Figma: 1378-7712. the same header and card sizes as /admin/accounts,
// filling the width beside the sidebar

const small = css`
  font-size: 0.75rem;
  line-height: 1.25rem;
`;

// AppShell's Content already pads the page; this adds the design's spacing
export const Page = styled.main`
  display: flex;
  flex-direction: column;
  gap: 2rem;
  max-width: ${PAGE_MAX_WIDTH};
  padding-top: 1rem;
  color: ${COLORS.ink};
`;

export const Header = styled.header`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding-top: 1.5rem;
`;

export const Title = styled.h1`
  margin: 0;
  font-size: 1.875rem;
  font-weight: 500;
  line-height: 1.5rem;
  letter-spacing: -0.01875rem;
`;

export const Subtitle = styled.p`
  margin: 0;
  font-size: 1rem;
  line-height: 1.5rem;
  color: ${COLORS.heading};
`;

export const EmptyState = styled.p`
  margin: 0;
  padding: 2rem;
  border: 1px dashed ${COLORS.divider};
  border-radius: 0.625rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: ${COLORS.heading};
  text-align: center;
`;

export const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const Card = styled.li`
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 5.875rem;
  padding: 1rem 2rem;
  border: 1px solid ${COLORS.divider};
  border-radius: 0.625rem;
  background: ${COLORS.white};

  @media (max-width: ${SIDEBAR_BREAKPOINT}) {
    padding: 1rem 1.25rem;
  }
`;

const cardLine = css`
  margin: 0;
  ${small}
  overflow-wrap: anywhere;
`;

export const CardName = styled.p`
  ${cardLine}
  margin-bottom: 0.125rem;
  font-size: 0.875rem;
  font-weight: 600;
`;

export const CardEmail = styled.a`
  ${cardLine}
  color: ${COLORS.heading};
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid ${COLORS.accent};
    outline-offset: 2px;
  }
`;

export const CardRole = styled.p`
  ${cardLine}
  color: ${COLORS.muted};
`;

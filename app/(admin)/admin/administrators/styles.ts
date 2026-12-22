"use client";

import styled, { css } from "styled-components";
import { SIDEBAR_BREAKPOINT } from "@/components/Sidebar/styles";
import COLORS from "@/styles/colors";

// Figma: list 1373-7230, invite row 1373-7450, pending invite 1373-7577. the
// same header and card sizes as /admin/users

const focusRing = css`
  &:focus-visible {
    outline: 2px solid ${COLORS.accent};
    outline-offset: 2px;
  }
`;

const small = css`
  font-size: 0.75rem;
  line-height: 1.25rem;
`;

const cardHeading = css`
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.25rem;
`;

export const VisuallyHidden = styled.p`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;

// AppShell's Content already pads the page; this adds the design's spacing
export const Page = styled.main`
  display: flex;
  flex-direction: column;
  gap: 2rem;
  max-width: 60rem;
  /* centered in the space beside the sidebar on wide screens */
  margin: 0 auto;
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

  /* the title wraps on phones, where 24px lines would touch */
  @media (max-width: ${SIDEBAR_BREAKPOINT}) {
    line-height: 2.25rem;
  }
`;

export const HeaderRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
`;

export const Subtitle = styled.p`
  margin: 0;
  font-size: 1rem;
  line-height: 1.5rem;
  color: ${COLORS.heading};
`;

const accentButton = css`
  background: ${COLORS.accent};
  font: inherit;
  ${small}
  font-weight: 500;
  color: ${COLORS.white};
  white-space: nowrap;
  cursor: pointer;
  ${focusRing}

  &:hover:not(:disabled) {
    border-color: ${COLORS.accentHover};
    background: ${COLORS.accentHover};
  }

  &:disabled {
    cursor: progress;
    opacity: 0.6;
  }
`;

export const InviteButton = styled.button`
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.5rem 1rem;
  border: 1px solid ${COLORS.accent};
  border-radius: 1.125rem;
  ${accentButton}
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
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: 5.875rem;
  padding: 1rem 2rem;
  border: 1px solid ${COLORS.divider};
  border-radius: 0.625rem;
  background: ${COLORS.white};

  @media (max-width: ${SIDEBAR_BREAKPOINT}) {
    padding: 1rem 1.25rem;
  }
`;

export const CardInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
`;

export const CardName = styled.p`
  margin: 0;
  ${cardHeading}
  overflow-wrap: anywhere;
`;

export const CardRole = styled.p`
  margin: 0;
  ${small}
  color: ${COLORS.muted};
`;

export const PendingText = styled.p`
  min-width: 0;
  margin: 0;
  ${cardHeading}
  overflow-wrap: anywhere;
`;

export const PendingEmail = styled.span`
  color: ${COLORS.muted};
`;

export const IconButton = styled.button`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  padding: 0;
  border: none;
  border-radius: 0.375rem;
  background: none;
  cursor: pointer;
  ${focusRing}

  &:hover:not(:disabled) {
    background: ${COLORS.buttonFill};
  }

  &:disabled {
    cursor: progress;
    opacity: 0.6;
  }
`;

// keeps the text column the same width on the card with no trash button
export const IconSpace = styled.span`
  flex-shrink: 0;
  width: 1.5rem;
  height: 1.5rem;
`;

// invite row

export const InviteForm = styled.form`
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-width: 0;
`;

export const EmailField = styled.div`
  display: flex;
  flex: 1 1 12rem;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
  min-width: 0;
`;

export const EmailInput = styled.input`
  width: 20rem;
  max-width: 100%;
  padding: 0;
  border: none;
  border-bottom: 1px solid ${COLORS.heading};
  border-radius: 0;
  background: none;
  font: inherit;
  ${cardHeading}
  color: ${COLORS.ink};

  /* the design underlines just the text, so grow with what's typed */
  @supports (field-sizing: content) {
    field-sizing: content;
    width: auto;
  }

  &::placeholder {
    color: ${COLORS.muted};
    opacity: 1;
  }

  /* a thicker underline instead of a ring, which would box in the text */
  &:focus-visible {
    outline: none;
    border-color: ${COLORS.ink};
    box-shadow: 0 1px 0 ${COLORS.ink};
  }

  &[aria-invalid="true"] {
    border-color: ${COLORS.error};
    box-shadow: 0 1px 0 ${COLORS.error};
  }

  &:disabled {
    cursor: progress;
    opacity: 0.6;
  }
`;

export const ErrorText = styled.p`
  margin: 0;
  ${small}
  color: ${COLORS.error};
  overflow-wrap: anywhere;
`;

export const InviteActions = styled.div`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 1rem;
`;

export const SendButton = styled.button`
  padding: 0.25rem 0.5rem;
  border: none;
  border-radius: 0.75rem;
  ${accentButton}
`;

// remove dialog: the same frame as the calendar's dialogs

export const Dialog = styled.dialog`
  max-width: min(25rem, 90vw);
  max-height: 80dvh;
  margin: auto;
  padding: 0.625rem 0.75rem;
  overflow: auto;
  border: 1px solid ${COLORS.divider};
  border-radius: 0.5625rem;
  background: ${COLORS.white};
  color: ${COLORS.ink};
  box-shadow: 0 4px 18px ${COLORS.calendarShadow};

  h2 {
    overflow-wrap: anywhere;
  }

  button {
    font-family: inherit;
    ${focusRing}
  }
`;

// "&&" outranks the shared dialog body's grey paragraphs
export const DialogError = styled(ErrorText)`
  && {
    margin-bottom: 0.5rem;
    color: ${COLORS.error};
  }
`;

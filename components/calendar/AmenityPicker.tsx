"use client";

import type { Amenity } from "@/lib/bookingRequest";
import type { RefObject } from "react";
import { useRef } from "react";
import styled from "styled-components";
import { AMENITIES } from "@/lib/bookingRequest";
import COLORS from "@/styles/colors";
import { AmenityChip } from "./AmenityChip/AmenityChip";
import { CalendarIcon } from "./CalendarIcon/CalendarIcon";

const AmenityDropdown = styled.details`
  position: relative;
  font-size: 12px;

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    list-style: none;
    padding: 8px 16px;
    min-height: 38px;
    min-width: 123px;
    border: 1px solid ${COLORS.divider};
    border-radius: 18px;
    background: ${COLORS.white};
    color: ${COLORS.heading};
    font-weight: 500;

    img {
      transform: rotate(-90deg);
    }
  }
  &[open] summary img {
    transform: rotate(90deg);
  }
  summary::-webkit-details-marker {
    display: none;
  }
  fieldset {
    position: absolute;
    z-index: 20;
    left: 0;
    top: calc(100% + 8px);
    min-width: 235px;
    padding: 16px;
    border: 1px solid ${COLORS.divider};
    border-radius: 12px;
    background: ${COLORS.white};
    box-shadow: 0 8px 28px ${COLORS.calendarShadow};
  }
  legend {
    padding: 0 4px;
    color: ${COLORS.heading};
  }
  label {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 0;
    cursor: pointer;
  }
  input {
    width: 16px;
    height: 16px;
    accent-color: ${COLORS.calendarGreen};
  }
`;

const AmenityPickerActions = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-top: 12px;

  button {
    padding: 6px 12px;
    border: 1px solid ${COLORS.divider};
    border-radius: 8px;
    background: ${COLORS.white};
    font-size: 12px;
  }
  button:last-child {
    background: ${COLORS.accent};
    color: ${COLORS.white};
    border-color: ${COLORS.accent};
  }
`;

const SelectedAmenities = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;

  &:empty {
    display: none;
  }
`;

export function AmenityPicker({
  amenities,
  onChange,
  disabled = false,
  dropdownRef,
  chef = false,
}: {
  amenities: Amenity[];
  onChange: (amenities: Amenity[]) => void;
  disabled?: boolean;
  chef?: boolean;
  dropdownRef?: RefObject<HTMLDetailsElement | null>;
}) {
  const ownRef = useRef<HTMLDetailsElement>(null);
  const ref = dropdownRef ?? ownRef;
  const closePicker = () => {
    if (!ref.current) return;
    ref.current.open = false;
    ref.current.querySelector("summary")?.focus();
  };

  return (
    <AmenityDropdown
      ref={ref}
      onKeyDown={event => {
        if (event.key === "Escape") closePicker();
      }}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }}
    >
      <summary
        style={
          chef
            ? { background: COLORS.accent, color: "white", border: 0 }
            : undefined
        }
      >
        {chef ? (
          "+ Book amenities"
        ) : (
          <>
            Amenities <CalendarIcon name="chevron" />
          </>
        )}
      </summary>
      {/* focusable so clicking a label's text keeps focus inside the
          dropdown; otherwise onBlur above closes it before the click lands */}
      <fieldset disabled={disabled} tabIndex={-1}>
        <legend>Select amenities</legend>
        {AMENITIES.map(({ value, label }) => (
          <label key={value}>
            <input
              type="checkbox"
              checked={amenities.includes(value)}
              onChange={event =>
                onChange(
                  event.target.checked
                    ? [...amenities, value]
                    : amenities.filter(item => item !== value),
                )
              }
            />
            {label}
          </label>
        ))}
        <AmenityPickerActions>
          <button
            type="button"
            onClick={() =>
              onChange(
                amenities.length === AMENITIES.length
                  ? []
                  : AMENITIES.map(item => item.value),
              )
            }
          >
            {amenities.length === AMENITIES.length ? "Clear all" : "Select all"}
          </button>
          <button type="button" onClick={closePicker}>
            Done
          </button>
        </AmenityPickerActions>
      </fieldset>
    </AmenityDropdown>
  );
}

export function AmenitySelection({
  amenities,
  onRemove,
}: {
  amenities: Amenity[];
  onRemove?: (amenity: Amenity) => void;
}) {
  return (
    <SelectedAmenities>
      {amenities.map(amenity => (
        <AmenityChip
          key={amenity}
          amenity={amenity}
          onRemove={onRemove ? () => onRemove(amenity) : undefined}
        />
      ))}
    </SelectedAmenities>
  );
}

import { amenityLabel } from "@/lib/bookingRequest";
import {
  calendarDateRangeLabel,
  calendarTimeRangeLabel,
} from "@/lib/calendarTime";
import COLORS from "@/styles/colors";

type ReservationDecision = {
  decision: "approved" | "denied";
  chefName: string;
  title: string;
  start_time: string;
  end_time: string;
  amenities: string[];
  numPeople: number;
  reservationsUrl: string | null;
};

// the email a chef gets when an admin approves or denies their request
export function reservationDecisionEmail(reservation: ReservationDecision) {
  const { decision, reservationsUrl } = reservation;
  const approved = decision === "approved";
  // names and titles are typed by chefs. a line break in a subject could
  // start a new mail header
  const title = oneLine(reservation.title);
  const name = oneLine(reservation.chefName);

  const subject = approved
    ? `Your reservation is approved: ${title}`
    : `Your reservation wasn't approved: ${title}`;
  const greeting = name ? `Hi ${name},` : "Hi,";
  const message = approved
    ? "Your kitchen reservation request has been approved."
    : "Your kitchen reservation request wasn't approved. You're welcome to request another time.";
  const details = [
    ["Reservation", title],
    [
      "Date",
      calendarDateRangeLabel(reservation.start_time, reservation.end_time),
    ],
    [
      "Time",
      `${calendarTimeRangeLabel(reservation.start_time, reservation.end_time)} (Pacific Time)`,
    ],
    ["Amenities", reservation.amenities.map(amenityLabel).join(", ")],
    ["People", String(reservation.numPeople)],
  ];

  const text = [
    greeting,
    message,
    details.map(([label, value]) => `${label}: ${value}`).join("\n"),
    ...(reservationsUrl ? [`View your reservation: ${reservationsUrl}`] : []),
    "Oakland Bloom",
  ].join("\n\n");

  // email clients drop stylesheets, so every style is inline
  const rows = details
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 16px 4px 0;color:${COLORS.heading};vertical-align:top">${label}</td><td style="padding:4px 0">${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  const link = reservationsUrl
    ? `<p style="margin:24px 0"><a href="${escapeHtml(reservationsUrl)}" style="color:${COLORS.calendarGreen}">View your reservation</a></p>`
    : "";
  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:24px;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:${COLORS.text};background:${COLORS.white}"><p>${escapeHtml(greeting)}</p><p>${message}</p><table role="presentation" style="border-collapse:collapse;font-size:16px">${rows}</table>${link}<p>Oakland Bloom</p></body></html>`;

  return { subject, html, text };
}

function oneLine(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

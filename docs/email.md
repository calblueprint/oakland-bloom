# Email

Two systems send email, both through Brevo:

| Email                                 | Sent by              | Set up in                           |
| ------------------------------------- | -------------------- | ----------------------------------- |
| Sign-up, admin invite, password reset | Supabase Auth (SMTP) | Supabase dashboard, Authentication  |
| Reservation approved or denied        | This app (Brevo API) | Environment variables, `lib/email/` |

## Reservation emails

Set these in your local env file and in Vercel, then restart or redeploy:

- `BREVO_API_KEY`: from Brevo, SMTP & API, API Keys. Starts with `xkeysib-`.
  This is not the SMTP key that Supabase uses.
- `BREVO_SENDER_EMAIL`: a verified sender in Brevo.
- `BREVO_SENDER_NAME`: optional, defaults to `Oakland Bloom`.

The chef is emailed when an admin approves or denies a **pending** request from
the Reservations page or the calendar, including requests denied while resolving
a conflict. Cancelling, editing and booking on a chef's behalf don't send
anything.

Emails go out after the decision is saved. If one fails, the decision stands and
the failure is logged with the booking id. It isn't retried.

If every send fails with a 401, check the key, then check whether Brevo's
authorised IPs setting is on. Vercel's addresses change, so it blocks them.

## Supabase redirect URLs

Authentication, URL Configuration needs all three for every place the app runs:

- `<origin>/auth/callback`
- `<origin>/accept-invite`
- `<origin>/reset-password`

# Export active-user emails for billing cross-check

Yes, this is possible. I can produce a downloadable CSV in this chat.

## What the export will contain

One row per user who signed in during the last 30 days (595 users, all have an email on file):

- Email
- Display name (from the profile record, where present)
- Account created date
- Last sign-in date
- Membership tier / role (from the roles record, where present)

Sorted by last sign-in, most recent first.

## Delivery

The file is written as a CSV artifact you can preview and download directly from this chat. CSV opens cleanly in Excel and Google Sheets, which is what you want for diffing against your payment records.

## Notes

- This is a read-only export. Nothing in the app or database changes.
- "Active" here means signed in at least once in the last 30 days. If you'd rather define it as "took an action" (created a prompt, image, chat, campaign, etc.), say so and I'll build the list from activity instead — that number will be lower.
- The file contains personal data (emails); treat the download accordingly.

## Technical detail

Query joins `auth.users` against `profiles` and `user_roles` on user id, filtered on `last_sign_in_at >= now() - interval '30 days'`, exported to `/mnt/documents/revven_active_users_30d.csv`.

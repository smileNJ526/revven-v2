# Grant Elite (Pro) access to ceasar@aiforbusiness.com

## Current state

The account `ceasar@aiforbusiness.com` (user `031f70e8-…dd79`) exists and currently holds only the base `user` role, with no subscription record. That means Pro-only tools (Perfect Hire, voice input, and the rest of the tier-gated features) are hidden for this account.

## Change

Add the `elite_member` role to this account so it is treated as Pro everywhere in the app.

- Insert a row into the roles table pairing this user with `elite_member`.
- Leave the existing `user` role in place (roles are additive).
- No change to the base `user` role, no subscription/billing record created — this is a manual grant, the same way admin-granted access already works.

## Effect

`is_elite` becomes true on the profile view the app reads, so Pro-gated pages and features unlock on the next page load. The knowledge-base auto-provision trigger that runs on role grant will also create the default knowledge base if one is missing.

## Technical notes

- Table: `public.user_roles`, values `(user_id, 'elite_member')`, with conflict on `(user_id, role)` ignored so re-running is safe.
- Tier is read through `profiles_with_roles` → `useUserProfile()` → `is_elite`.
- No schema change and no code change required.

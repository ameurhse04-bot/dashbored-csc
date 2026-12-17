# Project memory

## Product intent & audience

- Internal ops app (French-language) for managing fire-safety resources; includes an "État des moyens" section with a "Les Skids" page for managing water/foam bottles on skids across ramps.
- Users have roles: chef and technicien can edit; chef_service is read-only. Role handling is enforced in the UI.

## Brand personality & voice

- Practical, operational tooling; UI copy in French (labels like "Normal : X · Actuel : Y", "Reconnecter", "Enregistrer").

## Visual design & UX direction

- Skid cards show per-ramp (Principale / Réserve), per-bottle-type single lines with inline [−]/[+] buttons; instant updates, no save button or confirmation popups.
- Status color coding: green = Actuel = Normal, amber = Actuel < Normal, red = Actuel = 0; per-ramp bar mirrors the color.
- Disconnected bottles shown as "N déconnectée(s)" with a Reconnecter action; [+] capped at Normal, [−] floored at 0, buttons gray out at limits.
- Decrementing opens a reason dialog (fuite, vidange, déconnexion, contrôle, autre + free text); "Déconnexion" disconnects instead of removing; "Autre" requires free text.
- Every change writes a journal entry (skid, rampe, ancien → nouveau, motif, utilisateur, heure) synced in real time.
- Mobile layout stacks ramps and buttons vertically.
- Legacy multi-step edit form for skid bottles was removed in favor of the inline card UI.

## Decisions, constraints & rationale

- Framework: Vite + React, single-file inline script style; uses Bun as package manager (npm fails on corrupted `bun.lock` — use Bun for installs).
- Test suite: 31 tests passing; production build verified.
- A modal block was refactored into `#skOutModal` with dedicated reason-dialog functions; old block replaced (previously lines 3430–3483) plus a small test stub and appended CSS.
- A stale reference check + syntax check are part of the edit workflow; edits applied bottom-to-top to keep line numbers valid.

## Open questions & assumptions

- Bottle-type definitions and "Normal" targets per ramp assumed fixed in config; source of truth not yet confirmed.
- No authentication requirements noted so far; no secrets stored.
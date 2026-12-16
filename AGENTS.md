<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- The cinematic login and SCADA dashboard stay separate; authenticate through server-only functions and return SCADA HTML only after encrypted-session verification so credentials and protected content never ship to logged-out browsers.
- SCADA session cookie uses SameSite=None + Secure + Partitioned: the Lovable preview runs the app in a cross-site iframe, where a Lax cookie is dropped and login loops back to `/`.
- SCADA srcdoc messages must target the same-origin parent's location.origin, not the iframe's location.origin, which is "null"; after server logout, replace the document to discard protected route data.
- SCADA availability summaries and equipment detail dialogs share kpiRange and itemMetrics; one period and interval calculation prevents inconsistent rates between views.
- HSE trend buckets use the same range-aware KPI engine as summary cards and never join missing values; select one unit per curve to avoid misleading scales.
- Skid entry actions preview inventory changes, validate integer quantities against installed capacity, and log only on confirmation; Autre activité never changes cylinder counts.

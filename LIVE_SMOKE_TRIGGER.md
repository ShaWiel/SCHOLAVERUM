# SCHOLAVERUM R324 — Study Ahead live release (2027-01-02)

- Application version: `r324-study-sector-intelligence`
- Approved application commit: `4d46768ad83673ed9fb0ac096e7ec51169d6bfb9`
- Render deployment: `dep-dcsfncqjnfac73bkiksg` (live, exact commit and release startup logs verified)
- URL: https://scholark-app-shawiel.onrender.com
- Main CI: 53303302770 success; Release Gate: 53303302616 success; CodeQL: 53303302620 success.
- Detailed field profiles, opt-in public sector research, notable sector examples, branch/sub-branch advantages and disadvantages, safe legacy/saved track reopening, and new asset cache key.
- Supabase production `study_ahead.data` is JSONB, RLS is enabled, own-row policy is enforced and anonymous SELECT is not granted; no migration or billing changes. Online provider results are not independently fact-checked.
- This document-only change triggers separate live validation and does not rebuild the app.

---

# SCHOLAVERUM R323 — live deployment verification (2027-01-02)

- Approved application commit: `6f49e80da0cfc9dbf4bcc97ac1905d55793fb3f9`
- Render deployment: `dep-dcsfdfvb9u1s73da9csg` (live, exact commit verified)
- URL: https://scholark-app-shawiel.onrender.com
- Main CI: 53300799648 success; Release Gate: 53300799617 success; CodeQL: 53300799615 success.
- Restore the 70-message ARKI and AI Tutor context, retaining the 96k character budget and account isolation.
- No database migrations, payment settings, new providers or changes to launch-frozen features.
- This documentation-only commit requests the production browser and API smoke checks; it does not rebuild Render.

---

# SCHOLAVERUM r305 — live deployment verification

- Application release: `r305-cinematic-worlds-reimagined`
- Approved Render app commit: `8e9fcc43682ed876ef5be6d13ddb94a842b0b29a`
- Render production service: `scholark-web`
- Render deployment: `dep-dbildjmtlv9c73b2b9k0` (live)
- Public URL: https://scholark-app-shawiel.onrender.com
- Production logs confirmed release r305 and Supabase credit health self-test PASS (HTTP 200).
- Full PR CI, CodeQL and merged production Release Gate all succeeded on their respective exact commits.
- Supabase project is ACTIVE_HEALTHY; no SQL migration or Edge Function change required for frontend-only cinematic work.
- No changes to the official logo, Paddle sandbox or Connect Coming Soon controls.
- This document-only `[live-smoke]` commit requests post-deploy browser + API production validation without rebuilding or redeploying the application binary.

---

# SCHOLAVERUM r304 — production live verification (2026-10-30)

- Render application commit: `a23547d57065d11cbb21743d6244c81bd2190106`
- Render deployment: `dep-dbig8m942hec73f3s1qg`
- Production service: `scholark-web`; manual deploy, Auto Deploy off
- Live URL: https://scholark-app-shawiel.onrender.com
- Release: `r304-cinematic-depth-stability`
- Standard GitHub CI and CodeQL: successful on PR source SHA `62e96f83813229a9161fd428a60049ba6b63b061`.
- Production release gate: run `41125798675`, successful on deployed merge SHA.
- Render deploy: confirmed **live** and commit matches approved release.
- Postdeploy smoke: triggered by this documentation-only `[live-smoke]` commit.
- No Supabase schema migration, data mutation, Edge Function replacement or secret changes required for these public Canvas2D/CSS homepage refinements.
- Paddle remains Sandbox, Connect remains Coming Soon.
- The GitHub live-smoke trigger only changes this document, not the already deployed application binary.

---

# SCHOLAVERUM r278 production live validation

## Release identity
- Render app code commit: `e6760297626c36fc1dbd20d727ea6cb08219d9af`
- Render deployment ID: `dep-db9dku7btjjs73bb0ldg`
- Render production service: `scholark-web` (manual deploy)
- Production: https://scholark-app-shawiel.onrender.com
- Version: `r278-language-live-surface`
- Render: status **live**; version and 75-language registry confirmed in startup logs.

## Required production checks
- Standard CI on exact deployed commit: 38993796570 success.
- CodeQL on exact deployed commit: 38993796615 success.
- Release Gate on exact deployed commit: 38993796554 success.
- Deploy only after all three matched: completed.
- **Postdeploy live smoke:** trigger via this documentation-only `[live-smoke]` change.

## Localization release scope
- Translate changes on existing DOM text nodes and placeholders, ARIA labels, titles and image alt descriptions, not just newly mounted elements.
- Preserve last user-selected locale across homepage, workspace, Start, Pricing and Credit Store.
- Correct return to English after dynamic and RTL locale switching; Arabic has correct RTL direction.
- Increase visible feature coverage for all 75 registered locales and add offline copy for key ARKI/Tutor controls in six core translation languages.
- Desktop and mobile integration tests cover nl/fr/es/en, mocked Swahili translation provider, Arabic RTL and English restoration.
- Do not translate user-authored messages, password fields, code blocks, document editor contents or other protected private content.

## Production constraints
- Paddle still Sandbox. Do not alter trial policy, payment settings or subscriptions.
- Connect remains Coming Soon with browser-access API revoked.
- Runtime real-model credentials, authenticated conversations and real payment transactions are not proven by unauthenticated smoke alone.
- Dynamic translations beyond offline core locales may depend on translation provider availability; failure should not block navigation.

This documentation-only commit does not update the deployed Render application binary; it activates the separate live-resilience smoke workflow.

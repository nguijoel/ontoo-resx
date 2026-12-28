# RESX deliberate validation and immutable artifact reuse

Owner direction, 26 December 2026: begin with an empty automatic build/revalidation trigger list. Enroll future path triggers individually through normal control review. This change does not alter required approvals, configuration custody, database readiness or deployment health checks.

## Decisions

`bin/resx-validation-policy.json` contains `automaticValidationTriggers: []`. Therefore a source change does not automatically start application tests/builds or a Docker build. Explicit `workflow_dispatch` with `validate: true` and an exact `expected_sha` runs the existing mandatory application and image checks. Optional extra application/UI/regression suites are not added.

Cheap source/provenance controls and the existing feature feedback/authoring workflow remain active. The empty list applies to expensive application/image validation, not branch protection or approval rules. An unchanged candidate may use existing complete validation. When no matching proof exists and no explicit validation was selected, `RESX CI` fails closed with `EXPLICIT_VALIDATION_REQUIRED_NO_AUTOMATIC_TRIGGER`; it does not claim success or silently spend compute rebuilding.

An empty automatic-trigger list is separate from the evidence identity. The initial identity deliberately includes the complete tracked Git tree, CI workflow digest, Linux platform and Node version. New commit IDs with identical tree contents reuse evidence. A changed source, dependency, compiler setting, test or policy byte invalidates that evidence. Documentation-only changes retain the existing narrowly classified documentation path; other reductions in identity scope require separate review.

Protected runtime values are not read or recorded in this identity. RESX's preview browser API endpoint is already derived from `window.location`; its server runtime profile supplies configuration at startup. Runtime-only configuration changes reuse the image and require configuration/target health checks. Compiled Angular environment changes are tracked build inputs. Secret values are excluded from artifacts and evidence.

## Original validation and reuse

The original explicit validation preserves the current API unit tests, synthetic profile/TLS/process tests, API build, preview SPA build, isolated Linux image build/native-module qualification and exact required check name `RESX CI`. It produces one immutable Actions artifact named `resx-validated-<inputKey>` with exactly `validation.json` and `resx-image.tar`, retained three days.

Storage transport qualification is a separate opt-in `qualify_storage` action on an already completed reusable origin. Its failure cannot invalidate original mandatory application/image validation, and cannot enable native delivery. No URL/signature/token values enter its public metadata. NASM is installed only in the ephemeral application runner and Docker builder so the existing locked jpegtran dependency can compile if its binary service returns503.

Reuse independently reads the same-repository successful CI workflow run, current run attempt, original commit tree, immutable artifact metadata and all four mandatory original jobs. Failed, cancelled, missing, skipped or incomplete original jobs cannot qualify. It then verifies the exact receipt and Docker archive bytes. A missing/expired artifact requires explicit revalidation; no branch-name cache or alias-only run can serve as original proof. Reused runs do not upload another copy of the image archive.

PRE loads that same image and publishes it to GHCR without a Docker build or revision relabelling. Its existing seven-field release receipt still binds the current staging source/run and registry digest/image ID. Separate `artifactProvenance` binds the original validation source/tree/run/attempt/artifact/receipt/archive hashes. This provenance participates in the new release identity; changing it cannot borrow a prior intent. Legacy receipt-only and rollback identities remain unchanged.

## Native delivery boundary

The currently enrolled legacy PRE receiver rejects the new provenance field. Publication of source alone does not enable delivery. A separately reviewed Infrastructure composition must independently verify current staging/original full trees, the successful original workflow/jobs, the official artifact ZIP digest, exact inner receipt/archive hashes, immutable image revision/source/database-closure labels and current policy before accepting promotion. Caller booleans or arbitrary original-source overrides are forbidden. The existing lease, sequence, approvals, configuration/DB guards, durable evidence, health and retained rollback checks remain required.

Until that native composition is enrolled, the new release path must stop before SSH dispatch. PROD has no enrolled promotion workflow in this source; no production readiness or deployment is implied.

## Cost and recovery

The old ordinary content path repeated application/image validation four times, then rebuilt the PRE image: nine heavy jobs and five Docker builds. With one explicit original validation and identical subsequent content, the target is one application job plus one image qualification job, followed by small proof checks and a load/publish/deploy job with zero rebuild. These are configured counts, not measured savings; short-lived image artifact storage/download costs must also be measured. No paid hosted comparison runs are selected merely to demonstrate the refactor.

Restore the prior version-controlled CI/release workflows and client to recover the previous build-on-each-transition model. Preserve old artifacts/intents and native consumer compatibility during rollback; do not reinterpret unknown deployments or erase leases. No automatic database down migration or infrastructure/protection change is part of recovery.


## Temporary build/deploy-only operation — 27 December 2026

The owner explicitly directed suspension of all test runs until deployment is optimised. The two RESX validation/feedback workflows now skip their test-suite steps, and image packaging omits the synthetic native-module test. Existing job names are retained for check-contract compatibility; a successful application job in this mode establishes its build, not a passing test suite. Job summaries disclose the suspension.

Source route/diff controls, exact-source and artifact/digest verification, required check and human review bindings, configuration/database prerequisites, backups, release journalling and basic deployment health remain. The automatic validation trigger list stays empty. One explicit exact-source build produces the immutable image; unchanged DEV/STAGING promotion reuses it. No test outcome is fabricated and no branch protection, permission, credential or timeout is changed.

Restore the test steps and native-module test from preceding commit `aafa5b806d86e90277aa0e34990728f328d30237` after the deployment optimisation is accepted. This is a reversible RESX-only exception, not a platform-wide test policy.

# Project import settings

Feature: default import format, supported locales and filename detection.

Project settings persist across users and browsers. A null import format keeps extension detection; a configured default takes precedence and can be overridden per import. No selected supported locales means all known locales, preserving existing projects. Locale settings filter the shared project pickers, including import, export/push, fallback, translation/reference and add-locale pickers. The supported-locales configuration itself always offers the complete locale list. Existing translations/locales are never deleted. This is a UI gate only: API import/export/translation enforcement is deferred.

Filename matching examines the basename without its final extension, case-insensitively, with dot/underscore/hyphen boundaries. Regional codes normalize underscores/hyphens; a full regional match wins over its language prefix. A single distinct supported match preselects the existing destination selector; ambiguous/no-match leaves its selection unchanged. Regional-looking names never silently select a shorter base language. Manual selection overrides detection until another file is chosen. No new selector is added.

## Persistence and release prerequisite

Migration `addProjectImportSettings1798243200000` adds nullable `default_import_format` (varchar32), `supported_locales` (text containing a JSON array), `fallback_locale` (varchar32), and `default_export_format` (varchar32) columns on project. The latter two were already submitted by the UI but absent from the entity/API persistence at the integration baseline. Explicit column names keep MySQL, PostgreSQL and SQLite mappings aligned.

The assigned DBA/platform must inspect target schema and qualify/apply this additive migration before starting this application version. No existing database has been migrated by feature development. Synchronize/automatic migration/seeding remain disabled in isolated runtime profiles. If target columns already exist independently, reconcile the migration with actual schema/ledger before execution; do not blindly rerun or overwrite values.

Rollback: previous application ignores the additional nullable columns; retain them for data-preserving app rollback. Migration down explicitly removes all four settings columns and loses their values, so it requires a separate reviewed database rollback decision. No PROD release is authorised by the PRE handoff.

## Local validation

Preview SPA build; API TypeScript check; focused DTO validation and real TypeORM migration up/down on a disposable in-memory SQLite engine; Jasmine locale-policy cases; clean headless browser with mocked APIs for settings save, filename selection/manual override, locale filtering and desktop/mobile layout. No production credentials, live DB, S3 or CloudFront calls.

## Supported-locales chip selector (27 December 2026)

Project settings use reusable `LocaleMultiSelectComponent` (Angular forms ControlValueAccessor/Validator), composed with the existing ng-bootstrap dropdown. No Material/ng-select package or backend change is introduced. The export page retains its existing shared multiselect.

Explicit All locales emits `[]`. Specific locales emit original catalogue identifiers. Clearing/removing the final specific locale leaves the form invalid until a locale is selected or All locales is chosen, preventing an accidental switch to unrestricted access. This is UI validation, not server enforcement. Read-only and disabled forms cannot alter selections.

Search filters locally by language, region and normalized locale code; en-GB/en_GB are equivalent searches, with stored identifiers unchanged. Selected locales are excluded from results and rendered as removable wrapping chips. Adding leaves the dropdown open; arrows and Enter select from the search field, Escape closes, and native Tab navigation remains available. Above six chips, Show more/Show fewer controls expansion. Default import and supported-locale explanatory helper texts are removed as requested.

Local validation: preview SPA build and isolated headless Chrome with mocked APIs verified add/remove/clear, search, keyboard/Escape, dropdown persistence, empty-specific validation, All/specific persistence, collapse/expand and mobile width. No live API, DB, export/push or deployment was used.

## Defensive per-target migration (28 December 2026)

The migration class/timestamp and four-field contract are unchanged. `up` reads the connected target project-table metadata, checks every existing intended column BEFORE any DDL, preserves compatible existing fields/values, and adds only missing columns. Compatible means nullable varchar(32) for the three format/locale strings or nullable text for the JSON-array field, with no non-NULL default, generated expression, primary/unique constraint or array type. An incompatible definition or missing project table stops with a fixed safe column-name error. No narrowing, rewriting or dropping of existing columns occurs in up.

TypeORM migration history belongs to each connected target database; PRE completion does not mark PROD complete. The DBA-owned selected-only runner must inspect that target's schema and ledger first. An applied ledger row with incomplete/incompatible schema is a conflict to STOP and reconcile; TypeORM normally skips already-recorded migration classes, so up cannot detect that case on its own. Compatible out-of-band/partially present fields are preserved by up only after the operator's target-ledger review. A fully compatible schema with this migration pending requires explicit DBA ledger reconciliation/adoption rather than treating another database's receipt as authority. Earlier PRE execution/source receipts remain historical and must not be replayed or relabelled under this source revision.

The smallest migration-only entry remains a DBA-owned isolated Node process importing TypeORM and this exact compiled migration only, with explicit qualified target options, entities:[], synchronize:false, migrationsRun:false and migrations:[this class]. It initializes the connection, checks the selected target/ledger/schema and pending set, executes only this migration, verifies completion, and destroys the connection. Do not import Nest/main or generic config/dotenv defaults; main defaults migration and seeding to true if not explicitly disabled. There is no newly enrolled PROD connection, launcher or credential holder in this source change.

MariaDB DDL can implicitly commit. Failure can leave a subset of compatible columns added while the ledger is still pending; recovery must re-inspect the actual schema/ledger and use the retained operation/recovery process before any selected resumption. This guard does not authorize automatic retry or imply transactional rollback. Preserve additive columns for an old-app rollback. No automatic migration down is authorised; down drops all four fields and may remove previously existing settings, requiring a separate DBA decision.

Validation for this bounded correction is static source/diff review only, per owner no-test direction. No database, migration, regression suite, app start, seed or deployment was executed.

Before definition checks or DDL, case-folded name matching rejects noncanonical-case or ambiguous matches for any intended column. This prevents MySQL/MariaDB case-insensitive identifiers from being treated as missing by exact-name lookup. No columns are renamed automatically.

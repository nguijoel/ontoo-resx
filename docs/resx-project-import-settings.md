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

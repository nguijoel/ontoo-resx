import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class addProjectImportSettings1798243200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // TypeORM's ledger is per connected database. Existing PRE history must not
    // cause a different target to skip this migration. No application bootstrap.
    const table = await queryRunner.getTable('project');
    if (!table) throw new Error('Project import settings migration: project table is missing');
    const expected = [
      new TableColumn({ name: 'default_import_format', type: 'varchar', length: '32', isNullable: true }),
      new TableColumn({ name: 'supported_locales', type: 'text', isNullable: true }),
      new TableColumn({ name: 'fallback_locale', type: 'varchar', length: '32', isNullable: true }),
      new TableColumn({ name: 'default_export_format', type: 'varchar', length: '32', isNullable: true }),
    ];
    // MariaDB/MySQL identifiers are case-insensitive. Never mistake an existing
    // noncanonical column for a missing one and fail midway through adding fields.
    for (const column of expected) {
      const matches = table.columns.filter(existing => existing.name.toLowerCase() === column.name.toLowerCase());
      if (matches.length > 1 || (matches.length === 1 && matches[0].name !== column.name)) {
        throw new Error('Project import settings migration: noncanonical or ambiguous column ' + column.name);
      }
    }
    // Validate every existing definition before the first DDL operation. Do not
    // silently adopt incompatible out-of-band or partially applied changes.
    for (const column of expected) {
      const existing = table.findColumnByName(column.name);
      if (!existing) continue;
      const type = String(existing.type).toLowerCase();
      const compatibleType = column.type === 'varchar' ? ['varchar', 'character varying'].includes(type) : type === 'text';
      const defaultValue = existing.default;
      const nullDefault =
        defaultValue === undefined || defaultValue === null || (typeof defaultValue === 'string' && /^\(*\s*NULL\s*\)*$/i.test(defaultValue.trim()));
      if (
        !compatibleType ||
        (column.type === 'varchar' && existing.length !== '32') ||
        !existing.isNullable ||
        !nullDefault ||
        existing.isPrimary ||
        existing.isUnique ||
        existing.isGenerated ||
        existing.asExpression ||
        existing.isArray
      ) {
        throw new Error('Project import settings migration: incompatible existing column ' + column.name);
      }
    }
    const missing = expected.filter(column => !table.findColumnByName(column.name));
    if (missing.length) await queryRunner.addColumns(table, missing);
    // Compatible fields and values are preserved. The selected-only operator
    // must independently reconcile the target ledger/schema before invocation.
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('project', 'default_export_format');
    await queryRunner.dropColumn('project', 'fallback_locale');
    await queryRunner.dropColumn('project', 'supported_locales');
    await queryRunner.dropColumn('project', 'default_import_format');
  }
}

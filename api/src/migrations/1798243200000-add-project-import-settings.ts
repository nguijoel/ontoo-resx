import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class addProjectImportSettings1798243200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumns('project', [
      new TableColumn({ name: 'default_import_format', type: 'varchar', length: '32', isNullable: true }),
      new TableColumn({ name: 'supported_locales', type: 'text', isNullable: true }),
      new TableColumn({ name: 'fallback_locale', type: 'varchar', length: '32', isNullable: true }),
      new TableColumn({ name: 'default_export_format', type: 'varchar', length: '32', isNullable: true }),
    ]);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('project', 'default_export_format');
    await queryRunner.dropColumn('project', 'fallback_locale');
    await queryRunner.dropColumn('project', 'supported_locales');
    await queryRunner.dropColumn('project', 'default_import_format');
  }
}

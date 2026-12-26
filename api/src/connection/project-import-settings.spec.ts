import { DataSource, Table } from 'typeorm';
import { addProjectImportSettings1798243200000 } from '../migrations/1798243200000-add-project-import-settings';
import { validate } from 'class-validator';
import { UpdateProjectRequest } from '../domain/http';

// Real TypeORM migration runner, isolated Node SQLite engine; no app database.
class InMemorySqlite {
  private db = new (require('module').createRequire(__filename)('node:sqlite').DatabaseSync)(':memory:');
  pragma(value: string) {
    return this.db.prepare('PRAGMA ' + value).all();
  }
  prepare(sql: string) {
    const statement = this.db.prepare(sql);
    return {
      reader: /^\s*(SELECT|PRAGMA)/i.test(sql),
      all: (...args: any[]) => statement.all(...args),
      run: (...args: any[]) => statement.run(...args),
    };
  }
  close() {
    this.db.close();
  }
}

describe('project import settings', () => {
  it('adds nullable settings while preserving existing project rows and supports rollback', async () => {
    const db = new DataSource({ type: 'better-sqlite3', database: ':memory:', driver: InMemorySqlite, entities: [], synchronize: false });
    await db.initialize();
    const runner = db.createQueryRunner();
    try {
      await runner.createTable(new Table({ name: 'project', columns: [{ name: 'id', type: 'varchar', isPrimary: true }] }));
      await runner.query("INSERT INTO project (id) VALUES ('existing')");
      const migration = new addProjectImportSettings1798243200000();
      await migration.up(runner);
      expect(await runner.query('SELECT id, default_import_format, supported_locales FROM project')).toEqual([
        { id: 'existing', default_import_format: null, supported_locales: null },
      ]);
      await migration.down(runner);
      expect(await runner.query('SELECT * FROM project')).toEqual([{ id: 'existing' }]);
    } finally {
      await runner.release();
      await db.destroy();
    }
  });

  it('validates settings payloads without enforcing the locale gate on API actions', async () => {
    const valid = Object.assign(new UpdateProjectRequest(), { defaultImportFormat: 'jsonnested', supportedLocales: ['en', 'fr', 'pt_BR'] });
    expect(await validate(valid)).toHaveLength(0);
    for (const data of [
      { defaultImportFormat: 'invalid' },
      { supportedLocales: 'en' },
      { supportedLocales: ['en', 'en'] },
      { supportedLocales: ['<script>'] },
    ]) {
      expect((await validate(Object.assign(new UpdateProjectRequest(), data))).length).toBeGreaterThan(0);
    }
    expect(await validate(Object.assign(new UpdateProjectRequest(), { defaultImportFormat: null, supportedLocales: [] }))).toHaveLength(0);
  });
});

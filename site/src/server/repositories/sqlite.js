import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createVisitorRepository } from './visitor-repository.js';

export function createSqliteRepository(filename) {
  const database = new DatabaseSync(filename);
  database.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  const migrations = ['0000_visitors.sql', '0001_world.sql', '0002_avatar.sql'];
  const version = database.prepare('PRAGMA user_version').get().user_version;
  for (let index = version; index < migrations.length; index++) {
    database.exec('BEGIN');
    try {
      database.exec(readFileSync(new URL(`../../../drizzle/${migrations[index]}`, import.meta.url), 'utf8'));
      database.exec(`PRAGMA user_version = ${index + 1}; COMMIT;`);
    } catch (error) { database.exec('ROLLBACK'); throw error; }
  }
  const sql = {
    async get(query, params) { return database.prepare(query).get(...params); },
    async all(query, params) { return database.prepare(query).all(...params); },
    async run(query, params) { return database.prepare(query).run(...params); },
  };
  return { ...createVisitorRepository(sql), close: () => database.close() };
}

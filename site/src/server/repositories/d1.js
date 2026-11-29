import { createVisitorRepository } from './visitor-repository.js';

export function createD1Repository(database) {
  return createVisitorRepository({
    get: (query, params) => database.prepare(query).bind(...params).first(),
    async all(query, params) { return (await database.prepare(query).bind(...params).all()).results; },
    async run(query, params) { return (await database.prepare(query).bind(...params).run()).meta; },
  });
}

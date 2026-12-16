import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { buildTypeOrmOptions, ORM_ENTITIES } from './typeorm.options.js';

/**
 * Data source for the TypeORM CLI (generate/run/revert migrations), built from the same
 * settings as the app. Usage: `npm run build && npm run migration:run`.
 */
export default new DataSource({
  ...buildTypeOrmOptions((key) => process.env[key]),
  entities: ORM_ENTITIES,
});

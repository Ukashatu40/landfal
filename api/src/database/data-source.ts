import { DataSource, DataSourceOptions } from 'typeorm';
import { SeederOptions } from 'typeorm-extension';
import { MainSeeder } from './seeders/main.seeder';
import * as dotenv from 'dotenv';

dotenv.config();
const options: DataSourceOptions & SeederOptions = {
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || '3306'),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  ssl:
    process.env.DB_SSL === 'true'
      ? { minVersion: 'TLSv1.2', rejectUnauthorized: true }
      : undefined,

  // The CLI must never sync the schema: `migration:run` / `migration:generate`
  // rely on the real schema state, and syncing would silently rewrite it.
  logging: ['error', 'warn', 'migration'],
  synchronize: false,

  seeds: [MainSeeder],
};
export const AppDataSource = new DataSource(options);

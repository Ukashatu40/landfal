import 'reflect-metadata';
import { AppDataSource } from './data-source';
import { BlogSeeder } from './seeders/blog.seeder';
import { CatalogueSeeder } from './seeders/catalogue.seeder';

/** Fictional catalogue + sample blog content for local development. Refuses to run in production. */
async function main() {
  await AppDataSource.initialize();
  try {
    await new CatalogueSeeder().run(AppDataSource);
    await new BlogSeeder().run(AppDataSource);
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});

import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Scholarship search now uses LIKE, which works on MySQL and TiDB alike.
 * Databases created before the Baseline was edited still carry the FULLTEXT
 * index; drop it there. Fresh databases never had it, so this is a no-op.
 */
export class DropScholarshipFulltext1796500000000
  implements MigrationInterface
{
  name = 'DropScholarshipFulltext1796500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const rows = (await queryRunner.query(
      `SELECT 1 FROM information_schema.statistics
        WHERE table_schema = DATABASE()
          AND table_name = 'scholarships'
          AND index_name = 'ft_scholarship_search'
        LIMIT 1`,
    )) as unknown[];
    if (rows.length) {
      await queryRunner.query(
        'DROP INDEX `ft_scholarship_search` ON `scholarships`',
      );
    }
  }

  public async down(): Promise<void> {
    // Intentionally empty: the index is no longer part of the schema.
  }
}

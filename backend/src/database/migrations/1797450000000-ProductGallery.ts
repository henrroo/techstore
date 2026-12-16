import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Adds the product gallery, category and highlights used by the catalog page. */
export class ProductGallery1797450000000 implements MigrationInterface {
  name = 'ProductGallery1797450000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "products"
                ADD "images" text array NOT NULL DEFAULT '{}',
                ADD "category" character varying(30) NOT NULL DEFAULT 'accessories',
                ADD "highlights" text array NOT NULL DEFAULT '{}'
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "products"
                DROP COLUMN "highlights",
                DROP COLUMN "category",
                DROP COLUMN "images"
        `);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1797442615312 implements MigrationInterface {
  name = 'InitialSchema1797442615312';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "customers" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "email" character varying(254) NOT NULL,
                "full_name" character varying(120) NOT NULL,
                "phone_number" character varying(20) NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_8536b8b85c06969f84f0c098b03" UNIQUE ("email"),
                CONSTRAINT "PK_133ec679a801fab5e070f73d3ea" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "products" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "sku" character varying(40) NOT NULL,
                "name" character varying(120) NOT NULL,
                "description" text NOT NULL,
                "price_in_cents" integer NOT NULL,
                "currency" character(3) NOT NULL DEFAULT 'COP',
                "stock" integer NOT NULL DEFAULT '0',
                "image_url" character varying(500) NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_c44ac33a05b144dd0d9ddcf9327" UNIQUE ("sku"),
                CONSTRAINT "CHK_16013c99f50f1d4c5d3b2ada12" CHECK ("price_in_cents" > 0),
                CONSTRAINT "CHK_1f5ec29fd762bd3d512d5a0434" CHECK ("stock" >= 0),
                CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "transactions" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "reference" character varying(40) NOT NULL,
                "product_id" uuid NOT NULL,
                "customer_id" uuid NOT NULL,
                "quantity" integer NOT NULL,
                "unit_price_in_cents" integer NOT NULL,
                "product_amount_in_cents" integer NOT NULL,
                "base_fee_in_cents" integer NOT NULL,
                "delivery_fee_in_cents" integer NOT NULL,
                "total_amount_in_cents" integer NOT NULL,
                "currency" character(3) NOT NULL,
                "status" character varying(10) NOT NULL DEFAULT 'PENDING',
                "status_message" character varying(255),
                "gateway_transaction_id" character varying(64),
                "payment_method_type" character varying(30),
                "card_brand" character varying(20),
                "card_last_four" character(4),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "finalized_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "UQ_dd85cc865e0c3d5d4be095d3f3f" UNIQUE ("reference"),
                CONSTRAINT "UQ_16a92060f6215782287f05453fb" UNIQUE ("gateway_transaction_id"),
                CONSTRAINT "CHK_23d410e34f55cacc5d9f9c7f10" CHECK (
                    "total_amount_in_cents" = "product_amount_in_cents" + "base_fee_in_cents" + "delivery_fee_in_cents"
                ),
                CONSTRAINT "CHK_b7806473a999548c2cf9f45302" CHECK ("quantity" > 0),
                CONSTRAINT "PK_a219afd8dd77ed80f5a862f1db9" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_6f09843c214f21a462b54b11e8" ON "transactions" ("customer_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_da87c55b3bbbe96c6ed88ea7ee" ON "transactions" ("status")
        `);
    await queryRunner.query(`
            CREATE TABLE "deliveries" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "transaction_id" uuid NOT NULL,
                "customer_id" uuid NOT NULL,
                "product_id" uuid NOT NULL,
                "quantity" integer NOT NULL,
                "recipient_name" character varying(120) NOT NULL,
                "phone_number" character varying(20) NOT NULL,
                "address_line_1" character varying(200) NOT NULL,
                "address_line_2" character varying(200),
                "city" character varying(80) NOT NULL,
                "region" character varying(80) NOT NULL,
                "postal_code" character varying(10),
                "country" character(2) NOT NULL DEFAULT 'CO',
                "status" character varying(12) NOT NULL DEFAULT 'PENDING',
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_e7b05ec8e2e60b4c3fea6cbc0bc" UNIQUE ("transaction_id"),
                CONSTRAINT "REL_e7b05ec8e2e60b4c3fea6cbc0b" UNIQUE ("transaction_id"),
                CONSTRAINT "PK_a6ef225c5c5f0974e503bfb731f" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "transactions"
            ADD CONSTRAINT "FK_8d5b2e87f2129081ebacc894f8f" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "transactions"
            ADD CONSTRAINT "FK_6f09843c214f21a462b54b11e8d" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "deliveries"
            ADD CONSTRAINT "FK_e7b05ec8e2e60b4c3fea6cbc0bc" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "deliveries"
            ADD CONSTRAINT "FK_89c5783be020ff65d2d8dd0da85" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "deliveries"
            ADD CONSTRAINT "FK_69f52617f54c744d172592e74ae" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "deliveries" DROP CONSTRAINT "FK_69f52617f54c744d172592e74ae"
        `);
    await queryRunner.query(`
            ALTER TABLE "deliveries" DROP CONSTRAINT "FK_89c5783be020ff65d2d8dd0da85"
        `);
    await queryRunner.query(`
            ALTER TABLE "deliveries" DROP CONSTRAINT "FK_e7b05ec8e2e60b4c3fea6cbc0bc"
        `);
    await queryRunner.query(`
            ALTER TABLE "transactions" DROP CONSTRAINT "FK_6f09843c214f21a462b54b11e8d"
        `);
    await queryRunner.query(`
            ALTER TABLE "transactions" DROP CONSTRAINT "FK_8d5b2e87f2129081ebacc894f8f"
        `);
    await queryRunner.query(`
            DROP TABLE "deliveries"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_da87c55b3bbbe96c6ed88ea7ee"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_6f09843c214f21a462b54b11e8"
        `);
    await queryRunner.query(`
            DROP TABLE "transactions"
        `);
    await queryRunner.query(`
            DROP TABLE "products"
        `);
    await queryRunner.query(`
            DROP TABLE "customers"
        `);
  }
}

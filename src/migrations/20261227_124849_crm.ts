import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_inquiries_channel" AS ENUM('site', 'instagram', 'telegram', 'phone', 'referral', 'other');
  CREATE TYPE "public"."enum_tasks_status" AS ENUM('todo', 'doing', 'review', 'approved', 'done');
  CREATE TYPE "public"."enum_messages_status" AS ENUM('draft', 'sent');
  CREATE TYPE "public"."enum_chat_messages_side" AS ENUM('client', 'team', 'bot');
  ALTER TYPE "public"."enum_inquiries_status" ADD VALUE 'proposal' BEFORE 'closed';
  ALTER TYPE "public"."enum_inquiries_status" ADD VALUE 'won' BEFORE 'closed';
  CREATE TABLE "tasks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"client_id" integer,
  	"notes" varchar,
  	"client_text" varchar,
  	"link" varchar,
  	"status" "enum_tasks_status" DEFAULT 'todo' NOT NULL,
  	"assignee_id" integer,
  	"due_date" timestamp(3) with time zone,
  	"approval_chat_id" varchar,
  	"approval_message_id" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar NOT NULL,
  	"to_all" boolean DEFAULT false,
  	"report" varchar,
  	"status" "enum_messages_status" DEFAULT 'draft' NOT NULL,
  	"sent_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "messages_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"clients_id" integer
  );
  
  CREATE TABLE "chat_messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"client_id" integer NOT NULL,
  	"chat_id" varchar NOT NULL,
  	"message_id" varchar NOT NULL,
  	"author" varchar NOT NULL,
  	"side" "enum_chat_messages_side" NOT NULL,
  	"text" varchar NOT NULL,
  	"sent_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  DROP INDEX "clients_inquiry_idx";
  ALTER TABLE "inquiries" ALTER COLUMN "phone" DROP NOT NULL;
  ALTER TABLE "inquiries" ADD COLUMN "contact" varchar;
  ALTER TABLE "inquiries" ADD COLUMN "next_step" varchar;
  ALTER TABLE "inquiries" ADD COLUMN "next_step_at" timestamp(3) with time zone;
  ALTER TABLE "inquiries" ADD COLUMN "notes" varchar;
  ALTER TABLE "inquiries" ADD COLUMN "channel" "enum_inquiries_channel" DEFAULT 'instagram' NOT NULL;
  ALTER TABLE "clients" ADD COLUMN "links" varchar;
  ALTER TABLE "clients" ADD COLUMN "services" varchar;
  ALTER TABLE "clients" ADD COLUMN "waiting_since" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tasks_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "messages_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "chat_messages_id" integer;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_team_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."team"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "messages_rels" ADD CONSTRAINT "messages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "messages_rels" ADD CONSTRAINT "messages_rels_clients_fk" FOREIGN KEY ("clients_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "tasks_client_idx" ON "tasks" USING btree ("client_id");
  CREATE INDEX "tasks_status_idx" ON "tasks" USING btree ("status");
  CREATE INDEX "tasks_assignee_idx" ON "tasks" USING btree ("assignee_id");
  CREATE INDEX "tasks_due_date_idx" ON "tasks" USING btree ("due_date");
  CREATE INDEX "tasks_updated_at_idx" ON "tasks" USING btree ("updated_at");
  CREATE INDEX "tasks_created_at_idx" ON "tasks" USING btree ("created_at");
  CREATE INDEX "messages_updated_at_idx" ON "messages" USING btree ("updated_at");
  CREATE INDEX "messages_created_at_idx" ON "messages" USING btree ("created_at");
  CREATE INDEX "messages_rels_order_idx" ON "messages_rels" USING btree ("order");
  CREATE INDEX "messages_rels_parent_idx" ON "messages_rels" USING btree ("parent_id");
  CREATE INDEX "messages_rels_path_idx" ON "messages_rels" USING btree ("path");
  CREATE INDEX "messages_rels_clients_id_idx" ON "messages_rels" USING btree ("clients_id");
  CREATE INDEX "chat_messages_client_idx" ON "chat_messages" USING btree ("client_id");
  CREATE INDEX "chat_messages_sent_at_idx" ON "chat_messages" USING btree ("sent_at");
  CREATE INDEX "chat_messages_updated_at_idx" ON "chat_messages" USING btree ("updated_at");
  CREATE INDEX "chat_messages_created_at_idx" ON "chat_messages" USING btree ("created_at");
  CREATE UNIQUE INDEX "chatId_messageId_idx" ON "chat_messages" USING btree ("chat_id","message_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tasks_fk" FOREIGN KEY ("tasks_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_messages_fk" FOREIGN KEY ("messages_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_chat_messages_fk" FOREIGN KEY ("chat_messages_id") REFERENCES "public"."chat_messages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "inquiries_next_step_at_idx" ON "inquiries" USING btree ("next_step_at");
  CREATE INDEX "clients_waiting_since_idx" ON "clients" USING btree ("waiting_since");
  CREATE INDEX "payload_locked_documents_rels_tasks_id_idx" ON "payload_locked_documents_rels" USING btree ("tasks_id");
  CREATE INDEX "payload_locked_documents_rels_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("messages_id");
  CREATE INDEX "payload_locked_documents_rels_chat_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("chat_messages_id");
  CREATE UNIQUE INDEX "clients_inquiry_idx" ON "clients" USING btree ("inquiry_id");`)

  // Until now inquiries came only from the site form
  await db.execute(sql`UPDATE "inquiries" SET "channel" = 'site'`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tasks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "messages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "messages_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "chat_messages" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "tasks" CASCADE;
  DROP TABLE "messages" CASCADE;
  DROP TABLE "messages_rels" CASCADE;
  DROP TABLE "chat_messages" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_tasks_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_messages_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_chat_messages_fk";
  
  ALTER TABLE "inquiries" ALTER COLUMN "status" SET DATA TYPE text;
  ALTER TABLE "inquiries" ALTER COLUMN "status" SET DEFAULT 'new'::text;
  DROP TYPE "public"."enum_inquiries_status";
  CREATE TYPE "public"."enum_inquiries_status" AS ENUM('new', 'in-progress', 'closed', 'spam');
  ALTER TABLE "inquiries" ALTER COLUMN "status" SET DEFAULT 'new'::"public"."enum_inquiries_status";
  ALTER TABLE "inquiries" ALTER COLUMN "status" SET DATA TYPE "public"."enum_inquiries_status" USING "status"::"public"."enum_inquiries_status";
  DROP INDEX "inquiries_next_step_at_idx";
  DROP INDEX "clients_waiting_since_idx";
  DROP INDEX "payload_locked_documents_rels_tasks_id_idx";
  DROP INDEX "payload_locked_documents_rels_messages_id_idx";
  DROP INDEX "payload_locked_documents_rels_chat_messages_id_idx";
  DROP INDEX "clients_inquiry_idx";
  ALTER TABLE "inquiries" ALTER COLUMN "phone" SET NOT NULL;
  CREATE INDEX "clients_inquiry_idx" ON "clients" USING btree ("inquiry_id");
  ALTER TABLE "inquiries" DROP COLUMN "contact";
  ALTER TABLE "inquiries" DROP COLUMN "next_step";
  ALTER TABLE "inquiries" DROP COLUMN "next_step_at";
  ALTER TABLE "inquiries" DROP COLUMN "notes";
  ALTER TABLE "inquiries" DROP COLUMN "channel";
  ALTER TABLE "clients" DROP COLUMN "links";
  ALTER TABLE "clients" DROP COLUMN "services";
  ALTER TABLE "clients" DROP COLUMN "waiting_since";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "tasks_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "messages_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "chat_messages_id";
  DROP TYPE "public"."enum_inquiries_channel";
  DROP TYPE "public"."enum_tasks_status";
  DROP TYPE "public"."enum_messages_status";
  DROP TYPE "public"."enum_chat_messages_side";`)
}

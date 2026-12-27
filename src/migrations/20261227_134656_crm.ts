import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_inquiries_channel" AS ENUM('site', 'instagram', 'telegram', 'phone', 'referral', 'other');
  CREATE TYPE "public"."enum_clients_plan_day" AS ENUM('1', '2', '3', '4', '5');
  CREATE TYPE "public"."enum_tasks_status" AS ENUM('todo', 'doing', 'review', 'approved', 'done');
  CREATE TYPE "public"."enum_shoots_status" AS ENUM('planned', 'done', 'cancelled');
  CREATE TYPE "public"."enum_messages_status" AS ENUM('draft', 'sent');
  CREATE TYPE "public"."enum_payments_share_type" AS ENUM('percent', 'fixed');
  CREATE TYPE "public"."enum_expenses_kind" AS ENUM('salary', 'tax', 'ads', 'props', 'travel', 'share', 'tools', 'other');
  CREATE TYPE "public"."enum_expenses_status" AS ENUM('unpaid', 'paid', 'cancelled');
  ALTER TYPE "public"."enum_users_role" ADD VALUE 'specialist';
  ALTER TYPE "public"."enum_users_role" ADD VALUE 'manager';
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
  	"auto_key" varchar,
  	"approval_chat_id" varchar,
  	"approval_message_id" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "shoots_props" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"ready" boolean DEFAULT false
  );
  
  CREATE TABLE "shoots" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"client_id" integer NOT NULL,
  	"starts_at" timestamp(3) with time zone NOT NULL,
  	"place" varchar,
  	"notes" varchar,
  	"status" "enum_shoots_status" DEFAULT 'planned' NOT NULL,
  	"remind_client" boolean DEFAULT true,
  	"reminded_for" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "shoots_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"team_id" integer,
  	"references_id" integer
  );
  
  CREATE TABLE "references" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"caption" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric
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
  
  CREATE TABLE "expenses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"kind" "enum_expenses_kind" NOT NULL,
  	"employee_id" integer,
  	"amount" numeric NOT NULL,
  	"due_date" timestamp(3) with time zone NOT NULL,
  	"client_id" integer,
  	"notes" varchar,
  	"status" "enum_expenses_status" DEFAULT 'unpaid' NOT NULL,
  	"repeat" boolean DEFAULT false,
  	"paid_at" timestamp(3) with time zone,
  	"payment_id" integer,
  	"repeat_day" numeric,
  	"repeated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "push_subscriptions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"endpoint" varchar NOT NULL,
  	"p256dh" varchar NOT NULL,
  	"auth" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  DROP INDEX "clients_inquiry_idx";
  ALTER TABLE "inquiries" ALTER COLUMN "phone" DROP NOT NULL;
  ALTER TABLE "users" ADD COLUMN "member_id" integer;
  ALTER TABLE "inquiries" ADD COLUMN "contact" varchar;
  ALTER TABLE "inquiries" ADD COLUMN "budget" numeric;
  ALTER TABLE "inquiries" ADD COLUMN "next_step" varchar;
  ALTER TABLE "inquiries" ADD COLUMN "next_step_at" timestamp(3) with time zone;
  ALTER TABLE "inquiries" ADD COLUMN "notes" varchar;
  ALTER TABLE "inquiries" ADD COLUMN "channel" "enum_inquiries_channel" DEFAULT 'instagram' NOT NULL;
  ALTER TABLE "inquiries" ADD COLUMN "taken_by_id" integer;
  ALTER TABLE "clients" ADD COLUMN "links" varchar;
  ALTER TABLE "clients" ADD COLUMN "services" varchar;
  ALTER TABLE "clients" ADD COLUMN "plan_day" "enum_clients_plan_day";
  ALTER TABLE "payments" ADD COLUMN "partner_id" integer;
  ALTER TABLE "payments" ADD COLUMN "share_type" "enum_payments_share_type" DEFAULT 'percent';
  ALTER TABLE "payments" ADD COLUMN "share_value" numeric;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tasks_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "shoots_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "references_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "messages_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "expenses_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "push_subscriptions_id" integer;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_team_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."team"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shoots_props" ADD CONSTRAINT "shoots_props_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shoots"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shoots" ADD CONSTRAINT "shoots_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shoots_rels" ADD CONSTRAINT "shoots_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shoots"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shoots_rels" ADD CONSTRAINT "shoots_rels_team_fk" FOREIGN KEY ("team_id") REFERENCES "public"."team"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shoots_rels" ADD CONSTRAINT "shoots_rels_references_fk" FOREIGN KEY ("references_id") REFERENCES "public"."references"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "messages_rels" ADD CONSTRAINT "messages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "messages_rels" ADD CONSTRAINT "messages_rels_clients_fk" FOREIGN KEY ("clients_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "expenses" ADD CONSTRAINT "expenses_employee_id_team_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."team"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "expenses" ADD CONSTRAINT "expenses_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "expenses" ADD CONSTRAINT "expenses_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "tasks_client_idx" ON "tasks" USING btree ("client_id");
  CREATE INDEX "tasks_status_idx" ON "tasks" USING btree ("status");
  CREATE INDEX "tasks_assignee_idx" ON "tasks" USING btree ("assignee_id");
  CREATE INDEX "tasks_due_date_idx" ON "tasks" USING btree ("due_date");
  CREATE UNIQUE INDEX "tasks_auto_key_idx" ON "tasks" USING btree ("auto_key");
  CREATE INDEX "tasks_updated_at_idx" ON "tasks" USING btree ("updated_at");
  CREATE INDEX "tasks_created_at_idx" ON "tasks" USING btree ("created_at");
  CREATE INDEX "shoots_props_order_idx" ON "shoots_props" USING btree ("_order");
  CREATE INDEX "shoots_props_parent_id_idx" ON "shoots_props" USING btree ("_parent_id");
  CREATE INDEX "shoots_client_idx" ON "shoots" USING btree ("client_id");
  CREATE INDEX "shoots_starts_at_idx" ON "shoots" USING btree ("starts_at");
  CREATE INDEX "shoots_updated_at_idx" ON "shoots" USING btree ("updated_at");
  CREATE INDEX "shoots_created_at_idx" ON "shoots" USING btree ("created_at");
  CREATE INDEX "shoots_rels_order_idx" ON "shoots_rels" USING btree ("order");
  CREATE INDEX "shoots_rels_parent_idx" ON "shoots_rels" USING btree ("parent_id");
  CREATE INDEX "shoots_rels_path_idx" ON "shoots_rels" USING btree ("path");
  CREATE INDEX "shoots_rels_team_id_idx" ON "shoots_rels" USING btree ("team_id");
  CREATE INDEX "shoots_rels_references_id_idx" ON "shoots_rels" USING btree ("references_id");
  CREATE INDEX "references_updated_at_idx" ON "references" USING btree ("updated_at");
  CREATE INDEX "references_created_at_idx" ON "references" USING btree ("created_at");
  CREATE UNIQUE INDEX "references_filename_idx" ON "references" USING btree ("filename");
  CREATE INDEX "messages_updated_at_idx" ON "messages" USING btree ("updated_at");
  CREATE INDEX "messages_created_at_idx" ON "messages" USING btree ("created_at");
  CREATE INDEX "messages_rels_order_idx" ON "messages_rels" USING btree ("order");
  CREATE INDEX "messages_rels_parent_idx" ON "messages_rels" USING btree ("parent_id");
  CREATE INDEX "messages_rels_path_idx" ON "messages_rels" USING btree ("path");
  CREATE INDEX "messages_rels_clients_id_idx" ON "messages_rels" USING btree ("clients_id");
  CREATE INDEX "expenses_kind_idx" ON "expenses" USING btree ("kind");
  CREATE INDEX "expenses_employee_idx" ON "expenses" USING btree ("employee_id");
  CREATE INDEX "expenses_due_date_idx" ON "expenses" USING btree ("due_date");
  CREATE INDEX "expenses_client_idx" ON "expenses" USING btree ("client_id");
  CREATE INDEX "expenses_status_idx" ON "expenses" USING btree ("status");
  CREATE UNIQUE INDEX "expenses_payment_idx" ON "expenses" USING btree ("payment_id");
  CREATE INDEX "expenses_updated_at_idx" ON "expenses" USING btree ("updated_at");
  CREATE INDEX "expenses_created_at_idx" ON "expenses" USING btree ("created_at");
  CREATE INDEX "push_subscriptions_user_idx" ON "push_subscriptions" USING btree ("user_id");
  CREATE UNIQUE INDEX "push_subscriptions_endpoint_idx" ON "push_subscriptions" USING btree ("endpoint");
  CREATE INDEX "push_subscriptions_updated_at_idx" ON "push_subscriptions" USING btree ("updated_at");
  CREATE INDEX "push_subscriptions_created_at_idx" ON "push_subscriptions" USING btree ("created_at");
  ALTER TABLE "users" ADD CONSTRAINT "users_member_id_team_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."team"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_taken_by_id_users_id_fk" FOREIGN KEY ("taken_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payments" ADD CONSTRAINT "payments_partner_id_team_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."team"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tasks_fk" FOREIGN KEY ("tasks_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_shoots_fk" FOREIGN KEY ("shoots_id") REFERENCES "public"."shoots"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_references_fk" FOREIGN KEY ("references_id") REFERENCES "public"."references"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_messages_fk" FOREIGN KEY ("messages_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_expenses_fk" FOREIGN KEY ("expenses_id") REFERENCES "public"."expenses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_push_subscriptions_fk" FOREIGN KEY ("push_subscriptions_id") REFERENCES "public"."push_subscriptions"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_member_idx" ON "users" USING btree ("member_id");
  CREATE INDEX "inquiries_next_step_at_idx" ON "inquiries" USING btree ("next_step_at");
  CREATE INDEX "inquiries_taken_by_idx" ON "inquiries" USING btree ("taken_by_id");
  CREATE INDEX "payments_partner_idx" ON "payments" USING btree ("partner_id");
  CREATE INDEX "payload_locked_documents_rels_tasks_id_idx" ON "payload_locked_documents_rels" USING btree ("tasks_id");
  CREATE INDEX "payload_locked_documents_rels_shoots_id_idx" ON "payload_locked_documents_rels" USING btree ("shoots_id");
  CREATE INDEX "payload_locked_documents_rels_references_id_idx" ON "payload_locked_documents_rels" USING btree ("references_id");
  CREATE INDEX "payload_locked_documents_rels_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("messages_id");
  CREATE INDEX "payload_locked_documents_rels_expenses_id_idx" ON "payload_locked_documents_rels" USING btree ("expenses_id");
  CREATE INDEX "payload_locked_documents_rels_push_subscriptions_id_idx" ON "payload_locked_documents_rels" USING btree ("push_subscriptions_id");
  CREATE UNIQUE INDEX "clients_inquiry_idx" ON "clients" USING btree ("inquiry_id");`)

  // Until now inquiries came only from the site form
  await db.execute(sql`UPDATE "inquiries" SET "channel" = 'site'`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tasks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shoots_props" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shoots" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shoots_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "references" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "messages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "messages_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "expenses" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "push_subscriptions" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "tasks" CASCADE;
  DROP TABLE "shoots_props" CASCADE;
  DROP TABLE "shoots" CASCADE;
  DROP TABLE "shoots_rels" CASCADE;
  DROP TABLE "references" CASCADE;
  DROP TABLE "messages" CASCADE;
  DROP TABLE "messages_rels" CASCADE;
  DROP TABLE "expenses" CASCADE;
  DROP TABLE "push_subscriptions" CASCADE;
  ALTER TABLE "inquiries" DROP CONSTRAINT "inquiries_taken_by_id_users_id_fk";
  
  ALTER TABLE "payments" DROP CONSTRAINT "payments_partner_id_team_id_fk";
  
  ALTER TABLE "users" DROP CONSTRAINT "users_member_id_team_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_tasks_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_shoots_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_references_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_messages_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_expenses_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_push_subscriptions_fk";
  
  ALTER TABLE "inquiries" ALTER COLUMN "status" SET DATA TYPE text;
  ALTER TABLE "inquiries" ALTER COLUMN "status" SET DEFAULT 'new'::text;
  DROP TYPE "public"."enum_inquiries_status";
  CREATE TYPE "public"."enum_inquiries_status" AS ENUM('new', 'in-progress', 'closed', 'spam');
  ALTER TABLE "inquiries" ALTER COLUMN "status" SET DEFAULT 'new'::"public"."enum_inquiries_status";
  ALTER TABLE "inquiries" ALTER COLUMN "status" SET DATA TYPE "public"."enum_inquiries_status" USING "status"::"public"."enum_inquiries_status";
  ALTER TABLE "users" ALTER COLUMN "role" SET DATA TYPE text;
  ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'editor'::text;
  DROP TYPE "public"."enum_users_role";
  CREATE TYPE "public"."enum_users_role" AS ENUM('admin', 'editor');
  ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'editor'::"public"."enum_users_role";
  ALTER TABLE "users" ALTER COLUMN "role" SET DATA TYPE "public"."enum_users_role" USING "role"::"public"."enum_users_role";
  DROP INDEX "inquiries_next_step_at_idx";
  DROP INDEX "inquiries_taken_by_idx";
  DROP INDEX "payments_partner_idx";
  DROP INDEX "users_member_idx";
  DROP INDEX "payload_locked_documents_rels_tasks_id_idx";
  DROP INDEX "payload_locked_documents_rels_shoots_id_idx";
  DROP INDEX "payload_locked_documents_rels_references_id_idx";
  DROP INDEX "payload_locked_documents_rels_messages_id_idx";
  DROP INDEX "payload_locked_documents_rels_expenses_id_idx";
  DROP INDEX "payload_locked_documents_rels_push_subscriptions_id_idx";
  DROP INDEX "clients_inquiry_idx";
  ALTER TABLE "inquiries" ALTER COLUMN "phone" SET NOT NULL;
  CREATE INDEX "clients_inquiry_idx" ON "clients" USING btree ("inquiry_id");
  ALTER TABLE "inquiries" DROP COLUMN "contact";
  ALTER TABLE "inquiries" DROP COLUMN "budget";
  ALTER TABLE "inquiries" DROP COLUMN "next_step";
  ALTER TABLE "inquiries" DROP COLUMN "next_step_at";
  ALTER TABLE "inquiries" DROP COLUMN "notes";
  ALTER TABLE "inquiries" DROP COLUMN "channel";
  ALTER TABLE "inquiries" DROP COLUMN "taken_by_id";
  ALTER TABLE "clients" DROP COLUMN "links";
  ALTER TABLE "clients" DROP COLUMN "services";
  ALTER TABLE "clients" DROP COLUMN "plan_day";
  ALTER TABLE "payments" DROP COLUMN "partner_id";
  ALTER TABLE "payments" DROP COLUMN "share_type";
  ALTER TABLE "payments" DROP COLUMN "share_value";
  ALTER TABLE "users" DROP COLUMN "member_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "tasks_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "shoots_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "references_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "messages_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "expenses_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "push_subscriptions_id";
  DROP TYPE "public"."enum_inquiries_channel";
  DROP TYPE "public"."enum_clients_plan_day";
  DROP TYPE "public"."enum_tasks_status";
  DROP TYPE "public"."enum_shoots_status";
  DROP TYPE "public"."enum_messages_status";
  DROP TYPE "public"."enum_payments_share_type";
  DROP TYPE "public"."enum_expenses_kind";
  DROP TYPE "public"."enum_expenses_status";`)
}

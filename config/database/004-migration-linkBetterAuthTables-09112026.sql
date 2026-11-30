BEGIN;

DROP TABLE IF EXISTS "login_log";
DROP TABLE IF EXISTS "sessions";
DROP TABLE IF EXISTS "users" CASCADE;

DROP TABLE IF EXISTS "role";


ALTER TABLE "class"
    ALTER COLUMN "created_by" TYPE text USING "created_by"::text;

ALTER TABLE "module"
    ALTER COLUMN "created_by" TYPE text USING "created_by"::text;

ALTER TABLE "users_class"
    ALTER COLUMN "user_id" TYPE text USING "user_id"::text;

ALTER TABLE "lesson_progression"
    ALTER COLUMN "user_id" TYPE text USING "user_id"::text;

ALTER TABLE "result_exam"
    ALTER COLUMN "user_id" TYPE text USING "user_id"::text;


ALTER TABLE "class"
    ADD CONSTRAINT "class_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "user" ("id")
    ON DELETE RESTRICT DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "module"
    ADD CONSTRAINT "module_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "user" ("id")
    ON DELETE RESTRICT DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "users_class"
    ADD CONSTRAINT "users_class_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "user" ("id")
    ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "lesson_progression"
    ADD CONSTRAINT "lesson_progression_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "user" ("id")
    ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "result_exam"
    ADD CONSTRAINT "result_exam_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "user" ("id")
    ON DELETE RESTRICT DEFERRABLE INITIALLY IMMEDIATE;


CREATE INDEX IF NOT EXISTS "class_created_by_idx"        ON "class" ("created_by");
CREATE INDEX IF NOT EXISTS "module_created_by_idx"       ON "module" ("created_by");
CREATE INDEX IF NOT EXISTS "users_class_user_id_idx"     ON "users_class" ("user_id");
CREATE INDEX IF NOT EXISTS "lesson_progression_user_idx" ON "lesson_progression" ("user_id");
CREATE INDEX IF NOT EXISTS "result_exam_user_id_idx"     ON "result_exam" ("user_id");

COMMIT;
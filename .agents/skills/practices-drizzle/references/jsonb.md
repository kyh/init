# JSONB columns

The repo has no `jsonb` column yet: the first one adds the setup below.

## The rules

- **Every column has a check.** `jsonb_matches_schema`, from the `pg_jsonschema` extension, holds it to a JSON Schema, so no writer can store another shape. better-auth's own tables are exempt: its generator writes them. [pg_jsonschema](https://supabase.com/docs/guides/database/extensions/pg_jsonschema), [Drizzle: check](https://orm.drizzle.team/docs/indexes-constraints#check)
- **One zod schema is the source for all of it**: the column type (`$type<z.infer<…>>`), the check (`z.toJSONSchema`) and the API input. It lives in the contract when the API carries the payload. `$type` alone checks nothing at runtime, so a column never has it without the check, and never as `any` or `unknown`. [Zod: JSON Schema](https://zod.dev/json-schema), [Drizzle: jsonb](https://orm.drizzle.team/docs/column-types/pg#jsonb)
- **Variants are one base table and one `jsonb` column**, a `z.discriminatedUnion` on a literal key such as `kind`. Shared fields stay columns. So does anything a query joins on, a foreign key needs or two writers update separately: JSON can hold no foreign key, and an update locks the whole row. [Zod: discriminated unions](https://zod.dev/api#discriminated-unions), [Postgres: designing JSON documents](https://www.postgresql.org/docs/current/datatype-json.html#JSON-DOC-DESIGN)
- **Select the whole column** and narrow on the discriminant in TypeScript. In a raw fragment (`payload->>'x'`), `sql<T>` is a claim, not a check, so keep it to filters and ordering. [Drizzle: sql&lt;T&gt;](https://orm.drizzle.team/docs/sql#sqlt)

SQL as the source, with types read from the live database ([Reylo](https://reylo.dev/docs/drizzle)), was considered: it would be a second source beside the TypeScript schema, and every type-check would need a running database.

## First column: one-time setup

- **The extension, in every database.** drizzle-kit doesn't create extensions, and a push fails without this one. `pnpm db:reset` wipes the dev and test databases, so a script must run `create extension if not exists pg_jsonschema` before each push: in the `push` script of `packages/db/package.json`, and in `src/push-test.ts` once it has created the database. In production the owner enables it once, before the first push.
- **CI's Postgres image.** The stock `postgres` image doesn't ship the extension. Move both jobs in `.github/workflows/ci.yml` to one that does, such as [Supabase's](https://github.com/supabase/postgres), on the same major version.
- **zod in `packages/db`**, from the catalog, and `@repo/contract` if the schema lives there.
- **The helper**, as `packages/db/src/json-schema-check.ts`, with a database test that a bad payload is refused:

```ts
export const jsonSchemaCheck = (name: string, column: AnyColumn, schema: z.ZodType) => {
  const jsonSchema = JSON.stringify(z.toJSONSchema(schema));
  const version = createHash("sha256").update(jsonSchema).digest("hex").slice(0, 8);
  const literal = sql.raw(`'${jsonSchema.replaceAll("'", "''")}'`);

  return check(`${name}_${version}`, sql`jsonb_matches_schema(${literal}, ${column})`);
};
```

The hash is what makes a changed schema visible. Push compares checks by name only, so under a fixed name an edited schema reports "No changes detected" and the database keeps the old rule.

## Each column

```ts
// packages/contract/src/event/event-schema.ts
export const eventPayloadSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("click"), x: z.int(), y: z.int() }),
  z.object({ kind: z.literal("key"), code: z.string() }),
]);

// packages/db/src/drizzle-schema.ts
export const event = pgTable.withRLS(
  "event",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    payload: t.jsonb().$type<z.infer<typeof eventPayloadSchema>>().notNull(),
  }),
  (table) => [jsonSchemaCheck("event_payload", table.payload, eventPayloadSchema)],
);
```

- **Write what `parse` returns, not what the caller sent.** The check describes zod's output: defaults filled in, unknown keys gone. An oRPC handler's `input` is already parsed.
- **Keep to what JSON Schema can say.** `z.toJSONSchema` throws on dates, transforms and codecs: store an ISO string (`z.iso.datetime()`). It drops `.refine()` without a word, so the database won't enforce one.
- **Add `.notNull()` unless null is meant.** A check passes on SQL `NULL`.

## Changing the schema of a column that has rows

Never let a push make this change. It drops the old check and adds the new one as separate statements, so one bad row fails the add and leaves the column with no check at all. Drizzle's docs are silent on this and on checks compared by name; both rest on running drizzle-kit 1.0.0-rc.6, so try again after an upgrade. [Postgres: ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html#SQL-ALTERTABLE-NOTES)

Locally, run `pnpm db:reset`. Anywhere the rows matter, first see which kind of change it is:

- **Accepts more** (a new variant, a new optional property): run the steps once, then deploy the code that writes the new shape. The old check refuses that shape until step 6.
- **Accepts less** (a tighter value, an optional property made required): deploy code that already writes the tighter shape, then run the steps once.
- **Swaps one shape for another** (a new required property, a rename, a changed type): do it as two changes, the first accepting both shapes and the second only the new one. In one change no row can be fixed: both checks apply until step 6, and `z.object` allows no extra key, so each refuses the other's shape.

Then run these by hand. On production each needs the owner's go-ahead.

1. **Get the new constraint.** `drizzle-kit push --explain` prints it. It asks whether the check is renamed or created: answer created. A rename keeps the old rule under the new name. Without a terminal, answer with `--hints`, in the form it prints.
2. **Preview the rows that break it.** `select id, jsonschema_validation_errors('<schema>'::json, payload::json) from event where not jsonb_matches_schema('<schema>', payload);` Many rows, or a shape you didn't expect, mean the new schema needs another look.
3. **Add it, not yet enforced on old rows.** `alter table event add constraint <name> check (…) not valid;` Every write is checked from here on.
4. **List the rows again and fix them**, in batches if there are many. Step 2's list can miss a row written before step 3 took effect; this one can't.
5. **Validate.** `alter table event validate constraint <name>;` It scans without blocking writes.
6. **Push.** The new check is already there by name, so the plan holds one statement, the drop of the old check. A push doesn't see that a check is still `not valid`, so confirm step 5 with `select conname, convalidated from pg_constraint where conrelid = 'event'::regclass;`.

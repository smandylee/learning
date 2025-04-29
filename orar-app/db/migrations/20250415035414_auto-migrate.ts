import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `error_log` add column `request_log_id` integer not null references `request_log`(`id`)')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable(`error_log`, table => table.dropColumn(`request_log_id`))
}

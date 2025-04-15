import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable(`error_log`, table => table.dropColumn(`url_id`))
  await knex.raw('alter table `error_log` add column `client_url_id` integer not null references `url`(`id`)')
  await knex.raw('alter table `error_log` add column `api_url_id` integer not null references `url`(`id`)')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable(`error_log`, table => table.dropColumn(`api_url_id`))
  await knex.schema.alterTable(`error_log`, table => table.dropColumn(`client_url_id`))
  await knex.raw('alter table `error_log` add column `url_id` integer not null references `url`(`id`)')
}

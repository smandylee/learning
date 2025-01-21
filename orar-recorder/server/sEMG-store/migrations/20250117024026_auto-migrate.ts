import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `sampler` add column `code` text not null')
  await knex.schema.alterTable(`sampler`, table => table.unique([`code`]))
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable(`sampler`, table => table.dropUnique([`code`]))
  await knex.schema.alterTable(`sampler`, table => table.dropColumn(`code`))
}

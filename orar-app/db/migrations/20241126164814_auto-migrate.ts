import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('clinician', table => {
    table.foreign('id').references('user.id')
  })
  await knex.raw('alter table `address` add column `city` text null')
  await knex.schema.alterTable('patient', table => {
    table.foreign('id').references('user.id')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('patient', table => {
    table.dropForeign('id')
  })
  await knex.schema.alterTable(`address`, table => table.dropColumn(`city`))
  await knex.schema.alterTable('clinician', table => {
    table.dropForeign('id')
  })
}

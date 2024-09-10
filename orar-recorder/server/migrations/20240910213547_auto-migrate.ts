import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('sampler_demographic', table => {
    table.foreign('id').references('sampler.id')
  })
  {
    const rows = await knex.select('id', 'moca_score').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `moca_score`')
    await knex.raw("alter table `sampler_demographic` add column `moca_score` real null")
    for (let row of rows) {
      await knex('sampler_demographic').update({ moca_score: row.moca_score }).where({ id: row.id })
    }
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'moca_score').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `moca_score`')
    await knex.raw("alter table `sampler_demographic` add column `moca_score` integer null")
    for (let row of rows) {
      await knex('sampler_demographic').update({ moca_score: row.moca_score }).where({ id: row.id })
    }
  }
  await knex.schema.alterTable('sampler_demographic', table => {
    table.dropForeign('id')
  })
}

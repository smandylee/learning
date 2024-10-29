import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'residential_type').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `residential_type`')
    await knex.raw("alter table `sampler_demographic` add column `residential_type` text check (`residential_type` in ('living_alone','live_with_family','community_dwelling','institutionalized'))")
    for (let row of rows) {
      await knex('sampler_demographic').update({ residential_type: row.residential_type }).where({ id: row.id })
    }
  }
  {
    const rows = await knex.select('id', 'residential_type').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `residential_type`')
    await knex.raw("alter table `sampler_demographic` add column `residential_type` text null check(`residential_type` in ('living_alone','live_with_family','community_dwelling','institutionalized'))")
    for (let row of rows) {
      await knex('sampler_demographic').update({ residential_type: row.residential_type }).where({ id: row.id })
    }
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'residential_type').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `residential_type`')
    await knex.raw("alter table `sampler_demographic` add column `residential_type` text null check(`residential_type` in ('living_along','live_with_family','community_dwelling','institutionalized'))")
    for (let row of rows) {
      await knex('sampler_demographic').update({ residential_type: row.residential_type }).where({ id: row.id })
    }
  }
  {
    const rows = await knex.select('id', 'residential_type').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `residential_type`')
    await knex.raw("alter table `sampler_demographic` add column `residential_type` text check (`residential_type` in ('living_along','live_with_family','community_dwelling','institutionalized'))")
    for (let row of rows) {
      await knex('sampler_demographic').update({ residential_type: row.residential_type }).where({ id: row.id })
    }
  }
}

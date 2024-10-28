import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  {
    await knex.raw('alter table `sampler_demographic` drop column `moca_corrected_percentile`')
    await knex.raw("alter table `sampler_demographic` add column `moca_corrected_percentile` text null check(`moca_corrected_percentile` in ('>16th','≤16th','≤7th','≤2nd'))")
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'moca_corrected_percentile').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `moca_corrected_percentile`')
    await knex.raw("alter table `sampler_demographic` add column `moca_corrected_percentile` real null")
    for (let row of rows) {
      await knex('sampler_demographic').update({ moca_corrected_percentile: row.moca_corrected_percentile }).where({ id: row.id })
    }
  }
}

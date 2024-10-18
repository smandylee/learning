import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw("alter table `sampler_demographic` add column `diet_consumed_liquid` text null check(`diet_consumed_liquid` in ('liquid_0','liquid_1','liquid_2','liquid_3','liquid_4'))")
  await knex.raw("alter table `sampler_demographic` add column `diet_consumed_solid` text null check(`diet_consumed_solid` in ('solid_4','solid_5','solid_6','solid_7'))")

  let rows = await knex('sampler_demographic').select('id', 'diet_consumed')
  for (let row of rows) {
    let diet_consumed: string | null = row.diet_consumed
    if (diet_consumed?.startsWith('liquid')) {
      await knex('sampler_demographic').where('id', row.id).update('diet_consumed_liquid', diet_consumed)
    } else if (diet_consumed?.startsWith('solid')) {
      await knex('sampler_demographic').where('id', row.id).update('diet_consumed_solid', diet_consumed)
    }
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  let rows = await knex('sampler_demographic').select('id', 'diet_consumed_liquid', 'diet_consumed_solid')
  for (let row of rows) {
    let diet_consumed: string[] = []
    if (row.diet_consumed_liquid) {
      diet_consumed.push(row.diet_consumed_liquid)
    }
    if (row.diet_consumed_solid) {
      diet_consumed.push(row.diet_consumed_solid)
    }
    if (diet_consumed.length > 0) {
      await knex('sampler_demographic').where('id', row.id).update('diet_consumed', diet_consumed.join(','))
    }
  }

  await knex.raw('alter table `sampler_demographic` drop column `diet_consumed_solid`')
  await knex.raw('alter table `sampler_demographic` drop column `diet_consumed_liquid`')
}

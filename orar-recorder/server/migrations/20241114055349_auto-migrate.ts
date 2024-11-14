import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `file` add column `final_size` integer null')
  await knex.raw(/* sql */ `
  update file
  set final_size = compressed_size
  where compressed_size is not null
  `)
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `file` drop column `final_size`')
}

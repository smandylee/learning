import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('delete from `action_sample`') 
  await knex.raw('alter table `action_sample` add column `upload_time` integer not null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` drop column `upload_time`')
}

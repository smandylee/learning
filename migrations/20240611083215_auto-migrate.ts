import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` drop column `filename`')
  await knex.raw('alter table `action` add column `video_file` text null')
  await knex.raw('alter table `action` add column `cover_image` text null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` drop column `cover_image`')
  await knex.raw('alter table `action` drop column `video_file`')
  await knex.raw('alter table `action` add column `filename` text not null')
}

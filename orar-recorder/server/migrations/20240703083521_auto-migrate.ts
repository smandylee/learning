import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` drop column `video_file`')
  await knex.raw('alter table `action` add column `file_id` integer null references `file`(`id`)')
  await knex.raw('alter table `action` add column `voice_only` boolean null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` drop column `voice_only`')
  await knex.raw('alter table `action` drop column `file_id`')
  await knex.raw('alter table `action` add column `video_file` text null')
}

import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample_confidence` drop column `frames`')
  await knex.raw('alter table `action_sample_confidence` add column `no_crop_region_frames` integer not null')
  await knex.raw('alter table `action_sample_confidence` add column `no_keypoint_frames` integer not null')
  await knex.raw('alter table `action_sample_confidence` add column `recognized_frames` integer not null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample_confidence` drop column `recognized_frames`')
  await knex.raw('alter table `action_sample_confidence` drop column `no_keypoint_frames`')
  await knex.raw('alter table `action_sample_confidence` drop column `no_crop_region_frames`')
  await knex.raw('alter table `action_sample_confidence` add column `frames` integer not null')
}

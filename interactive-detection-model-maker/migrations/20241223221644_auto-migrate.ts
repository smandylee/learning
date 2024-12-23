import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `class` drop column `num_keypoints`')
  await knex.raw('alter table `keypoint_template` drop column `color`')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `keypoint_template` add column `color` text null')
  await knex.raw('alter table `class` add column `num_keypoints` integer not null')
}

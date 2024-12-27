import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `image` add column `no_bounding_box` boolean null')
  await knex.schema.alterTable('bounding_box', table => {
    table.renameColumn('no_keypoints', 'no_keypoint')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('bounding_box', table => {
    table.renameColumn('no_keypoint', 'no_keypoints')
  })
  await knex.raw('alter table `image` drop column `no_bounding_box`')
}

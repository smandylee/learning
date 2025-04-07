import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('service_user'))) {
    await knex.schema.createTable('service_user', table => {
      table.increments('id')
      table.integer('user_id').unsigned().notNullable().references('user.id')
      table.integer('birthday_year').nullable()
      table.integer('birthday_month').nullable()
      table.integer('birthday_day').nullable()
      table.integer('address_id').unsigned().nullable().references('address.id')
      table.integer('clinician_id').unsigned().nullable().references('clinician.id')
      table.text('code').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('diagnosis_report'))) {
    await knex.schema.createTable('diagnosis_report', table => {
      table.increments('id')
      table.integer('service_user_id').unsigned().notNullable().references('service_user.id')
      table.integer('diagnosis_time').notNullable()
      table.specificType('tongue_strength_score', 'real').nullable()
      table.specificType('tongue_rom_score', 'real').nullable()
      table.specificType('tongue_coordination_score', 'real').nullable()
      table.specificType('lips_strength_score', 'real').nullable()
      table.specificType('lips_rom_score', 'real').nullable()
      table.specificType('lips_coordination_score', 'real').nullable()
      table.specificType('jaw_strength_score', 'real').nullable()
      table.specificType('jaw_rom_score', 'real').nullable()
      table.specificType('jaw_coordination_score', 'real').nullable()
      table.text('remark').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('relative'))) {
    await knex.schema.createTable('relative', table => {
      table.increments('id')
      table.integer('service_user_id').unsigned().notNullable().references('service_user.id')
      table.text('relationship').nullable()
      table.text('nickname').nullable()
      table.text('fullname').nullable()
      table.text('tel').nullable()
      table.text('email').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('action_perform'))) {
    await knex.schema.createTable('action_perform', table => {
      table.increments('id')
      table.integer('action_id').unsigned().notNullable().references('action.id')
      table.integer('service_user_id').unsigned().notNullable().references('service_user.id')
      table.boolean('is_diagnosis').nullable()
      table.boolean('is_training').nullable()
      table.integer('submit_time').notNullable()
      table.integer('duration').notNullable()
      table.binary('timestamps').nullable()
      table.binary('face_landmarks').nullable()
      table.binary('face_blendshapes').nullable()
      table.binary('tongue_landmarks').nullable()
      table.specificType('score', 'real').nullable()
      table.boolean('is_final').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('diagnosis_report_action'))) {
    await knex.schema.createTable('diagnosis_report_action', table => {
      table.increments('id')
      table.integer('diagnosis_report_id').unsigned().notNullable().references('diagnosis_report.id')
      table.integer('action_id').unsigned().notNullable().references('action.id')
      table.text('remark').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('training_plan'))) {
    await knex.schema.createTable('training_plan', table => {
      table.increments('id')
      table.integer('service_user_id').unsigned().notNullable().references('service_user.id')
      table.integer('action_id').unsigned().notNullable().references('action.id')
      table.integer('days_per_week').notNullable()
      table.integer('times_per_day').notNullable()
      table.specificType('target_score', 'real').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('vital_signs'))) {
    await knex.schema.createTable('vital_signs', table => {
      table.increments('id')
      table.integer('service_user_id').unsigned().notNullable().references('service_user.id')
      table.specificType('start_blood_oxygen', 'real').nullable()
      table.specificType('start_heart_rate', 'real').nullable()
      table.specificType('end_blood_oxygen', 'real').nullable()
      table.specificType('end_heart_rate', 'real').nullable()
      table.integer('start_time').notNullable()
      table.integer('end_time').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('vital_signs')
  await knex.schema.dropTableIfExists('training_plan')
  await knex.schema.dropTableIfExists('diagnosis_report_action')
  await knex.schema.dropTableIfExists('action_perform')
  await knex.schema.dropTableIfExists('relative')
  await knex.schema.dropTableIfExists('diagnosis_report')
  await knex.schema.dropTableIfExists('service_user')
}

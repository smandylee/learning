import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('sampler_demographic'))) {
    await knex.schema.createTable('sampler_demographic', table => {
      table.increments('id')
      table.text('name_zh').nullable()
      table.enum('gender', ['male', 'female', 'others']).nullable()
      table.text('gender_others').nullable()
      table.text('nationality').nullable()
      table.text('date_of_birth').nullable()
      table.enum('state_of_employment', ['employed', 'unemployed', 'retired', 'others']).nullable()
      table.text('state_of_employment_others').nullable()
      table.text('occupation').nullable()
      table.enum('economic_status', ['1', '2', '3', '4', '5']).nullable()
      table.enum('marital_status', ['single', 'married', 'divorced', 'widowed', 'separated', 'others']).nullable()
      table.text('marital_status_others').nullable()
      table.enum('residential_type', ['live_with_family', 'community_dwelling', 'institutionalized']).nullable()
      table.enum('level_of_dependence_in_adl', ['independent', 'partially_dependent', 'totally_dependent']).nullable()
      table.enum('education_level', ['below_primary_school', 'primary_school', 'secondary_school', 'tertiary_education_or_above']).nullable()
      table.enum('literacy', ['literate', 'illiterate']).nullable()
      table.integer('literacy_year').nullable()
      table.json('medical_history').nullable()
      table.text('medical_history_others').nullable()
      table.enum('use_of_denture_occlusion', ['nil', 'partial_upper', 'partial_lower', 'full']).nullable()
      table.integer('num_of_occluded_teeth_pair').nullable()
      table.integer('moca_score').nullable()
      table.enum('diet_consumed', ['liquid_0', 'liquid_1', 'liquid_2', 'liquid_3', 'liquid_4', 'solid_4', 'solid_5', 'solid_6', 'solid_7']).nullable()
      table.text('diet_consumed_remarks').nullable()
      table.enum('inclusion_in_main_study', ['yes', 'no']).nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('sampler_demographic')
}

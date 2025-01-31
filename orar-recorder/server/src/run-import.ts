import { importCsvToDatabase } from './import/csv-to-db'

async function runImport() {
  try {
    await importCsvToDatabase()
    console.log('CSV import completed successfully.')
  } catch (error) {
    console.error('Error during CSV import:', error)
  }
}

// Execute the import function
runImport()

import { morphDatabase } from 'idb-migration'
import {
  DBSchema,
  IDBPObjectStore,
  IDBPTransaction,
  IndexNames,
  openDB,
  StoreNames,
} from 'idb'
import { showErrorToast } from './alert'

type DBTypes = {
  'video-store': VideoRow
}

export type VideoRow = {
  id: number | string
  sampler_code: string
  action_id: number
  video_blob: Blob
  original_filename: string | null
}

export type VideoStorage = Awaited<ReturnType<typeof getVideoStorage>>

let dbName = 'video-db'

async function initDatabase() {
  let db = await morphDatabase<DBTypes>({
    db_name: dbName,
    object_stores: [
      {
        store_name: 'video-store',
        key_path: 'id',
        auto_increment: false,
        indexes: [
          {
            key_path: 'sampler_code',
            unique: false,
            multi_entry: false,
          },
          {
            key_path: 'action_id',
            unique: false,
            multi_entry: false,
          },
        ],
      },
    ],
  })
  return db
}

async function getVideoStorage() {
  console.log('[storage] init database', { dbName })
  let db = await initDatabase()
  console.log('[storage] opened database', { db })
  async function runTransaction<T>(
    fn: (
      videoStore: IDBPObjectStore<
        DBTypes,
        string[],
        'video-store',
        'readwrite'
      >,
    ) => Promise<T>,
  ) {
    let tx: IDBPTransaction<DBTypes, string[], 'readwrite'>
    try {
      tx = db.transaction(['video-store'], 'readwrite')
    } catch (error) {
      let message = String(error)
      if (
        !message.includes('The database connection is clos') &&
        !message.includes(
          'Connection to Indexed Database server lost. Refresh the page to try again',
        )
      ) {
        throw error
      }
      showErrorToast('Refreshing Video Storage...')
      try {
        db.close()
      } catch (error) {
        // ignore the error
      }
      db = await initDatabase()
      tx = db.transaction(['video-store'], 'readwrite')
    }
    try {
      let videoStore = tx.objectStore<'video-store'>('video-store')
      let result = await fn(videoStore)
      tx.commit()
      return result
    } catch (error) {
      tx.abort()
      throw error
    }
  }
  async function storeVideo(row: Omit<VideoRow, 'id'>) {
    return await runTransaction(async videoStore => {
      let id = crypto.randomUUID()
      let videoRow: VideoRow = { id, ...row }
      try {
        // for android
        await videoStore.put(videoRow)
      } catch (error) {
        // for iPhone compat
        await videoStore.put(videoRow, id)
      }
      return videoRow
    })
  }
  async function getAllVideoKeys() {
    return await runTransaction(async videoStore => {
      let keys = await videoStore.getAllKeys()
      return keys.map(key => +key || key) as Array<number | string>
    })
  }
  async function getVideo(id: number | string) {
    return await runTransaction(async videoStore => {
      let row = await videoStore.get(id)
      console.log({ row })
      return row as VideoRow
    })
  }
  async function delVideo(id: number | string) {
    return await runTransaction(async videoStore => {
      await videoStore.delete(id)
    })
  }
  return {
    storeVideo,
    getAllVideoKeys,
    getVideo,
    delVideo,
  }
}

export let videoStoragePromise = getVideoStorage()

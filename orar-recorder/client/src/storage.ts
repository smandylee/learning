import { IDBPObjectStore, IDBPTransaction, openDB } from 'idb'

export type VideoRow = {
  id: number | string
  sampler_code: string
  action_id: number
  video_blob: Blob
}

export type VideoStorage = Awaited<ReturnType<typeof getVideoStorage>>

async function getVideoStorage() {
  let dbName = 'video-db'
  let dbVersion = 5
  let db = await openDatabase()
  async function openDatabase() {
    return await openDB<VideoRow>(dbName, dbVersion, {
      async upgrade(database, oldVersion, newVersion, transaction, event) {
        // create object store for videos
        if (newVersion == 1) {
          let videoStore = database.createObjectStore('video-store', {
            keyPath: 'id',
          })
          videoStore.createIndex('sampler_code', 'sampler_code')
          videoStore.createIndex('action_id', 'action_id')
          videoStore.createIndex('video_blob', 'video_blob')
        }
        // no need to index video_blob
        if (oldVersion == 1) {
          let videoStore = transaction.objectStore('video-store')
          videoStore.deleteIndex('video_blob')
          transaction.commit()
        }
        // re-create the database, one iPhone failed to get the object store
        if (oldVersion == 2) {
          try {
            let videoStore = transaction.db.createObjectStore('video-store')
            // store not exist previously
            videoStore.createIndex('sampler_code', 'sampler_code')
            videoStore.createIndex('action_id', 'action_id')
          } catch (error) {
            // store already exist
          }
          transaction.commit()
        }
        // last created object store didn't specify the keyPath
        if (oldVersion == 3 || oldVersion == 4) {
          let videoStore = transaction.db.createObjectStore('video-store')
          let count = await videoStore.count()
          if (count == 0) {
            transaction.db.deleteObjectStore('video-store')
            videoStore = transaction.db.createObjectStore('video-store', {
              keyPath: 'id',
            })
            videoStore.createIndex('sampler_code', 'sampler_code')
            videoStore.createIndex('action_id', 'action_id')
            transaction.commit()
          }
        }
      },
    })
  }
  async function runTransaction<T>(
    fn: (
      videoStore: IDBPObjectStore<
        VideoRow,
        string[],
        'video-store',
        'readwrite'
      >,
    ) => Promise<T>,
  ) {
    let tx: IDBPTransaction<VideoRow, string[], 'readwrite'>
    try {
      tx = db.transaction(['video-store'], 'readwrite')
    } catch (error) {
      let message = String(error)
      if (!message.includes('The database connection is clos')) {
        throw error
      }
      db = await openDatabase()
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

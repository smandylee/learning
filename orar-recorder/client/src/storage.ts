import { IDBPObjectStore, IDBPTransaction, openDB } from 'idb'

export type VideoRow = {
  id: number | string
  sampler_code: string
  action_id: number
  video_blob: Blob
  original_filename: string | null
}

export type VideoStorage = Awaited<ReturnType<typeof getVideoStorage>>

async function getVideoStorage() {
  let dbName = 'video-db'
  let dbVersion = 10
  let db = await openDatabase()
  async function openDatabase() {
    return await openDB<VideoRow>(dbName, dbVersion, {
      async upgrade(database, oldVersion, newVersion, transaction, event) {
        console.log('indexedDB', { oldVersion, newVersion })

        // create video-store if not exist
        try {
          let videoStore = transaction.db.createObjectStore('video-store', {
            keyPath: 'id',
          })
        } catch (error) {
          // the video-store is already created
        }

        // setup index
        try {
          let videoStore = transaction.objectStore('video-store')
          videoStore.createIndex('sampler_code', 'sampler_code')
          videoStore.createIndex('action_id', 'action_id')
        } catch (error) {
          // the index is already created
        }

        // remove index of video_blob
        try {
          let videoStore = transaction.objectStore('video-store')
          videoStore.deleteIndex('video_blob')
        } catch (error) {
          // the index is already deleted
        }

        transaction.commit()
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

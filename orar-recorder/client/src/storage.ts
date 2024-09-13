import { IDBPObjectStore, IDBPTransaction, openDB } from 'idb'

export type VideoRow = {
  id: number
  sampler_code: string
  action_id: number
  video_blob: Blob
}

export type VideoStorage = Awaited<ReturnType<typeof getVideoStorage>>

async function getVideoStorage() {
  let dbName = 'video-db'
  let dbVersion = 2
  let db = await openDatabase()
  async function openDatabase() {
    return await openDB<VideoRow>(dbName, dbVersion, {
      upgrade(database, oldVersion, newVersion, transaction, event) {
        if (newVersion == 1) {
          let videoStore = database.createObjectStore('video-store', {
            keyPath: 'id',
          })
          videoStore.createIndex('sampler_code', 'sampler_code')
          videoStore.createIndex('action_id', 'action_id')
          videoStore.createIndex('video_blob', 'video_blob')
        }
        if (oldVersion == 1) {
          let videoStore = transaction.objectStore('video-store')
          videoStore.deleteIndex('video_blob')
          transaction.commit()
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
      let keys = await videoStore.getAllKeys()
      console.log({ keys })
      let id = [0, ...keys].map(key => +key).sort((a, b) => b - a)[0] + 1
      let videoRow: VideoRow = { id, ...row }
      await videoStore.put(videoRow)
      return videoRow
    })
  }
  async function getAllVideoKeys() {
    return await runTransaction(async videoStore => {
      let keys = await videoStore.getAllKeys()
      console.log({ keys })
      return keys.map(key => +key) as number[]
    })
  }
  async function getVideo(id: number) {
    return await runTransaction(async videoStore => {
      let row = await videoStore.get(id)
      console.log({ row })
      return row as VideoRow
    })
  }
  async function delVideo(id: number) {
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

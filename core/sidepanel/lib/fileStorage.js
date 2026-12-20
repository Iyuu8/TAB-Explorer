import { makeId } from "./utils.js"

const DB_NAME = "TabExplorerFilesDB"
const DB_VERSION = 1
const STORE_NAME = "files"

let dbPromise = null

function getDB() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      resolve(null)
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = (e) => {
      const db = e.target.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" })
        store.createIndex("deletedAt", "deletedAt", { unique: false })
        store.createIndex("createdAt", "createdAt", { unique: false })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => {
      console.error("[TabExplorer DB] Failed to open IndexedDB:", request.error)
      resolve(null)
    }
  })
  return dbPromise
}

export async function saveFileRecord({ id, name, type, size, blob, createdAt, originalPath }) {
  const db = await getDB()
  if (!db) return null
  const recordId = id || makeId()
  const record = {
    id: recordId,
    name: name || "Untitled File",
    type: type || (blob && blob.type) || "application/octet-stream",
    size: size != null ? size : (blob ? blob.size : 0),
    blob: blob,
    originalPath: originalPath || "",
    createdAt: createdAt || Date.now(),
    deletedAt: null
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite")
    const store = tx.objectStore(STORE_NAME)
    const req = store.put(record)
    req.onsuccess = () => resolve(record)
    req.onerror = () => {
      console.error("[TabExplorer DB] saveFileRecord error:", req.error)
      reject(req.error)
    }
  })
}

export async function saveFileRecords(records = []) {
  if (!records || !records.length) return []
  const db = await getDB()
  if (!db) return []

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite")
    const store = tx.objectStore(STORE_NAME)
    const saved = []
    for (const r of records) {
      const recordId = r.id || makeId()
      const record = {
        id: recordId,
        name: r.name || "Untitled File",
        type: r.type || (r.blob && r.blob.type) || "application/octet-stream",
        size: r.size != null ? r.size : (r.blob ? r.blob.size : 0),
        blob: r.blob,
        originalPath: r.originalPath || "",
        createdAt: r.createdAt || Date.now(),
        deletedAt: null
      }
      store.put(record)
      saved.push(record)
    }
    tx.oncomplete = () => resolve(saved)
    tx.onerror = () => {
      console.error("[TabExplorer DB] saveFileRecords batch error:", tx.error)
      reject(tx.error)
    }
  })
}

export async function getFileRecord(id) {
  if (!id) return null
  const db = await getDB()
  if (!db) return null

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly")
    const store = tx.objectStore(STORE_NAME)
    const req = store.get(id)
    req.onsuccess = () => resolve(req.result || null)
    req.onerror = () => {
      console.error("[TabExplorer DB] getFileRecord error:", req.error)
      reject(req.error)
    }
  })
}

export async function markFilesDeleted(ids = []) {
  if (!ids || !ids.length) return
  const db = await getDB()
  if (!db) return

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite")
    const store = tx.objectStore(STORE_NAME)
    const now = Date.now()

    let pending = ids.length
    const done = () => {
      pending -= 1
      if (pending <= 0) resolve()
    }

    ids.forEach((id) => {
      const getReq = store.get(id)
      getReq.onsuccess = () => {
        const item = getReq.result
        if (item) {
          item.deletedAt = now
          store.put(item).onsuccess = done
          store.put(item).onerror = done
        } else {
          done()
        }
      }
      getReq.onerror = done
    })
  })
}

export async function markFilesRestored(ids = []) {
  if (!ids || !ids.length) return
  const db = await getDB()
  if (!db) return

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite")
    const store = tx.objectStore(STORE_NAME)

    let pending = ids.length
    const done = () => {
      pending -= 1
      if (pending <= 0) resolve()
    }

    ids.forEach((id) => {
      const getReq = store.get(id)
      getReq.onsuccess = () => {
        const item = getReq.result
        if (item) {
          item.deletedAt = null
          store.put(item).onsuccess = done
          store.put(item).onerror = done
        } else {
          done()
        }
      }
      getReq.onerror = done
    })
  })
}

export async function duplicateFileRecord(sourceId, newId) {
  if (!sourceId) return null
  const source = await getFileRecord(sourceId)
  if (!source) return null

  const clonedId = newId || makeId()
  return await saveFileRecord({
    id: clonedId,
    name: source.name,
    type: source.type,
    size: source.size,
    blob: source.blob,
    originalPath: source.originalPath,
    createdAt: Date.now()
  })
}

export async function updateFileRecordName(id, newName) {
  if (!id || !newName) return
  const db = await getDB()
  if (!db) return

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite")
    const store = tx.objectStore(STORE_NAME)
    const req = store.get(id)
    req.onsuccess = () => {
      const item = req.result
      if (item) {
        item.name = newName.trim()
        store.put(item).onsuccess = () => resolve(item)
      } else {
        resolve(null)
      }
    }
    req.onerror = () => resolve(null)
  })
}

export async function purgeOrphanFiles(referencedIdsSet) {
  const db = await getDB()
  if (!db) return 0
  const keepSet = referencedIdsSet instanceof Set ? referencedIdsSet : new Set(referencedIdsSet || [])

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite")
    const store = tx.objectStore(STORE_NAME)
    const req = store.openCursor()
    let purgedCount = 0

    req.onsuccess = (e) => {
      const cursor = e.target.result
      if (cursor) {
        const record = cursor.value
        if (!keepSet.has(record.id)) {
          cursor.delete()
          purgedCount += 1
        }
        cursor.continue()
      } else {
        resolve(purgedCount)
      }
    }
    req.onerror = () => resolve(0)
  })
}

export function readLocalFileBlob(fileUrl) {
  return new Promise((resolve) => {
    if (!fileUrl) {
      resolve(null)
      return
    }
    let cleanUrl = fileUrl.trim().replace(/^["']|["']$/g, "")
    if (/^[a-zA-Z]:[/\\]/.test(cleanUrl)) {
      cleanUrl = `file:///${cleanUrl.replace(/\\/g, "/")}`
    } else if (!cleanUrl.startsWith("file://") && cleanUrl.startsWith("/")) {
      cleanUrl = `file://${cleanUrl}`
    }
    try {
      const xhr = new XMLHttpRequest()
      xhr.open("GET", encodeURI(cleanUrl), true)
      xhr.responseType = "blob"
      xhr.timeout = 5000
      xhr.onload = () => {
        if (xhr.response && xhr.response.size > 0) {
          resolve(xhr.response)
        } else if (xhr.status === 200 || xhr.status === 0) {
          resolve(xhr.response || null)
        } else {
          resolve(null)
        }
      }
      xhr.onerror = () => resolve(null)
      xhr.ontimeout = () => resolve(null)
      xhr.send()
    } catch {
      resolve(null)
    }
  })
}

export async function backupLocalFile(fileUrl, preferredId) {
  if (!fileUrl) return null
  let cleanUrl = fileUrl.trim().replace(/^["']|["']$/g, "")
  if (/^[a-zA-Z]:[/\\]/.test(cleanUrl)) {
    cleanUrl = `file:///${cleanUrl.replace(/\\/g, "/")}`
  } else if (!cleanUrl.startsWith("file://") && cleanUrl.startsWith("/")) {
    cleanUrl = `file://${cleanUrl}`
  }
  try {
    let blob = await readLocalFileBlob(cleanUrl)
    if (!blob) {
      try {
        const encoded = encodeURI(cleanUrl)
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 3500)
        const res = await fetch(encoded, { method: "GET", signal: controller.signal })
        clearTimeout(timer)
        if (res.ok || res.status === 200 || res.status === 0) {
          blob = await res.blob()
        }
      } catch {}
    }

    if (!blob) {
      return null
    }

    let name = "file"
    try {
      name = decodeURIComponent(cleanUrl.split(/[/\\]/).pop() || "file")
    } catch {
      name = cleanUrl.split(/[/\\]/).pop() || "file"
    }

    const id = preferredId || makeId()
    await saveFileRecord({
      id,
      name,
      type: blob.type || "application/octet-stream",
      size: blob.size,
      blob,
      originalPath: cleanUrl,
      createdAt: Date.now()
    })
    return id
  } catch (err) {
    console.warn("[TabExplorer] backupLocalFile could not fetch local file:", err)
    return null
  }
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    if (!blob) {
      resolve("")
      return
    }
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result || "")
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export async function dataUrlToBlob(dataUrl) {
  if (!dataUrl) return null
  try {
    const res = await fetch(dataUrl)
    return await res.blob()
  } catch (err) {
    console.warn("[TabExplorer DB] dataUrlToBlob error:", err)
    return null
  }
}

export async function exportAllActiveFiles(referencedIds = []) {
  const db = await getDB()
  if (!db) return []

  const idSet = new Set(referencedIds || [])
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readonly")
    const store = tx.objectStore(STORE_NAME)
    const req = store.openCursor()
    const records = []

    req.onsuccess = (e) => {
      const cursor = e.target.result
      if (cursor) {
        const val = cursor.value
        if (idSet.size === 0 || idSet.has(val.id)) {
          if (!val.deletedAt || idSet.has(val.id)) {
            records.push(val)
          }
        }
        cursor.continue()
      } else {
        Promise.all(
          records.map(async (rec) => {
            try {
              const dataUrl = rec.blob ? await blobToBase64(rec.blob) : ""
              return {
                id: rec.id,
                name: rec.name || "Untitled",
                type: rec.type || "application/octet-stream",
                size: rec.size || 0,
                originalPath: rec.originalPath || "",
                createdAt: rec.createdAt || Date.now(),
                dataUrl: dataUrl
              }
            } catch (err) {
              console.warn("[TabExplorer DB] export file error for", rec.id, err)
              return null
            }
          })
        ).then((exported) => resolve(exported.filter(Boolean)))
      }
    }
    req.onerror = () => resolve([])
  })
}

export async function importFilesFromBackup(filesList = []) {
  if (!Array.isArray(filesList) || !filesList.length) return 0
  let importedCount = 0

  for (const item of filesList) {
    if (!item || !item.id) continue
    try {
      let blob = null
      if (item.dataUrl) {
        blob = await dataUrlToBlob(item.dataUrl)
      }
      if (blob) {
        await saveFileRecord({
          id: item.id,
          name: item.name,
          type: item.type || blob.type,
          size: item.size != null ? item.size : blob.size,
          blob: blob,
          originalPath: item.originalPath || "",
          createdAt: item.createdAt || Date.now()
        })
        importedCount += 1
      }
    } catch (err) {
      console.warn("[TabExplorer DB] importFilesFromBackup error for item:", item.id, err)
    }
  }

  return importedCount
}

export async function getFilesSizeMap() {
  const db = await getDB()
  if (!db) return new Map()
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readonly")
    const store = tx.objectStore(STORE_NAME)
    const req = store.openCursor()
    const sizeMap = new Map()
    req.onsuccess = (e) => {
      const cursor = e.target.result
      if (cursor) {
        const val = cursor.value
        if (!val.deletedAt) {
          const sz = val.size != null ? val.size : (val.blob ? val.blob.size : 0)
          sizeMap.set(val.id, sz)
        }
        cursor.continue()
      } else {
        resolve(sizeMap)
      }
    }
    req.onerror = () => resolve(new Map())
  })
}

export async function getTotalStoredFilesSize() {
  const sizeMap = await getFilesSizeMap()
  let totalBytes = 0
  for (const sz of sizeMap.values()) {
    totalBytes += sz
  }
  return { totalBytes, count: sizeMap.size, sizeMap }
}

export async function findFileRecordByPath(filePath) {
  if (!filePath) return null
  const db = await getDB()
  if (!db) return null

  const clean = (p) => {
    if (!p) return ""
    let s = String(p).trim().replace(/^["']|["']$/g, "").replace(/\\/g, "/")
    try { s = decodeURIComponent(s) } catch {}
    s = s.replace(/^file:\/{1,3}/i, "")
    s = s.replace(/^([a-zA-Z]):/, (_, d) => d.toLowerCase() + ":")
    return s.toLowerCase().trim()
  }

  const targetPath = clean(filePath)
  const targetName = targetPath.split("/").pop()

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readonly")
    const store = tx.objectStore(STORE_NAME)
    const req = store.openCursor()
    let nameMatch = null

    req.onsuccess = (e) => {
      const cursor = e.target.result
      if (cursor) {
        const rec = cursor.value
        if (!rec.deletedAt && rec.blob) {
          const recPath = clean(rec.originalPath)
          if (recPath && recPath === targetPath) {
            resolve(rec)
            return
          }
          if (targetName && rec.name && clean(rec.name) === targetName) {
            nameMatch = rec
          }
        }
        cursor.continue()
      } else {
        resolve(nameMatch)
      }
    }
    req.onerror = () => resolve(null)
  })
}

// In-memory cache of File objects and Blob URLs for synchronous HTML5 drag-and-drop
const fileObjectCache = new Map()

export async function prefetchFileForLink(link) {
  if (!link) return null
  const cacheKey = typeof link === "string" ? link : (link.id || link.url || link.fileId || link.backupFileId)
  if (!cacheKey) return null

  if (fileObjectCache.has(cacheKey)) {
    return fileObjectCache.get(cacheKey)
  }

  try {
    let record = null

    // 1. Check link.fileId
    if (link.fileId) {
      record = await getFileRecord(link.fileId)
    }

    // 2. Check link.backupFileId
    if ((!record || !record.blob) && link.backupFileId) {
      record = await getFileRecord(link.backupFileId)
    }

    // 3. Check viewer URL id parameter
    const urlStr = typeof link === "string" ? link : (link.url || "")
    if ((!record || !record.blob) && urlStr.includes("tabs/viewer.html")) {
      try {
        const urlObj = new URL(urlStr, "chrome-extension://dummy/")
        const fid = urlObj.searchParams.get("id")
        if (fid) record = await getFileRecord(fid)
      } catch {}
    }

    // 4. Match by path or filename in IndexedDB
    if (!record || !record.blob) {
      const targetPath = (link && link.originalPath) || urlStr || (link && link.title)
      if (targetPath) {
        record = await findFileRecordByPath(targetPath)
      }
    }

    // 5. If disk file readable via readLocalFileBlob
    if ((!record || !record.blob) && urlStr && (urlStr.startsWith("file://") || /^[a-zA-Z]:[/\\]/.test(urlStr))) {
      try {
        const blob = await readLocalFileBlob(urlStr)
        if (blob) {
          let name = "file"
          try {
            name = decodeURIComponent(urlStr.split(/[/\\]/).pop() || "file")
          } catch {
            name = urlStr.split(/[/\\]/).pop() || "file"
          }
          record = {
            id: makeId(),
            name,
            type: blob.type || "application/octet-stream",
            size: blob.size,
            blob,
            originalPath: urlStr
          }
        }
      } catch {}
    }

    if (record && record.blob) {
      const fileName = record.name || (link && link.title) || "file"
      const fileType = record.type || record.blob.type || "application/octet-stream"
      const file = new File([record.blob], fileName, {
        type: fileType,
        lastModified: record.createdAt || Date.now()
      })
      const blobUrl = URL.createObjectURL(record.blob)
      let base64 = ""
      try {
        base64 = await blobToBase64(record.blob)
      } catch {}
      const cachedEntry = { file, blobUrl, record, base64 }

      fileObjectCache.set(cacheKey, cachedEntry)
      if (link.id) fileObjectCache.set(link.id, cachedEntry)
      if (link.url) fileObjectCache.set(link.url, cachedEntry)
      if (link.fileId) fileObjectCache.set(link.fileId, cachedEntry)
      if (link.backupFileId) fileObjectCache.set(link.backupFileId, cachedEntry)
      if (record.id) fileObjectCache.set(record.id, cachedEntry)
      if (link.originalPath) fileObjectCache.set(link.originalPath, cachedEntry)

      return cachedEntry
    }
  } catch (err) {
    console.warn("[TabExplorer] prefetchFileForLink error:", err)
  }
  return null
}

export function getCachedFileForLink(link) {
  if (!link) return null
  const key = typeof link === "string" ? link : (link.id || link.url || link.fileId || link.backupFileId)
  if (!key) return null
  return (
    fileObjectCache.get(key) ||
    (link.id && fileObjectCache.get(link.id)) ||
    (link.url && fileObjectCache.get(link.url)) ||
    (link.fileId && fileObjectCache.get(link.fileId)) ||
    (link.backupFileId && fileObjectCache.get(link.backupFileId)) ||
    null
  )
}

export async function batchPrefetchFiles(linksList) {
  if (!Array.isArray(linksList) || !linksList.length) return
  const promises = linksList.map((l) => prefetchFileForLink(l))
  await Promise.all(promises)
}

export function clearFileCache() {
  for (const entry of fileObjectCache.values()) {
    if (entry && entry.blobUrl) {
      try { URL.revokeObjectURL(entry.blobUrl) } catch {}
    }
  }
  fileObjectCache.clear()
}




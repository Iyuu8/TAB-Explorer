// Shared constants & small helpers used across the TabExplorer side panel.

export const BATCH_SIZE = 20
export const BATCH_DELAY_MS = 300
export const MAX_HISTORY = 50

export const FOLDER_PALETTE = ["#2B2B2B", "#1f3a63", "#2f6b3a", "#7a3b2e", "#5a3b7a", "#2e6b6b"]
export const LINK_ICON_OPTIONS = [
  { label: "Auto", value: "" },
  { label: "ChatGPT", value: faviconUrl("chatgpt.com") },
  { label: "Claude", value: faviconUrl("claude.ai") },
  { label: "Gemini", value: faviconUrl("gemini.google.com") },
  { label: "DeepSeek", value: faviconUrl("deepseek.com") },
  { label: "Kimi", value: faviconUrl("kimi.moonshot.cn") },
  { label: "YouTube", value: faviconUrl("youtube.com") },
  { label: "Google Drive", value: faviconUrl("drive.google.com") },
  { label: "Gmail", value: faviconUrl("mail.google.com") },
  { label: "Google", value: faviconUrl("google.com") },
  { label: "Facebook", value: faviconUrl("facebook.com") },
  { label: "Instagram", value: faviconUrl("instagram.com") },
  { label: "LinkedIn", value: faviconUrl("linkedin.com") },
  { label: "GitHub", value: faviconUrl("github.com") },
  { label: "Notion", value: faviconUrl("notion.so") }
]

export function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID()
  return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export function faviconUrl(domain) {
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`
}


export function cleanCorruptedUrl(raw = "") {
  if (!raw || typeof raw !== "string") return ""
  let str = raw.trim().replace(/^["']|["']$/g, "")
  const match = str.match(/((?:https?|chrome|chrome-extension|edge|about):\/\/.+)$/i)
  if (match) {
    return match[1]
  }
  return str
}

export function isWebUrl(url = "") {
  if (!url || typeof url !== "string") return false
  const cleaned = cleanCorruptedUrl(url)
  const trimmed = cleaned.trim().replace(/^["']|["']$/g, "")
  if (/^(https?|chrome|chrome-extension|edge|about|javascript|data):\/\//i.test(trimmed)) {
    return true
  }
  if (/^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}(:\d+)?(\/.*)?$/i.test(trimmed) || /^localhost(:\d+)?(\/.*)?$/i.test(trimmed)) {
    return true
  }
  return false
}

export function normalizeLinkUrl(raw = "") {
  if (!raw || typeof raw !== "string") return ""
  let str = cleanCorruptedUrl(raw)
  str = str.replace(/^["']|["']$/g, "").trim()
  if (!str) return ""

  // Keep explicit web or extension protocols
  if (/^(https?|chrome|chrome-extension|edge|about):\/\//i.test(str)) {
    return str
  }

  // Windows drive letter: e.g. C:\path\to\file.ext or C:/path/to/file.ext
  if (/^[a-zA-Z]:[/\\]/.test(str)) {
    const forward = str.replace(/\\/g, "/")
    return `file:///${forward}`
  }

  // Windows UNC path: e.g. \\server\share\file.ext
  if (/^\\\\[^\\]/.test(str)) {
    const forward = str.replace(/\\/g, "/").replace(/^\/+/, "")
    return `file://${forward}`
  }

  // File URL with drive letter but only 2 slashes: file://C:/... -> file:///C:/...
  if (/^file:\/\/[a-zA-Z]:/i.test(str)) {
    return `file:///${str.slice(7).replace(/\\/g, "/")}`
  }

  // Starts with file: scheme
  if (/^file:/i.test(str)) {
    const withoutScheme = str.replace(/^file:\/*/i, "").replace(/\\/g, "/")
    if (/^[a-zA-Z]:/.test(withoutScheme)) {
      return `file:///${withoutScheme}`
    }
    return `file:///${withoutScheme.replace(/^\/+/, "")}`
  }

  // Absolute Unix / macOS path
  if (str.startsWith("/")) {
    return `file://${str}`
  }

  // Web address without scheme: e.g. domain.com or localhost:3000
  if (/^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}(:\d+)?(\/.*)?$/i.test(str) || /^localhost(:\d+)?(\/.*)?$/i.test(str)) {
    return `https://${str}`
  }

  return str
}

export function normalizeFileUrl(raw = "") {
  if (!raw || typeof raw !== "string") return ""
  const cleaned = cleanCorruptedUrl(raw)
  if (isWebUrl(cleaned)) {
    return normalizeLinkUrl(cleaned)
  }

  let str = cleaned.trim().replace(/^["']|["']$/g, "").trim()
  if (!str) return ""

  // Windows drive letter, UNC path, or Unix root path
  if (/^[a-zA-Z]:[/\\]/.test(str) || /^\\\\[^\\]/.test(str) || str.startsWith("/")) {
    return normalizeLinkUrl(str)
  }

  // Starts with file: scheme
  if (/^file:/i.test(str)) {
    return normalizeLinkUrl(str)
  }

  // Bare file name (e.g. document.pdf, photo.png)
  return `file:///${str.replace(/\\/g, "/")}`
}

export function isFileUrl(url = "") {
  if (!url || typeof url !== "string") return false
  const cleaned = cleanCorruptedUrl(url).trim().replace(/^["']|["']$/g, "").trim()
  if (!cleaned) return false
  if (cleaned.includes("tabs/viewer.html")) return true
  if (isWebUrl(cleaned)) return false
  if (/^file:/i.test(cleaned)) return true
  if (/^[a-zA-Z]:[/\\]/.test(cleaned)) return true
  if (/^\\\\[^\\]/.test(cleaned)) return true
  if (cleaned.startsWith("/")) return true

  const cleanNoQuery = cleaned.split("?")[0].split("#")[0]
  const lastPart = cleanNoQuery.split(/[/\\]/).pop() || ""
  if (/\.(pdf|png|jpe?g|gif|webp|svg|bmp|ico|mp4|webm|mkv|mov|avi|mp3|wav|ogg|flac|csv|xlsx?|docx?|pptx?|txt|md|json|zip|rar|7z|tar|gz|py|js|ts|html|css|cpp|java|c|rs|go|sh|bat)$/i.test(lastPart)) {
    return true
  }
  return false
}

export function isAbsoluteFileUrl(url = "") {
  if (!url || typeof url !== "string") return false
  const cleaned = cleanCorruptedUrl(url)
  if (isWebUrl(cleaned)) return false
  const trimmed = cleaned.trim().replace(/^["']|["']$/g, "")
  if (/^[a-zA-Z]:[/\\]/.test(trimmed)) return true
  if (/^\\\\[^\\]/.test(trimmed)) return true
  if (/^file:\/{2,3}([a-zA-Z]:|[a-zA-Z]%3A|\/\/)/i.test(trimmed)) return true
  if (/^file:\/{2,3}(Users|home|private|var|etc)\//i.test(trimmed)) return true
  return false
}

export async function checkFileExists(fileUrl) {
  if (!fileUrl) return false
  let cleanUrl = fileUrl.trim().replace(/^["']|["']$/g, "")

  if (isWebUrl(cleanUrl)) {
    try {
      const encoded = encodeURI(cleanUrl)
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 1500)
      const res = await fetch(encoded, { method: "HEAD", signal: controller.signal })
      clearTimeout(timer)
      return res.ok || res.status === 200
    } catch {
      return false
    }
  }

  cleanUrl = normalizeFileUrl(cleanUrl)
  if (cleanUrl.startsWith("file://")) {
    return new Promise((resolve) => {
      try {
        const xhr = new XMLHttpRequest()
        xhr.open("GET", encodeURI(cleanUrl), true)
        xhr.responseType = "blob"
        xhr.timeout = 2500
        xhr.onload = () => {
          if (xhr.response && xhr.response.size > 0) resolve(true)
          else if (xhr.status === 200 || xhr.status === 0) resolve(true)
          else resolve(false)
        }
        xhr.onerror = () => resolve(false)
        xhr.ontimeout = () => resolve(false)
        xhr.send()
      } catch {
        resolve(false)
      }
    })
  }

  return false
}

export async function resolveAbsoluteFileUrl(fileNameOrPath) {
  if (!fileNameOrPath || typeof fileNameOrPath !== "string") return fileNameOrPath
  const cleaned = cleanCorruptedUrl(fileNameOrPath)
  if (isWebUrl(cleaned)) {
    return normalizeLinkUrl(cleaned)
  }

  const trimmed = cleaned.trim().replace(/^["']|["']$/g, "")
  if (!trimmed) return ""

  // If already absolute, normalize and return
  if (isAbsoluteFileUrl(trimmed)) {
    return normalizeFileUrl(trimmed)
  }

  // Extract clean filename
  let baseName = trimmed
  if (/^file:\/{1,3}/i.test(baseName)) {
    try {
      baseName = decodeURIComponent(baseName.replace(/^file:\/{1,3}/i, ""))
    } catch {
      baseName = baseName.replace(/^file:\/{1,3}/i, "")
    }
  }
  baseName = baseName.replace(/^[/\\]+/, "").trim()
  if (!baseName) return trimmed

  const cleanBase = baseName.toLowerCase()

  // 1. Search in Chrome downloads database for an EXACT match of this file
  let foundDir = null
  if (typeof chrome !== "undefined" && chrome.downloads && typeof chrome.downloads.search === "function") {
    try {
      const itemsMap = new Map()
      const addItems = (list) => {
        if (Array.isArray(list)) {
          list.forEach((it) => {
            if (it && it.id != null && !itemsMap.has(it.id)) itemsMap.set(it.id, it)
          })
        }
      }

      // Strategy A: regex search for exact filename ending
      try {
        const escaped = baseName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        const regexResults = await new Promise((resolve) => {
          chrome.downloads.search({ filenameRegex: escaped + "$" }, (res) => resolve(res || []))
        })
        addItems(regexResults)
      } catch {}

      // Strategy B: query search
      try {
        const queryResults = await new Promise((resolve) => {
          chrome.downloads.search({ query: [baseName] }, (res) => resolve(res || []))
        })
        addItems(queryResults)
      } catch {}

      // Strategy C: query with word tokens if baseName had multiple words
      const words = baseName.replace(/[()]/g, "").split(/\s+/).filter(Boolean)
      if (words.length > 1) {
        try {
          const wordResults = await new Promise((resolve) => {
            chrome.downloads.search({ query: words }, (res) => resolve(res || []))
          })
          addItems(wordResults)
        } catch {}
      }

      // Strategy D: recent downloads (up to 100)
      try {
        const recentResults = await new Promise((resolve) => {
          chrome.downloads.search({ limit: 100, orderBy: ["-startTime"] }, (res) => resolve(res || []))
        })
        addItems(recentResults)
      } catch {}

      const allItems = Array.from(itemsMap.values())

      // Look for exact filename match
      const exactMatch = allItems.find((it) => {
        if (!it.filename) return false
        const itName = it.filename.split(/[/\\]/).pop().toLowerCase()
        return itName === cleanBase || decodeURIComponent(itName) === cleanBase
      })

      if (exactMatch && exactMatch.filename) {
        foundDir = exactMatch.filename.replace(/[/\\][^/\\]+$/, "")
        if (foundDir && typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ lastKnownBaseDir: foundDir })
        }
        return normalizeFileUrl(exactMatch.filename)
      }

      // Read recent downloads to discover base directory for testing
      for (const it of allItems) {
        if (it && it.filename) {
          foundDir = it.filename.replace(/[/\\][^/\\]+$/, "")
          break
        }
      }
    } catch (e) {
      console.warn("[TabExplorer] downloads search error:", e)
    }
  }

  // 2. Read lastKnownBaseDir from storage if not found from downloads
  if (!foundDir && typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    try {
      const { lastKnownBaseDir } = await chrome.storage.local.get("lastKnownBaseDir")
      if (lastKnownBaseDir) foundDir = lastKnownBaseDir
    } catch {}
  }

  // 3. Build candidate directories and test them ONLY if verified by checkFileExists
  const candidateDirs = []
  if (foundDir) {
    candidateDirs.push(foundDir)
    const parentDir = foundDir.replace(/[/\\][^/\\]+$/, "")
    if (parentDir && parentDir !== foundDir) {
      candidateDirs.push(`${parentDir}\\Desktop`)
      candidateDirs.push(`${parentDir}\\Downloads`)
      candidateDirs.push(`${parentDir}\\Documents`)
    }
  }

  for (const dir of candidateDirs) {
    const candidatePath = `${dir}\\${baseName}`
    const candidateUrl = normalizeFileUrl(candidatePath)
    if (await checkFileExists(candidateUrl)) {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ lastKnownBaseDir: dir })
      }
      return candidateUrl
    }
  }

  // NO HARDCODED FALLBACK! Never prepend foundDir unless confirmed!
  return normalizeFileUrl(trimmed)
}

export function extractDroppedItems(dataTransfer) {
  if (!dataTransfer) return { files: [], links: [] }
  const files = []
  const links = []

  const fileList = dataTransfer.files ? Array.from(dataTransfer.files) : []
  const items = dataTransfer.items ? Array.from(dataTransfer.items) : []

  let uriList = []
  try {
    const rawUriList = typeof dataTransfer.getData === "function" ? dataTransfer.getData("text/uri-list") : ""
    if (rawUriList) {
      uriList = rawUriList
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter((s) => s && !s.startsWith("#"))
    }
  } catch {}

  let plainLines = []
  try {
    const rawPlain = typeof dataTransfer.getData === "function" ? dataTransfer.getData("text/plain") : ""
    if (rawPlain) {
      plainLines = rawPlain
        .split(/\r?\n/)
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean)
    }
  } catch {}

  // 1. Native OS files dragged and dropped from File Explorer / Desktop
  if (fileList.length > 0) {
    fileList.forEach((file, index) => {
      const name = file.name || "Untitled"
      let actualPath = file.path || ""
      if (!actualPath && items[index] && typeof items[index].getAsFile === "function") {
        const f = items[index].getAsFile()
        if (f && f.path) actualPath = f.path
      }
      if (!actualPath && uriList[index] && isFileUrl(uriList[index])) {
        actualPath = uriList[index]
      }
      if (!actualPath && plainLines[index] && isFileUrl(plainLines[index])) {
        actualPath = plainLines[index]
      }
      if (!actualPath && file.webkitRelativePath) {
        actualPath = file.webkitRelativePath
      }
      if (!actualPath) {
        actualPath = name
      }

      files.push({
        title: name,
        fileObject: file,
        size: file.size,
        type: file.type,
        url: normalizeFileUrl(actualPath)
      })
    })
    return { files, links }
  }

  // 2. URLs or paths dragged from browser or text
  const candidates = uriList.length > 0 ? uriList : plainLines
  candidates.forEach((cand) => {
    const cleaned = cleanCorruptedUrl(cand)
    if (isWebUrl(cleaned)) {
      const url = normalizeLinkUrl(cleaned)
      const title = inferDefaultTitle(url, "")
      links.push({ title, url })
    } else if (isFileUrl(cleaned)) {
      const url = normalizeFileUrl(cleaned)
      const title = inferDefaultTitle(url, "")
      files.push({ title, url })
    }
  })

  return { files, links }
}

export function extractFilesFromDataTransfer(dataTransfer) {
  const { files } = extractDroppedItems(dataTransfer)
  return files
}

export function extractDroppedEntries(dataTransfer) {
  if (!dataTransfer || !dataTransfer.items) return []
  const entries = []
  try {
    for (let i = 0; i < dataTransfer.items.length; i++) {
      const item = dataTransfer.items[i]
      if (item && item.kind === "file" && typeof item.webkitGetAsEntry === "function") {
        const entry = item.webkitGetAsEntry()
        if (entry) entries.push(entry)
      }
    }
  } catch (err) {
    console.warn("[TabExplorer] extractDroppedEntries error:", err)
  }
  return entries
}

export function isIgnoredSystemFile(name = "") {
  if (!name) return false
  const lower = name.toLowerCase()
  return (
    lower === ".ds_store" ||
    lower === "thumbs.db" ||
    lower === "desktop.ini" ||
    lower === "__macosx" ||
    lower.startsWith("._")
  )
}

export async function readFileSystemEntry(entry) {
  if (!entry) return null

  if (entry.isFile) {
    if (isIgnoredSystemFile(entry.name)) return null
    return new Promise((resolve) => {
      entry.file(
        (file) => {
          resolve({
            kind: "file",
            name: entry.name || file.name,
            fileObject: file,
            size: file.size,
            type: file.type || "application/octet-stream",
            fullPath: entry.fullPath || file.name
          })
        },
        (err) => {
          console.warn("[TabExplorer] Could not read file from entry:", entry.name, err)
          resolve(null)
        }
      )
    })
  }

  if (entry.isDirectory) {
    if (isIgnoredSystemFile(entry.name)) return null
    const reader = entry.createReader()
    const allChildEntries = []

    const readBatch = () =>
      new Promise((resolve) => {
        reader.readEntries(
          (batch) => {
            if (!batch || batch.length === 0) {
              resolve(false)
            } else {
              allChildEntries.push(...batch)
              resolve(true)
            }
          },
          (err) => {
            console.warn("[TabExplorer] Error reading directory entries for:", entry.name, err)
            resolve(false)
          }
        )
      })

    try {
      let hasMore = true
      while (hasMore) {
        hasMore = await readBatch()
      }
    } catch {}

    const childNodes = []
    for (const child of allChildEntries) {
      const node = await readFileSystemEntry(child)
      if (node) childNodes.push(node)
    }

    return {
      kind: "directory",
      name: entry.name,
      children: childNodes,
      fullPath: entry.fullPath || entry.name
    }
  }

  return null
}

export async function readAllDroppedEntries(entries = []) {
  const results = []
  for (const entry of entries) {
    try {
      const node = await readFileSystemEntry(entry)
      if (node) results.push(node)
    } catch (err) {
      console.warn("[TabExplorer] readAllDroppedEntries error for entry:", entry?.name, err)
    }
  }
  return results
}

export async function resolveDroppedTabs(dataTransferOrUrls) {
  if (!dataTransferOrUrls) return null

  // 1. Direct custom drag payload from BrowserTabsTray or in-extension tab drag
  if (dataTransferOrUrls && typeof dataTransferOrUrls.getData === "function") {
    try {
      const rawCustom = dataTransferOrUrls.getData("application/x-tabexplorer-browser-tabs")
      if (rawCustom) {
        const parsed = JSON.parse(rawCustom)
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
        }
      }
    } catch {}
  }

  // 2. Gather dropped URLs
  let droppedUrls = []
  if (Array.isArray(dataTransferOrUrls)) {
    droppedUrls = dataTransferOrUrls
      .map((item) => (typeof item === "string" ? item : (item && item.url) || ""))
      .filter(Boolean)
  } else if (typeof dataTransferOrUrls === "string") {
    droppedUrls = [dataTransferOrUrls]
  } else if (dataTransferOrUrls && typeof dataTransferOrUrls.getData === "function") {
    try {
      const rawUri = dataTransferOrUrls.getData("text/uri-list")
      if (rawUri) {
        droppedUrls = rawUri
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter((s) => s && !s.startsWith("#"))
      }
    } catch {}
    try {
      const rawPlain = dataTransferOrUrls.getData("text/plain")
      if (rawPlain) {
        const plainLines = rawPlain
          .split(/\r?\n/)
          .map((s) => s.trim().replace(/^["']|["']$/g, ""))
          .filter((s) => isWebUrl(s) || isFileUrl(s))
        plainLines.forEach((l) => {
          if (!droppedUrls.includes(l)) droppedUrls.push(l)
        })
      }
    } catch {}
  }

  if (!droppedUrls.length) return null

  // 3. Query highlighted tabs in Chrome
  let highlightedTabs = []
  try {
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.query) {
      highlightedTabs = await new Promise((resolve) => {
        chrome.tabs.query({ highlighted: true }, (tabs) => resolve(tabs || []))
      })
    }
  } catch {}

  const validHighlighted = (highlightedTabs || []).filter(
    (t) => t && t.url && !t.url.startsWith("chrome-extension://")
  )

  if (!validHighlighted.length) return null

  const normalize = (u) => {
    try {
      return new URL(u).href.replace(/\/$/, "").toLowerCase()
    } catch {
      return (u || "").toLowerCase().trim()
    }
  }

  // Check if any dropped URL matches a tab in the highlighted window
  const droppedSet = new Set(droppedUrls.map(normalize))
  const windowMap = new Map()
  validHighlighted.forEach((tab) => {
    if (!windowMap.has(tab.windowId)) windowMap.set(tab.windowId, [])
    windowMap.get(tab.windowId).push(tab)
  })

  for (const [, tabs] of windowMap.entries()) {
    const hasMatch = tabs.some((t) => droppedSet.has(normalize(t.url)))
    if (hasMatch) {
      tabs.sort((a, b) => a.index - b.index)
      return tabs
    }
  }

  return null
}

export function extractFilesFromText(rawText = "") {
  if (!rawText || typeof rawText !== "string") return []
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^["']|["']$/g, "").trim())
    .filter(Boolean)

  const results = []
  lines.forEach((line) => {
    const cleaned = cleanCorruptedUrl(line)
    if (isWebUrl(cleaned)) return
    if (isFileUrl(cleaned)) {
      const url = normalizeFileUrl(cleaned)
      const title = inferDefaultTitle(url, "")
      results.push({ title, url })
    }
  })
  return results
}

export function extractLinksFromText(rawText = "") {
  if (!rawText || typeof rawText !== "string") return []
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^["']|["']$/g, "").trim())
    .filter(Boolean)

  const results = []
  lines.forEach((line) => {
    const cleaned = cleanCorruptedUrl(line)
    if (isWebUrl(cleaned)) {
      const url = normalizeLinkUrl(cleaned)
      const title = inferDefaultTitle(url, "")
      results.push({ title, url })
    }
  })
  return results
}

export function inferDefaultTitle(rawUrl = "", rawTitle = "") {
  const cleanTitle = (rawTitle || "").trim()
  if (cleanTitle) return cleanTitle
  const normalized = normalizeLinkUrl(rawUrl)
  if (!normalized) return (rawUrl || "").trim()

  if (normalized.startsWith("file://")) {
    try {
      const decoded = decodeURIComponent(normalized)
      const parts = decoded.split("/").filter(Boolean)
      if (parts.length > 0) {
        return parts[parts.length - 1]
      }
    } catch {
      const parts = normalized.split("/").filter(Boolean)
      if (parts.length > 0) {
        return parts[parts.length - 1]
      }
    }
  }

  return normalized
}

export function getDomainFromUrl(url = "") {
  if (!url || typeof url !== "string") return ""
  const cleaned = cleanCorruptedUrl(url).trim().replace(/^["']|["']$/g, "")
  try {
    const parsed = new URL(cleaned)
    return parsed.hostname.replace(/^www\./, "")
  } catch {
    try {
      const parsed = new URL(`https://${cleaned}`)
      return parsed.hostname.replace(/^www\./, "")
    } catch {
      return ""
    }
  }
}

export function getRootBrand(domain = "") {
  if (!domain || typeof domain !== "string") return ""
  const clean = domain.toLowerCase().replace(/^www\./, "")
  if (clean.includes("youtube.com") || clean.includes("youtu.be")) return "youtube"
  if (clean.includes("google.")) return "google"
  if (clean.includes("twitter.com") || clean.includes("x.com")) return "x"
  if (clean.includes("chatgpt.com") || clean.includes("openai.com")) return "chatgpt"
  if (clean.includes("github.com")) return "github"
  if (clean.includes("facebook.com") || clean.includes("fb.com")) return "facebook"
  if (clean.includes("instagram.com")) return "instagram"
  if (clean.includes("linkedin.com")) return "linkedin"
  if (clean.includes("notion.so") || clean.includes("notion.site")) return "notion"
  const parts = clean.split(".").filter(Boolean)
  if (parts.length >= 2) {
    return parts[parts.length - 2]
  }
  return clean
}

export function getIconTargetDomain(icon = "") {
  if (!icon || typeof icon !== "string") return ""
  const trimmed = icon.trim()

  const s2Match = trimmed.match(/[?&]domain=([^&#]+)/i)
  if (s2Match) {
    return decodeURIComponent(s2Match[1]).replace(/^www\./, "").toLowerCase()
  }

  const pageUrlMatch = trimmed.match(/[?&]pageUrl=([^&#]+)/i)
  if (pageUrlMatch) {
    return getDomainFromUrl(decodeURIComponent(pageUrlMatch[1]))
  }

  if (trimmed.includes("favicon") && !trimmed.startsWith("chrome-extension://")) {
    return getDomainFromUrl(trimmed)
  }

  return ""
}

export function isIconMismatched(icon = "", url = "") {
  if (!icon || typeof icon !== "string" || !url || typeof url !== "string") return false
  if (isFileUrl(url)) return false

  const linkDomain = getDomainFromUrl(url)
  if (!linkDomain) return false

  const iconDomain = getIconTargetDomain(icon)
  if (!iconDomain) return false

  if (iconDomain === linkDomain) return false

  const linkBrand = getRootBrand(linkDomain)
  const iconBrand = getRootBrand(iconDomain)
  if (linkBrand && iconBrand && linkBrand === iconBrand) return false

  return true
}

export function resolveIconUrl(rawIcon = "", rawUrl = "") {
  if (!rawIcon || typeof rawIcon !== "string") return ""
  let icon = rawIcon.trim()
  if (icon.startsWith("chrome-extension://") && icon.includes("/_favicon/")) {
    if (typeof chrome !== "undefined" && chrome?.runtime?.id) {
      if (rawUrl && isIconMismatched(icon, rawUrl)) {
        const clean = cleanCorruptedUrl(rawUrl).trim()
        if (/^https?:\/\//i.test(clean)) {
          return `chrome-extension://${chrome.runtime.id}/_favicon/?pageUrl=${encodeURIComponent(clean)}&size=64`
        }
      }
      icon = icon.replace(/^chrome-extension:\/\/[^/]+/, `chrome-extension://${chrome.runtime.id}`)
    } else {
      const domain = getDomainFromUrl(rawUrl)
      return domain ? faviconUrl(domain) : ""
    }
  }
  return icon
}

export function inferLinkIcon(url = "", title = "") {
  if (isFileUrl(url)) {
    return ""
  }

  const cleanUrl = cleanCorruptedUrl(url).trim()
  if (typeof chrome !== "undefined" && chrome?.runtime?.id && cleanUrl && /^https?:\/\//i.test(cleanUrl)) {
    return `chrome-extension://${chrome.runtime.id}/_favicon/?pageUrl=${encodeURIComponent(cleanUrl)}&size=64`
  }

  const text = `${cleanUrl} ${title}`.toLowerCase()
  const pairs = [
    ["chatgpt", "chatgpt.com"],
    ["openai", "chatgpt.com"],
    ["claude", "claude.ai"],
    ["gemini", "gemini.google.com"],
    ["bard", "gemini.google.com"],
    ["deepseek", "deepseek.com"],
    ["kimi", "kimi.moonshot.cn"],
    ["youtube", "youtube.com"],
    ["youtu.be", "youtube.com"],
    ["drive.google", "drive.google.com"],
    ["docs.google", "docs.google.com"],
    ["sheets.google", "sheets.google.com"],
    ["slides.google", "slides.google.com"],
    ["mail.google", "mail.google.com"],
    ["gmail", "mail.google.com"],
    ["calendar.google", "calendar.google.com"],
    ["meet.google", "meet.google.com"],
    ["google", "google.com"],
    ["facebook", "facebook.com"],
    ["instagram", "instagram.com"],
    ["linkedin", "linkedin.com"],
    ["github", "github.com"],
    ["notion", "notion.so"],
    ["x.com", "x.com"],
    ["twitter", "x.com"],
    ["reddit", "reddit.com"],
    ["whatsapp", "whatsapp.com"],
    ["slack", "slack.com"],
    ["figma", "figma.com"]
  ]
  const match = pairs.find(([needle]) => text.includes(needle))
  if (match) return faviconUrl(match[1])
  const domain = getDomainFromUrl(cleanUrl)
  return domain ? faviconUrl(domain) : ""
}

// Fresh-install state: a single empty "Personal" workspace, nothing else.
// No demo folders/links are seeded per the product spec.
export function emptyState() {
  const now = Date.now()
  const personal = { id: makeId(), name: "Personal", color: "#2f6690", createdAt: now, updatedAt: now }
  return {
    workspaces: [personal],
    folders: [],
    links: [],
    activeWorkspaceId: personal.id,
    expanded: {}
  }
}

export function getUniqueName(baseName = "", existingNamesSet = new Set()) {
  const clean = (baseName || "Untitled").trim()
  if (!existingNamesSet || !existingNamesSet.size) return clean
  if (!existingNamesSet.has(clean.toLowerCase())) return clean

  const matchExt = clean.match(/^(.*?)(\.[a-zA-Z0-9_-]{1,10})$/)
  const nameWithoutExt = matchExt ? matchExt[1] : clean
  const ext = matchExt ? matchExt[2] : ""

  const matchNumber = nameWithoutExt.match(/^(.*?)\s*\((\d+)\)$/)
  let root = nameWithoutExt
  let counter = 2
  if (matchNumber) {
    root = matchNumber[1]
    counter = parseInt(matchNumber[2], 10) + 1
  }

  while (true) {
    const candidate = `${root} (${counter})${ext}`
    if (!existingNamesSet.has(candidate.toLowerCase())) {
      return candidate
    }
    counter++
  }
}

export function formatBytes(bytes, decimals = 1) {
  if (bytes == null || isNaN(bytes) || bytes < 0) return "0 B"
  if (bytes === 0) return "0 B"
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ["B", "KB", "MB", "GB", "TB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  if (i <= 0) return `${Math.round(bytes)} B`
  const val = (bytes / Math.pow(k, i)).toFixed(dm)
  const cleanVal = val.endsWith(".0") ? val.slice(0, -2) : val
  return `${cleanVal} ${sizes[i]}`
}

export function getFolderDescendants(folderId, allFolders = [], allLinks = []) {
  const folderIds = [folderId]
  const linkIds = []
  const stack = [folderId]
  while (stack.length) {
    const id = stack.pop()
    allFolders.filter((f) => f && f.parentId === id).forEach((f) => {
      folderIds.push(f.id)
      stack.push(f.id)
    })
    allLinks.filter((l) => l && l.parentId === id).forEach((l) => linkIds.push(l.id))
  }
  return { folderIds, linkIds }
}

export function calculateFolderStorage(folderId, allFolders = [], allLinks = [], filesSizeMap = new Map()) {
  const { folderIds, linkIds } = getFolderDescendants(folderId, allFolders, allLinks)
  const containedFolders = allFolders.filter((f) => folderIds.includes(f.id) && f.id !== folderId)
  const containedLinks = allLinks.filter((l) => linkIds.includes(l.id))

  let totalFileBytes = 0
  let filesCount = 0
  let linksCount = 0
  let totalMetadataBytes = 0

  containedFolders.forEach((f) => {
    try {
      totalMetadataBytes += new TextEncoder().encode(JSON.stringify(f)).length
    } catch {}
  })

  containedLinks.forEach((l) => {
    const isFile = isFileUrl(l.url) || !!l.fileId || !!l.backupFileId || !!l.isStoredFile
    if (isFile) {
      filesCount += 1
      const storedSize =
        (l.fileId && filesSizeMap.get(l.fileId)) ||
        (l.backupFileId && filesSizeMap.get(l.backupFileId)) ||
        l.fileSize ||
        0
      totalFileBytes += storedSize
    } else {
      linksCount += 1
    }
    try {
      totalMetadataBytes += new TextEncoder().encode(JSON.stringify(l)).length
    } catch {}
  })

  return {
    folderCount: containedFolders.length,
    filesCount,
    linksCount,
    totalItems: containedLinks.length,
    fileBytes: totalFileBytes,
    metadataBytes: totalMetadataBytes,
    totalBytes: totalFileBytes + totalMetadataBytes
  }
}


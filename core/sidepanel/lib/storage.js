// Persistence layer — everything the panel shows is backed by chrome.storage.local
// so it survives closing the side panel, closing the browser, or reloading the extension.

import { normalizeLinkUrl, resolveIconUrl, inferLinkIcon, faviconUrl, getDomainFromUrl, isFileUrl, isIconMismatched } from "./utils.js"

export const STORAGE_KEY = "tabExplorerData"
export const HISTORY_KEY = "tabExplorerHistory"
export const DATA_VERSION = 1

function isArray(value) {
  return Array.isArray(value) ? value : []
}

export function normalizeState(raw) {
  if (!raw || typeof raw !== "object") return null
  const state = raw.version ? raw : { ...raw, version: DATA_VERSION }
  const workspaces = isArray(state.workspaces)
  const folders = isArray(state.folders)
  const links = isArray(state.links)
  return {
    version: DATA_VERSION,
    workspaces,
    folders: folders.map((folder) => ({
      ...folder,
      parentId: folder.parentId || null,
      color: folder.color || "",
      starred: !!folder.starred
    })),
    links: links.map((link) => {
      const isFile = isFileUrl(link.url) || !!link.fileId || !!link.backupFileId || !!link.isStoredFile
      let icon = resolveIconUrl(link.icon || "", link.url || "")
      let favicon = link.favicon || ""

      if (!isFile) {
        if (!icon || isIconMismatched(icon, link.url || "")) {
          icon = inferLinkIcon(link.url || "", link.title || "")
        }
        if (!favicon || favicon.startsWith("chrome://") || isIconMismatched(favicon, link.url || "")) {
          if (icon && !icon.startsWith("chrome-extension://") && !isIconMismatched(icon, link.url || "")) {
            favicon = icon
          } else {
            const domain = getDomainFromUrl(link.url)
            if (domain) favicon = faviconUrl(domain)
          }
        }
      }

      return {
        ...link,
        url: normalizeLinkUrl(link.url || ""),
        parentId: link.parentId || null,
        favicon,
        icon
      }
    }),
    activeWorkspaceId: state.activeWorkspaceId || (workspaces[0] && workspaces[0].id) || null,
    expanded: state.expanded && typeof state.expanded === "object" ? state.expanded : {}
  }
}

export function normalizeHistory(raw) {
  return isArray(raw)
    .filter((snapshot) => snapshot && typeof snapshot === "object")
    .map((snapshot) => ({
      workspaces: isArray(snapshot.workspaces),
      folders: isArray(snapshot.folders),
      links: isArray(snapshot.links).map((link) => ({
        ...link,
        url: normalizeLinkUrl(link.url || "")
      }))
    }))
}

export async function loadWorkspace() {
  let timer
  try {
    const result = await Promise.race([
      chrome.storage.local.get([STORAGE_KEY, HISTORY_KEY]),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Workspace read timed out")), 5000)
      })
    ])
    if (!result || typeof result !== "object") throw new Error("Missing storage response")
    const raw = result[STORAGE_KEY]
    if (STORAGE_KEY in result && (!raw || !Array.isArray(raw.workspaces))) {
      throw new Error("Unreadable workspace record")
    }
    for (const field of ["folders", "links"]) {
      if (raw && field in raw && !Array.isArray(raw[field])) throw new Error("Unreadable " + field)
    }
    if (HISTORY_KEY in result && !Array.isArray(result[HISTORY_KEY])) throw new Error("Unreadable history")
    return { data: normalizeState(raw), history: normalizeHistory(result[HISTORY_KEY]) }
  } finally {
    clearTimeout(timer)
  }
}

export function saveState(state) {
  if (typeof chrome === "undefined" || !chrome.storage) return
  chrome.storage.local.set({ [STORAGE_KEY]: normalizeState(state) })
}

export function saveHistory(history) {
  if (typeof chrome === "undefined" || !chrome.storage) return
  chrome.storage.local.set({ [HISTORY_KEY]: normalizeHistory(history) })
}

export function clearHistory() {
  if (typeof chrome === "undefined" || !chrome.storage) return
  chrome.storage.local.remove([HISTORY_KEY])
}

// Optional: live-update the panel if data changes in another view (e.g. the full-page
// command center) while this side panel is open.
export function onStateChanged(callback) {
  if (typeof chrome === "undefined" || !chrome.storage) return () => {}
  function listener(changes, area) {
    if (area === "local" && changes[STORAGE_KEY]) {
      callback(normalizeState(changes[STORAGE_KEY].newValue))
    }
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}

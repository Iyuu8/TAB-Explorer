import { captureSaveTabs } from "../lib/saveTabs"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { loadWorkspace, saveState, saveHistory, onStateChanged, normalizeState } from "../lib/storage"
import {
  BATCH_SIZE,
  BATCH_DELAY_MS,
  MAX_HISTORY,
  FOLDER_PALETTE,
  makeId,
  emptyState,
  inferLinkIcon,
  normalizeLinkUrl,
  normalizeFileUrl,
  cleanCorruptedUrl,
  isWebUrl,
  extractDroppedItems,
  extractDroppedEntries,
  readAllDroppedEntries,
  extractFilesFromDataTransfer,
  extractFilesFromText,
  extractLinksFromText,
  inferDefaultTitle,
  isFileUrl,
  isAbsoluteFileUrl,
  resolveAbsoluteFileUrl,
  getUniqueName,
  resolveIconUrl,
  getDomainFromUrl,
  faviconUrl,
  isIconMismatched
} from "../lib/utils"
import {
  saveFileRecord,
  saveFileRecords,
  getFileRecord,
  findFileRecordByPath,
  markFilesDeleted,
  markFilesRestored,
  duplicateFileRecord,
  updateFileRecordName,
  purgeOrphanFiles,
  backupLocalFile,
  exportAllActiveFiles,
  importFilesFromBackup
} from "../lib/fileStorage"

export function useTabExplorer() {
  const [workspaces, setWorkspaces] = useState([])
  const [folders, setFolders] = useState([])
  const [links, setLinks] = useState([])
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(null)
  const [expanded, setExpanded] = useState({})
  // UI-only: which active workspace's tree is collapsed. Not tied to workspace switching.
  const [collapsedWorkspaces, setCollapsedWorkspaces] = useState({})
  const [loaded, setLoaded] = useState(false)

  const [loadError, setLoadError] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  function retryLoad() {
    setLoadError(false)
    setLoadAttempt(n => n + 1)
  }

  const [search, setSearch] = useState("")
  const [selection, setSelection] = useState([]) // [{type:'folder'|'link'|'workspace', id}]
  const [lastSelected, setLastSelected] = useState(null)
  const [renamingId, setRenamingId] = useState(null)
  const [renameDraft, setRenameDraft] = useState("")
  const [clipboard, setClipboard] = useState(null) // {mode:'copy'|'cut', items:[{type,id}]}
  const [contextMenu, setContextMenu] = useState(null) // {x,y,target}
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState(null)
  const [historyCount, setHistoryCount] = useState(0)

  // -------------------------------------------------------------------
  // Load once, persist on every change
  // -------------------------------------------------------------------
  useEffect(() => {
    let mounted = true
    let changedState
    loadWorkspace()
      .then(({ data, history }) => {
        if (!mounted) return
        const s = changedState || data || emptyState()
        setWorkspaces(s.workspaces || [])
        setFolders(s.folders || [])
        setLinks(s.links || [])
        setActiveWorkspaceId(s.activeWorkspaceId || (s.workspaces && s.workspaces[0] && s.workspaces[0].id) || null)
        setExpanded(s.expanded || {})
        const safeHistory = Array.isArray(history) ? history : []
        historyRef.current = safeHistory.slice(-MAX_HISTORY)
        setHistoryCount(historyRef.current.length)
        setLoaded(true)
      })
      .catch((err) => {
        if (!mounted) return
        console.warn("[TabExplorer] Could not load workspace", err)
        setLoadError(true)
      })
    // reflect changes made from another view (e.g. full-page command center)
    const unsubscribe = onStateChanged((next) => {
      if (!mounted || !next) return
      changedState = next
      setWorkspaces(next.workspaces || [])
      setFolders(next.folders || [])
      setLinks(next.links || [])
      setActiveWorkspaceId((prev) => next.activeWorkspaceId || prev)
      setExpanded(next.expanded || {})
    })
    return () => { mounted = false; unsubscribe() }
  }, [loadAttempt])

  // Auto-repair effect:
  // 1. Immediately restore any web URLs that were corrupted with file:///.../https://...
  // 2. Resolve any relative file URLs (file:///GLA...) to absolute paths if confirmed
  const repairedIdsRef = useRef(new Set())
  useEffect(() => {
    if (!loaded || !links || !links.length) return
    const toRepair = links.filter((l) => {
      if (!l || !l.url || !l.id || repairedIdsRef.current.has(l.id)) return false
      const uncorrupted = cleanCorruptedUrl(l.url)
      if (uncorrupted !== l.url) return true
      if (l.url.startsWith("file:///") && !isWebUrl(uncorrupted) && !isAbsoluteFileUrl(l.url)) return true
      return false
    })
    if (!toRepair.length) return
    toRepair.forEach((l) => repairedIdsRef.current.add(l.id))

    let isMounted = true
    ;(async () => {
      const updatedMap = new Map()
      for (const item of toRepair) {
        const uncorrupted = cleanCorruptedUrl(item.url)
        if (uncorrupted !== item.url) {
          // Immediately fix corrupted web URL back to pure browser URL
          updatedMap.set(item.id, uncorrupted)
        } else if (item.url.startsWith("file:///") && !isAbsoluteFileUrl(item.url)) {
          try {
            const resolved = await resolveAbsoluteFileUrl(item.url || item.title)
            if (resolved && isAbsoluteFileUrl(resolved) && resolved !== item.url) {
              updatedMap.set(item.id, resolved)
            }
          } catch {}
        }
      }
      if (updatedMap.size > 0 && isMounted) {
        setLinks((prev) =>
          prev.map((l) => {
            if (updatedMap.has(l.id)) {
              const newUrl = updatedMap.get(l.id)
              const isFile = isFileUrl(newUrl)
              return {
                ...l,
                url: newUrl,
                icon: isFile ? "" : inferLinkIcon(newUrl, l.title),
                favicon: isFile ? "" : (getDomainFromUrl(newUrl) ? faviconUrl(getDomainFromUrl(newUrl)) : ""),
                updatedAt: Date.now()
              }
            }
            return l
          })
        )
      }
    })()

    return () => {
      isMounted = false
    }
  }, [loaded, links])

  useEffect(() => {
    if (!loaded) return
    const timer = setTimeout(() => {
      saveState({ workspaces, folders, links, activeWorkspaceId, expanded })
    }, 400)
    return () => clearTimeout(timer)
  }, [loaded, workspaces, folders, links, activeWorkspaceId, expanded])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])

  // -------------------------------------------------------------------
  // Undo: snapshot {workspaces, folders, links} before every mutating
  // operation, so "undo" restores the exact previous state.
  // -------------------------------------------------------------------
  const dataRef = useRef({ workspaces: [], folders: [], links: [] })
  useEffect(() => {
    dataRef.current = { workspaces, folders, links }
  }, [workspaces, folders, links])

  const historyRef = useRef([])

  const scheduleOrphanCleanup = useCallback(() => {
    setTimeout(async () => {
      try {
        const keepIds = new Set()
        ;(dataRef.current.links || []).forEach((l) => {
          if (l.fileId) keepIds.add(l.fileId)
          if (l.backupFileId) keepIds.add(l.backupFileId)
        })
        ;(historyRef.current || []).forEach((snap) => {
          if (snap && snap.links) {
            snap.links.forEach((l) => {
              if (l.fileId) keepIds.add(l.fileId)
              if (l.backupFileId) keepIds.add(l.backupFileId)
            })
          }
        })
        await purgeOrphanFiles(keepIds)
      } catch (err) {
        console.warn("[TabExplorer] scheduleOrphanCleanup error:", err)
      }
    }, 1500)
  }, [])

  const pushHistory = useCallback(() => {
    historyRef.current.push({
      workspaces: dataRef.current.workspaces,
      folders: dataRef.current.folders,
      links: dataRef.current.links
    })
    if (historyRef.current.length > MAX_HISTORY) {
      historyRef.current.shift()
      scheduleOrphanCleanup()
    }
    setHistoryCount(historyRef.current.length)
    saveHistory(historyRef.current)
  }, [scheduleOrphanCleanup])

  const undo = useCallback(async () => {
    const prev = historyRef.current.pop()
    setHistoryCount(historyRef.current.length)
    saveHistory(historyRef.current)
    if (!prev) {
      setToast("Nothing to undo")
      return
    }

    const restoredIds = []
    ;(prev.links || []).forEach((l) => {
      if (l.fileId) restoredIds.push(l.fileId)
      if (l.backupFileId) restoredIds.push(l.backupFileId)
    })
    if (restoredIds.length > 0) {
      markFilesRestored(restoredIds).catch(console.error)
    }

    setWorkspaces(prev.workspaces)
    setFolders(prev.folders)
    setLinks(prev.links)
    setToast("Undid last action")
  }, [])

  async function exportData() {
    setToast("Preparing backup with files...")
    const keepIds = new Set()
    ;(links || []).forEach((l) => {
      if (l && l.fileId) keepIds.add(l.fileId)
      if (l && l.backupFileId) keepIds.add(l.backupFileId)
    })

    const exportedFiles = await exportAllActiveFiles(Array.from(keepIds))

    const payload = {
      app: "TabExplorer",
      version: 2,
      exportedAt: new Date().toISOString(),
      data: normalizeState({ workspaces, folders, links, activeWorkspaceId, expanded }),
      files: exportedFiles
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `tabexplorer-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    const count = exportedFiles.length
    setToast(count > 0 ? `Exported backup with ${count} file(s)` : "Exported backup")
  }

  async function exportSelection(items) {
    if (!items || !items.length) {
      setToast("Nothing selected to export")
      return
    }
    setToast("Preparing export...")

    const targetWorkspaces = []
    const targetFolderIds = new Set()
    const targetLinkIds = new Set()
    const keepFileIds = new Set()

    items.forEach((it) => {
      if (it.type === "workspace") {
        const ws = workspaces.find((w) => w.id === it.id)
        if (ws) {
          targetWorkspaces.push(ws)
          folders.filter((f) => f.workspaceId === ws.id).forEach((f) => targetFolderIds.add(f.id))
          links.filter((l) => l.workspaceId === ws.id).forEach((l) => targetLinkIds.add(l.id))
        }
      } else if (it.type === "folder") {
        targetFolderIds.add(it.id)
        const { folderIds, linkIds } = collectDescendants(it.id)
        folderIds.forEach((fid) => targetFolderIds.add(fid))
        linkIds.forEach((lid) => targetLinkIds.add(lid))
      } else if (it.type === "link") {
        targetLinkIds.add(it.id)
      }
    })

    const finalFolders = folders.filter((f) => targetFolderIds.has(f.id))
    const finalLinks = links.filter((l) => targetLinkIds.has(l.id)).map((l) => {
      const isFile = isFileUrl(l.url) || !!l.fileId || !!l.backupFileId || !!l.isStoredFile
      let icon = resolveIconUrl(l.icon || "", l.url || "")
      let favicon = l.favicon || ""
      if (!isFile) {
        if (!icon || isIconMismatched(icon, l.url)) icon = inferLinkIcon(l.url, l.title)
        if (!favicon || favicon.startsWith("chrome://") || isIconMismatched(favicon, l.url)) {
          if (icon && !icon.startsWith("chrome-extension://") && !isIconMismatched(icon, l.url)) {
            favicon = icon
          } else {
            const domain = getDomainFromUrl(l.url)
            if (domain) favicon = faviconUrl(domain)
          }
        }
      }
      return {
        ...l,
        url: normalizeLinkUrl(l.url || ""),
        icon,
        favicon
      }
    })

    finalLinks.forEach((l) => {
      if (l.fileId) keepFileIds.add(l.fileId)
      if (l.backupFileId) keepFileIds.add(l.backupFileId)
    })

    const exportedFiles = await exportAllActiveFiles(Array.from(keepFileIds))

    const payload = {
      app: "TabExplorer",
      version: 2,
      type: "selection",
      exportedAt: new Date().toISOString(),
      data: {
        workspaces: targetWorkspaces,
        folders: finalFolders,
        links: finalLinks
      },
      files: exportedFiles
    }

    let filename = "tabexplorer-selection"
    if (items.length === 1) {
      const it = items[0]
      if (it.type === "workspace") {
        const w = workspaces.find((x) => x.id === it.id)
        if (w) filename = `workspace-${w.name.replace(/[^a-zA-Z0-9_-]/g, "_")}`
      } else if (it.type === "folder") {
        const f = folders.find((x) => x.id === it.id)
        if (f) filename = `folder-${f.name.replace(/[^a-zA-Z0-9_-]/g, "_")}`
      } else if (it.type === "link") {
        const l = links.find((x) => x.id === it.id)
        if (l) filename = `link-${l.title.replace(/[^a-zA-Z0-9_-]/g, "_")}`
      }
    }
    filename = `${filename}-${new Date().toISOString().slice(0, 10)}.json`

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)

    const totalCount = targetWorkspaces.length + finalFolders.length + finalLinks.length
    setToast(`Exported ${totalCount} item(s)${exportedFiles.length > 0 ? ` with ${exportedFiles.length} file(s)` : ""}`)
  }

  function importData(text) {
    try {
      const parsed = JSON.parse(text)
      const candidate = parsed && parsed.data ? parsed.data : parsed
      const rawWorkspaces = Array.isArray(candidate.workspaces) ? candidate.workspaces : []
      const rawFolders = Array.isArray(candidate.folders) ? candidate.folders : []
      const rawLinks = Array.isArray(candidate.links) ? candidate.links : []
      const rawFiles = Array.isArray(parsed.files) ? parsed.files : []

      if (!rawWorkspaces.length && !rawFolders.length && !rawLinks.length) {
        setToast("Backup file is empty or invalid")
        return
      }

      setModal({
        type: "importDialog",
        payload: {
          rawWorkspaces,
          rawFolders,
          rawLinks,
          rawFiles
        }
      })
    } catch (err) {
      console.error("[TabExplorer] importData parse error:", err)
      setToast("Could not parse JSON backup file")
    }
  }

  async function applyImport({
    mode = "append",
    targetWsId = activeWorkspaceId,
    targetFolderId = null,
    newFolderName = "",
    destMode = "append",
    payload
  }) {
    if (!payload) return
    const { rawWorkspaces = [], rawFolders = [], rawLinks = [], rawFiles = [] } = payload

    pushHistory()
    const now = Date.now()

    let importedFilesCount = 0
    if (Array.isArray(rawFiles) && rawFiles.length > 0) {
      setToast("Restoring stored files...")
      importedFilesCount = await importFilesFromBackup(rawFiles)
    }

    const currentViewerPrefix = (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.getURL === "function")
      ? chrome.runtime.getURL("tabs/viewer.html")
      : "tabs/viewer.html"

    const normalizeLinkViewerUrl = (link) => {
      if (!link) return link
      if (link.fileId) {
        return { ...link, url: `${currentViewerPrefix}?id=${link.fileId}` }
      }
      if (link.url && link.url.includes("tabs/viewer.html?id=")) {
        const fileId = link.url.split("tabs/viewer.html?id=")[1]
        if (fileId) {
          return { ...link, fileId: link.fileId || fileId, url: `${currentViewerPrefix}?id=${fileId}` }
        }
      }
      return link
    }

    const normalizeImportedLink = (link, targetWsId, targetParentId, titleOverride, generateNewId = false) => {
      if (!link) return link
      const base = normalizeLinkViewerUrl(link)
      const isFile = isFileUrl(base.url) || !!base.fileId || !!base.backupFileId || !!base.isStoredFile

      let icon = resolveIconUrl(base.icon || "", base.url || "")
      let favicon = base.favicon || ""

      if (!isFile) {
        if (!icon || isIconMismatched(icon, base.url)) {
          icon = inferLinkIcon(base.url, titleOverride || base.title)
        }
        if (!favicon || favicon.startsWith("chrome://") || isIconMismatched(favicon, base.url)) {
          if (icon && !icon.startsWith("chrome-extension://") && !isIconMismatched(icon, base.url)) {
            favicon = icon
          } else {
            const domain = getDomainFromUrl(base.url)
            if (domain) favicon = faviconUrl(domain)
          }
        }
      }

      return {
        ...base,
        id: generateNewId ? makeId() : (base.id || makeId()),
        workspaceId: targetWsId || base.workspaceId || null,
        parentId: targetParentId !== undefined ? targetParentId : (base.parentId || null),
        title: titleOverride || base.title || "",
        icon,
        favicon,
        createdAt: base.createdAt || now,
        updatedAt: now
      }
    }

    if (mode === "replace") {
      let targetWsList = [...rawWorkspaces]
      if (!targetWsList.length) {
        targetWsList = [{ id: makeId(), name: "Personal", color: "#2f6690", createdAt: now, updatedAt: now }]
      }
      const firstWsId = targetWsList[0].id

      const finalFolders = rawFolders.map((f) => ({
        ...f,
        workspaceId: f.workspaceId || firstWsId
      }))
      const finalLinks = rawLinks.map((l) => {
        return normalizeImportedLink(l, l.workspaceId || firstWsId, undefined, undefined, false)
      })

      setWorkspaces(targetWsList)
      setFolders(finalFolders)
      setLinks(finalLinks)
      setActiveWorkspaceId(firstWsId)
      setExpanded({})
      setSelection([])
      setLastSelected(null)
      setToast(`Replaced setup: ${targetWsList.length} workspace(s), ${finalFolders.length} folder(s), ${finalLinks.length} link(s)`)
      setModal(null)
      return
    }

    // APPEND MODE
    const wsIdMap = new Map()
    const newWorkspaces = []
    const existingWsNames = new Set(workspaces.map((w) => w.name.toLowerCase()))

    rawWorkspaces.forEach((ws) => {
      const uniqueName = getUniqueName(ws.name || "Workspace", existingWsNames)
      existingWsNames.add(uniqueName.toLowerCase())
      const newWsId = makeId()
      wsIdMap.set(ws.id, newWsId)
      newWorkspaces.push({
        ...ws,
        id: newWsId,
        name: uniqueName,
        createdAt: now,
        updatedAt: now
      })
    })

    const assignedFolders = []
    const assignedLinks = []
    const unassignedFolders = []
    const unassignedLinks = []

    rawFolders.forEach((f) => {
      if (f.workspaceId && wsIdMap.has(f.workspaceId)) {
        assignedFolders.push(f)
      } else {
        unassignedFolders.push(f)
      }
    })

    rawLinks.forEach((l) => {
      if (l.workspaceId && wsIdMap.has(l.workspaceId)) {
        assignedLinks.push(l)
      } else {
        unassignedLinks.push(l)
      }
    })

    const folderIdMap = new Map()

    const newAssignedFolders = []
    assignedFolders.forEach((f) => {
      const newFid = makeId()
      folderIdMap.set(f.id, newFid)
    })
    assignedFolders.forEach((f) => {
      newAssignedFolders.push({
        ...f,
        id: folderIdMap.get(f.id),
        workspaceId: wsIdMap.get(f.workspaceId),
        parentId: f.parentId ? (folderIdMap.get(f.parentId) || null) : null,
        createdAt: now,
        updatedAt: now
      })
    })

    const newAssignedLinks = []
    assignedLinks.forEach((l) => {
      const norm = normalizeImportedLink(
        l,
        wsIdMap.get(l.workspaceId),
        l.parentId ? (folderIdMap.get(l.parentId) || null) : null,
        undefined,
        true
      )
      newAssignedLinks.push(norm)
    })

    const effectiveWsId = targetWsId || activeWorkspaceId || (workspaces[0] ? workspaces[0].id : null)

    let finalTargetFolderId = targetFolderId
    let createdNewFolderRecord = null

    if (effectiveWsId) {
      if (targetFolderId === "__new__") {
        const cleanNewName = newFolderName.trim() || "Imported Folder"
        const rootFolderNames = new Set(
          folders.filter((f) => f.workspaceId === effectiveWsId && !f.parentId).map((f) => f.name.toLowerCase())
        )
        const uniqueNewName = getUniqueName(cleanNewName, rootFolderNames)
        const newFId = makeId()
        createdNewFolderRecord = {
          id: newFId,
          workspaceId: effectiveWsId,
          parentId: null,
          name: uniqueNewName,
          color: "",
          starred: false,
          createdAt: now,
          updatedAt: now
        }
        finalTargetFolderId = newFId
      }
    }

    let foldersToKeep = [...folders]
    let linksToKeep = [...links]

    if (finalTargetFolderId && finalTargetFolderId !== "__new__" && destMode === "replace") {
      const { folderIds: descFids, linkIds: descLids } = collectDescendants(finalTargetFolderId)
      const fidsSet = new Set(descFids)
      const lidsSet = new Set(descLids)
      folders.filter((f) => f.parentId === finalTargetFolderId).forEach((f) => fidsSet.add(f.id))
      links.filter((l) => l.parentId === finalTargetFolderId).forEach((l) => lidsSet.add(l.id))

      foldersToKeep = foldersToKeep.filter((f) => !fidsSet.has(f.id))
      linksToKeep = linksToKeep.filter((l) => !lidsSet.has(l.id))
    }

    const newUnassignedFolders = []
    unassignedFolders.forEach((f) => {
      const newFid = makeId()
      folderIdMap.set(f.id, newFid)
    })

    const destFolderNames = new Set(
      foldersToKeep
        .filter((f) => f.workspaceId === effectiveWsId && f.parentId === (finalTargetFolderId || null))
        .map((f) => f.name.toLowerCase())
    )

    unassignedFolders.forEach((f) => {
      const isTopLevel = !f.parentId || !unassignedFolders.some((p) => p.id === f.parentId)
      let name = f.name
      let parentId = null
      if (isTopLevel) {
        parentId = finalTargetFolderId || null
        name = getUniqueName(f.name, destFolderNames)
        destFolderNames.add(name.toLowerCase())
      } else {
        parentId = folderIdMap.get(f.parentId) || finalTargetFolderId || null
      }

      newUnassignedFolders.push({
        ...f,
        id: folderIdMap.get(f.id),
        workspaceId: effectiveWsId,
        parentId: parentId,
        name: name,
        createdAt: now,
        updatedAt: now
      })
    })

    const destLinkTitles = new Set(
      linksToKeep
        .filter((l) => l.workspaceId === effectiveWsId && l.parentId === (finalTargetFolderId || null))
        .map((l) => l.title.toLowerCase())
    )

    const newUnassignedLinks = []
    unassignedLinks.forEach((l) => {
      const isTopLevel = !l.parentId || !unassignedFolders.some((p) => p.id === l.parentId)
      let title = l.title
      let parentId = null
      if (isTopLevel) {
        parentId = finalTargetFolderId || null
        title = getUniqueName(l.title, destLinkTitles)
        destLinkTitles.add(title.toLowerCase())
      } else {
        parentId = folderIdMap.get(l.parentId) || finalTargetFolderId || null
      }

      const norm = normalizeImportedLink(l, effectiveWsId, parentId, title, true)
      newUnassignedLinks.push(norm)
    })

    const allAddedFolders = [
      ...(createdNewFolderRecord ? [createdNewFolderRecord] : []),
      ...newAssignedFolders,
      ...newUnassignedFolders
    ]
    const allAddedLinks = [...newAssignedLinks, ...newUnassignedLinks]

    setWorkspaces((prev) => [...prev, ...newWorkspaces])
    setFolders([...foldersToKeep, ...allAddedFolders])
    setLinks([...linksToKeep, ...allAddedLinks])

    if (newWorkspaces.length > 0 && !effectiveWsId) {
      setActiveWorkspaceId(newWorkspaces[0].id)
    }
    if (finalTargetFolderId) {
      setExpanded((prev) => ({ ...prev, [finalTargetFolderId]: true }))
    }

    const addedTotal = newWorkspaces.length + allAddedFolders.length + allAddedLinks.length
    setToast(`Imported ${addedTotal} item(s)${importedFilesCount > 0 ? ` and restored ${importedFilesCount} file(s)` : ""}`)
    setModal(null)
  }

  function resetData() {
    pushHistory()
    const next = emptyState()
    setWorkspaces(next.workspaces)
    setFolders(next.folders)
    setLinks(next.links)
    setActiveWorkspaceId(next.activeWorkspaceId)
    setExpanded(next.expanded)
    setSelection([])
    setLastSelected(null)
    setToast("Reset TabExplorer")
    scheduleOrphanCleanup()
  }

  // -------------------------------------------------------------------
  // Derived data
  // -------------------------------------------------------------------
  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) || null,
    [workspaces, activeWorkspaceId]
  )

  const query = search.trim().toLowerCase()

  const wsFolders = useMemo(() => folders.filter((f) => f.workspaceId === activeWorkspaceId), [folders, activeWorkspaceId])
  const wsLinks = useMemo(() => links.filter((l) => l.workspaceId === activeWorkspaceId), [links, activeWorkspaceId])

  const sortFolders = useCallback((items) => {
    return [...items].sort((a, b) => {
      if (!!a.starred !== !!b.starred) return a.starred ? -1 : 1
      return (a.createdAt || 0) - (b.createdAt || 0)
    })
  }, [])

  const childFolders = useCallback((parentId) => sortFolders(wsFolders.filter((f) => f.parentId === parentId)), [wsFolders, sortFolders])
  const childLinks = useCallback((parentId) => wsLinks.filter((l) => l.parentId === parentId), [wsLinks])

  const directCount = useCallback(
    (folderId) => childFolders(folderId).length + childLinks(folderId).length,
    [childFolders, childLinks]
  )

  const globalChildFolders = useCallback((parentId) => sortFolders(folders.filter((f) => f.parentId === parentId)), [folders, sortFolders])
  const globalChildLinks = useCallback((parentId) => links.filter((l) => l.parentId === parentId), [links])
  const globalDirectCount = useCallback(
    (folderId) => globalChildFolders(folderId).length + globalChildLinks(folderId).length,
    [globalChildFolders, globalChildLinks]
  )

  const countUnder = useCallback(
    (folderId) => {
      let count = 0
      const stack = [folderId]
      while (stack.length) {
        const id = stack.pop()
        const subFolders = wsFolders.filter((f) => f.parentId === id)
        const subLinks = wsLinks.filter((l) => l.parentId === id)
        count += subFolders.length + subLinks.length
        subFolders.forEach((f) => stack.push(f.id))
      }
      return count
    },
    [wsFolders, wsLinks]
  )

  const matchesSearch = useCallback((name) => !!name && name.toLowerCase().includes(query), [query])

  // Cross-workspace search: independent of the currently active workspace, so results
  // from every workspace show up together, rendered as a flat list (see Tree.jsx).
  const globalSearchResults = useMemo(() => {
    if (!query) return { folders: [], links: [] }
    const matchedFolders = sortFolders(folders.filter((f) => matchesSearch(f.name)))
    const matchedLinks = links.filter((l) => matchesSearch(l.title) || (l.url || "").toLowerCase().includes(query))
    return { folders: matchedFolders, links: matchedLinks }
  }, [query, folders, links, matchesSearch, sortFolders])

  function getWorkspaceName(workspaceId) {
    const w = workspaces.find((x) => x.id === workspaceId)
    return w ? w.name : ""
  }

  function getFolderPath(folderId) {
    if (!folderId) return ""
    const parts = []
    let current = folders.find((f) => f.id === folderId)
    while (current) {
      parts.unshift(current.name)
      current = current.parentId ? folders.find((f) => f.id === current.parentId) : null
    }
    return parts.join(" / ")
  }

  // Single folder selected -> new items are created inside it (VS Code-style).
  // A workspace selection (or nothing selected) resolves to null, i.e. workspace root.
  const selectedFolderId = selection.length === 1 && selection[0].type === "folder" ? selection[0].id : null

  const flatVisible = useMemo(() => {
    if (query) {
      const out = []
      globalSearchResults.folders.forEach((f) => out.push({ type: "folder", id: f.id }))
      globalSearchResults.links.forEach((l) => out.push({ type: "link", id: l.id }))
      return out
    }
    const out = []
    function walk(parentId) {
      childFolders(parentId).forEach((f) => {
        out.push({ type: "folder", id: f.id })
        if (expanded[f.id]) walk(f.id)
      })
      childLinks(parentId).forEach((l) => {
        out.push({ type: "link", id: l.id })
      })
    }
    walk(null)
    return out
  }, [query, globalSearchResults, childFolders, childLinks, expanded])

  // -------------------------------------------------------------------
  // Selection
  // -------------------------------------------------------------------
  function isSelected(type, id) {
    return selection.some((s) => s.type === type && s.id === id)
  }

  function clickSelect(type, id, evt) {
    if (evt.shiftKey && lastSelected) {
      const a = flatVisible.findIndex((x) => x.type === lastSelected.type && x.id === lastSelected.id)
      const b = flatVisible.findIndex((x) => x.type === type && x.id === id)
      if (a !== -1 && b !== -1) {
        const [lo, hi] = a < b ? [a, b] : [b, a]
        setSelection(flatVisible.slice(lo, hi + 1))
        return
      }
    }
    if (evt.ctrlKey || evt.metaKey) {
      setSelection((prev) =>
        prev.some((s) => s.type === type && s.id === id)
          ? prev.filter((s) => !(s.type === type && s.id === id))
          : [...prev, { type, id }]
      )
      setLastSelected({ type, id })
      return
    }
    // plain single click -> select just this item (folder, link, or workspace row)
    setSelection([{ type, id }])
    setLastSelected({ type, id })
  }

  // Clicking empty space (not a folder/link/workspace row) clears the selection.
  function clearSelection() {
    setSelection([])
    setLastSelected(null)
  }

  function toggleWorkspaceCollapsed(id) {
    setCollapsedWorkspaces((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  // -------------------------------------------------------------------
  // CRUD
  // -------------------------------------------------------------------
  function createWorkspace(name) {
    const cleanName = name.trim() || "Untitled Workspace"
    if (workspaces.some(w => w.name.toLowerCase() === cleanName.toLowerCase())) {
      setToast("A workspace with this name already exists")
      return
    }
    pushHistory()
    const now = Date.now()
    const ws = { id: makeId(), name: cleanName, createdAt: now, updatedAt: now }
    setWorkspaces((prev) => [...prev, ws])
    setActiveWorkspaceId(ws.id)
  }

  function makeFolderRecord(name, parentId, now = Date.now()) {
    return {
      id: makeId(),
      workspaceId: activeWorkspaceId,
      parentId: parentId || null,
      name: name.trim() || "New Folder",
      color: "",
      starred: false,
      createdAt: now,
      updatedAt: now
    }
  }

  function createFolder(name, parentId) {
    if (!activeWorkspaceId) return
    const cleanName = name.trim() || "New Folder"
    if (folders.some(f => f.workspaceId === activeWorkspaceId && f.parentId === (parentId || null) && f.name.toLowerCase() === cleanName.toLowerCase())) {
      setToast("A folder with this name already exists here")
      return
    }
    pushHistory()
    const now = Date.now()
    const folder = makeFolderRecord(cleanName, parentId, now)
    setFolders((prev) => [...prev, folder])
    if (parentId) setExpanded((prev) => ({ ...prev, [parentId]: true }))
  }

  async function createLink(title, url, parentId, targetWorkspaceId = activeWorkspaceId, fileObject = null) {
    const wsId = targetWorkspaceId || activeWorkspaceId
    if (!wsId || (!url.trim() && !fileObject)) return

    if (fileObject) {
      await createFiles([{ title: title || fileObject.name, fileObject, url: url || fileObject.name }], parentId, wsId)
      return
    }

    const rawClean = cleanCorruptedUrl(url.trim()).replace(/^["']|["']$/g, "").trim()
    const isWeb = isWebUrl(rawClean)

    let cleanUrl = isWeb ? normalizeLinkUrl(rawClean) : normalizeFileUrl(rawClean)
    const cleanTitle = inferDefaultTitle(cleanUrl, title)
    if (!cleanUrl) return
    if (links.some(l => l.workspaceId === wsId && l.parentId === (parentId || null) && l.title.toLowerCase() === cleanTitle.toLowerCase())) {
      setToast("A link or file with this name already exists here")
      return
    }

    const isFile = isFileUrl(cleanUrl) || !isWeb
    let backupFileId = null
    if (isFile) {
      if (!isAbsoluteFileUrl(cleanUrl)) {
        try {
          cleanUrl = await resolveAbsoluteFileUrl(cleanUrl || cleanTitle)
        } catch {}
      }
      backupFileId = makeId()
      backupLocalFile(cleanUrl, backupFileId).catch((err) =>
        console.warn("[TabExplorer] Backup creation failed:", err)
      )
    }

    pushHistory()
    const now = Date.now()
    const link = {
      id: makeId(),
      workspaceId: wsId,
      parentId: parentId || null,
      title: cleanTitle,
      url: cleanUrl,
      backupFileId: backupFileId,
      favicon: isFile ? "" : (getDomainFromUrl(cleanUrl) ? faviconUrl(getDomainFromUrl(cleanUrl)) : ""),
      icon: isFile ? "" : inferLinkIcon(cleanUrl, cleanTitle),
      createdAt: now,
      updatedAt: now
    }
    setLinks((prev) => [...prev, link])
    if (parentId && wsId === activeWorkspaceId) setExpanded((prev) => ({ ...prev, [parentId]: true }))
  }

  async function createFiles(filesList, targetFolderId = null, targetWorkspaceId = activeWorkspaceId) {
    const wsId = targetWorkspaceId || activeWorkspaceId
    if (!filesList || !filesList.length || !wsId) return

    const now = Date.now()
    const existing = links.filter((l) => l.workspaceId === wsId && l.parentId === (targetFolderId || null))
    const existingTitles = new Set(existing.map((l) => l.title.toLowerCase()))

    const toAdd = []
    let skipped = 0

    for (const file of filesList) {
      const cleanTitle = (file.title || "").trim() || "Untitled"
      let rawUrl = cleanCorruptedUrl((file.url || "").trim())
      if (!rawUrl && cleanTitle) {
        rawUrl = cleanTitle
      }
      if (!rawUrl && !file.fileObject) continue

      if (existingTitles.has(cleanTitle.toLowerCase())) {
        skipped += 1
        continue
      }
      existingTitles.add(cleanTitle.toLowerCase())

      // Case A: Dragged or pasted from OS with binary Blob / File object
      if (file.fileObject) {
        const fileId = makeId()
        try {
          await saveFileRecord({
            id: fileId,
            name: cleanTitle,
            type: file.type || file.fileObject.type || "application/octet-stream",
            size: file.size != null ? file.size : file.fileObject.size,
            blob: file.fileObject,
            originalPath: rawUrl || "",
            createdAt: now
          })
          const viewerUrl = chrome.runtime.getURL(`tabs/viewer.html?id=${fileId}`)
          toAdd.push({
            id: makeId(),
            workspaceId: wsId,
            parentId: targetFolderId || null,
            title: cleanTitle,
            url: viewerUrl,
            fileId: fileId,
            isStoredFile: true,
            fileSize: file.size != null ? file.size : file.fileObject.size,
            fileType: file.type || file.fileObject.type || "",
            originalPath: rawUrl || "",
            favicon: "",
            icon: "",
            createdAt: now,
            updatedAt: now
          })
          continue
        } catch (err) {
          console.error("[TabExplorer] Failed to save file blob into IndexedDB:", err)
        }
      }

      // Case B: File path from clipboard text or drag without fileObject
      const isWeb = isWebUrl(rawUrl)
      let cleanUrl = isWeb ? normalizeLinkUrl(rawUrl) : normalizeFileUrl(rawUrl)

      let backupFileId = null
      if (!isWeb && isFileUrl(cleanUrl)) {
        if (!isAbsoluteFileUrl(cleanUrl)) {
          try {
            cleanUrl = await resolveAbsoluteFileUrl(cleanUrl || cleanTitle)
          } catch (e) {
            console.warn("[TabExplorer] resolveAbsoluteFileUrl failed:", e)
          }
        }
        backupFileId = makeId()
        backupLocalFile(cleanUrl, backupFileId).catch((err) =>
          console.warn("[TabExplorer] Background backup failed:", err)
        )
      }

      const isFile = isFileUrl(cleanUrl)
      toAdd.push({
        id: makeId(),
        workspaceId: wsId,
        parentId: targetFolderId || null,
        title: cleanTitle,
        url: cleanUrl,
        backupFileId: backupFileId,
        favicon: "",
        icon: isFile ? "" : inferLinkIcon(cleanUrl, cleanTitle),
        createdAt: now,
        updatedAt: now
      })
    }

    if (!toAdd.length) {
      if (skipped > 0) {
        setToast(`Skipped ${skipped} duplicate file(s)`)
      }
      return
    }

    pushHistory()
    setLinks((prev) => [...prev, ...toAdd])
    if (targetFolderId && wsId === activeWorkspaceId) {
      setExpanded((prev) => ({ ...prev, [targetFolderId]: true }))
    }
    setToast(`Added ${toAdd.length} file(s)${skipped ? ` Â· skipped ${skipped} duplicate(s)` : ""}`)
  }

  async function createDroppedFoldersAndFiles(droppedNodes, targetFolderId = null, targetWorkspaceId = activeWorkspaceId) {
    const wsId = targetWorkspaceId || activeWorkspaceId
    if (!wsId || !droppedNodes || !droppedNodes.length) return

    const now = Date.now()
    const newFolders = []
    const newLinks = []
    const filesToSaveInDB = []
    const expandedFolderIds = []
    if (targetFolderId) {
      expandedFolderIds.push(targetFolderId)
    }

    const folderNamesByParent = new Map()
    const linkTitlesByParent = new Map()

    function getFolderNamesSet(parentId) {
      const key = parentId || "__root__"
      if (!folderNamesByParent.has(key)) {
        const existing = folders
          .filter((f) => f.workspaceId === wsId && f.parentId === (parentId || null))
          .map((f) => f.name.toLowerCase())
        folderNamesByParent.set(key, new Set(existing))
      }
      return folderNamesByParent.get(key)
    }

    function getLinkTitlesSet(parentId) {
      const key = parentId || "__root__"
      if (!linkTitlesByParent.has(key)) {
        const existing = links
          .filter((l) => l.workspaceId === wsId && l.parentId === (parentId || null))
          .map((l) => l.title.toLowerCase())
        linkTitlesByParent.set(key, new Set(existing))
      }
      return linkTitlesByParent.get(key)
    }

    function processNode(node, currentParentId) {
      if (!node) return

      if (node.kind === "directory") {
        const folderNames = getFolderNamesSet(currentParentId)
        const uniqueFolderName = getUniqueName(node.name || "New Folder", folderNames)
        folderNames.add(uniqueFolderName.toLowerCase())

        const folderId = makeId()
        newFolders.push({
          id: folderId,
          workspaceId: wsId,
          parentId: currentParentId || null,
          name: uniqueFolderName,
          color: "",
          starred: false,
          createdAt: now,
          updatedAt: now
        })
        expandedFolderIds.push(folderId)

        if (Array.isArray(node.children)) {
          for (const child of node.children) {
            processNode(child, folderId)
          }
        }
      } else if (node.kind === "file") {
        const linkTitles = getLinkTitlesSet(currentParentId)
        const rawTitle = (node.name || "").trim() || "Untitled"
        const uniqueTitle = getUniqueName(rawTitle, linkTitles)
        linkTitles.add(uniqueTitle.toLowerCase())

        if (node.fileObject) {
          const fileId = makeId()
          const fileSize = node.size != null ? node.size : node.fileObject.size
          const fileType = node.type || node.fileObject.type || "application/octet-stream"
          const viewerUrl = chrome.runtime.getURL(`tabs/viewer.html?id=${fileId}`)

          filesToSaveInDB.push({
            id: fileId,
            name: uniqueTitle,
            type: fileType,
            size: fileSize,
            blob: node.fileObject,
            originalPath: node.fullPath || rawTitle,
            createdAt: now
          })

          newLinks.push({
            id: makeId(),
            workspaceId: wsId,
            parentId: currentParentId || null,
            title: uniqueTitle,
            url: viewerUrl,
            fileId: fileId,
            isStoredFile: true,
            fileSize: fileSize,
            fileType: fileType,
            originalPath: node.fullPath || rawTitle,
            favicon: "",
            icon: "",
            createdAt: now,
            updatedAt: now
          })
        } else {
          const rawUrl = (node.fullPath || node.name || "").trim()
          const cleanUrl = normalizeFileUrl(rawUrl)
          newLinks.push({
            id: makeId(),
            workspaceId: wsId,
            parentId: currentParentId || null,
            title: uniqueTitle,
            url: cleanUrl,
            backupFileId: null,
            favicon: "",
            icon: "",
            createdAt: now,
            updatedAt: now
          })
        }
      }
    }

    for (const rootNode of droppedNodes) {
      processNode(rootNode, targetFolderId || null)
    }

    if (newFolders.length === 0 && newLinks.length === 0) return

    if (filesToSaveInDB.length > 0) {
      try {
        await saveFileRecords(filesToSaveInDB)
      } catch (err) {
        console.error("[TabExplorer] Failed to batch save dropped files to IndexedDB:", err)
      }
    }

    pushHistory()

    if (newFolders.length > 0) {
      setFolders((prev) => [...prev, ...newFolders])
    }
    if (newLinks.length > 0) {
      setLinks((prev) => [...prev, ...newLinks])
    }
    if (expandedFolderIds.length > 0 && wsId === activeWorkspaceId) {
      setExpanded((prev) => {
        const next = { ...prev }
        expandedFolderIds.forEach((id) => {
          next[id] = true
        })
        return next
      })
    }

    const firstFolderName = (droppedNodes.find((n) => n.kind === "directory") || {}).name || newFolders[0]?.name || ""
    if (newFolders.length === 1 && firstFolderName) {
      setToast(`Added folder "${firstFolderName}" (${newLinks.length} file${newLinks.length === 1 ? "" : "s"})`)
    } else {
      setToast(`Added ${newFolders.length} folder${newFolders.length === 1 ? "" : "s"} and ${newLinks.length} file${newLinks.length === 1 ? "" : "s"}`)
    }
  }

  async function createLinksFromTabs(tabsList, targetFolderId = null, targetWorkspaceId = activeWorkspaceId) {
    const wsId = targetWorkspaceId || activeWorkspaceId
    if (!tabsList || !tabsList.length || !wsId) return

    const now = Date.now()
    const existing = links.filter((l) => l.workspaceId === wsId && l.parentId === (targetFolderId || null))
    const existingTitles = new Set(existing.map((l) => l.title.toLowerCase()))

    pushHistory()

    const toAdd = []
    for (const tab of tabsList) {
      if (!tab.url) continue
      let cleanUrl = normalizeLinkUrl(cleanCorruptedUrl(tab.url))
      let cleanTitle = inferDefaultTitle(cleanUrl, tab.title || "")

      let uniqueTitle = cleanTitle
      let suffix = 1
      while (existingTitles.has(uniqueTitle.toLowerCase())) {
        uniqueTitle = `${cleanTitle} (${suffix})`
        suffix++
      }
      existingTitles.add(uniqueTitle.toLowerCase())

      toAdd.push({
        id: makeId(),
        workspaceId: wsId,
        parentId: targetFolderId || null,
        title: uniqueTitle,
        url: cleanUrl,
        favicon: tab.favIconUrl || "",
        icon: inferLinkIcon(cleanUrl, uniqueTitle),
        createdAt: now,
        updatedAt: now
      })
    }

    if (toAdd.length > 0) {
      setLinks((prev) => [...prev, ...toAdd])
      if (targetFolderId && wsId === activeWorkspaceId) {
        setExpanded((prev) => ({ ...prev, [targetFolderId]: true }))
      }
      const targetFolder = folders.find((f) => f.id === targetFolderId)
      const locationName = targetFolder ? `"${targetFolder.name}"` : "workspace"
      setToast(`Added ${toAdd.length} tab(s) to ${locationName}`)
    }
  }

  function updateFolderColor(id, color) {
    pushHistory()
    setFolders((prev) => prev.map((f) => (f.id === id ? { ...f, color, updatedAt: Date.now() } : f)))
  }

  function updateFolderDetails(id, name, color, starred) {
    const cleanName = name.trim()
    if (!cleanName) return
    const target = folders.find(f => f.id === id)
    if (target && folders.some(f => f.id !== id && f.workspaceId === target.workspaceId && f.parentId === target.parentId && f.name.toLowerCase() === cleanName.toLowerCase())) {
      setToast("A folder with this name already exists here")
      return
    }
    pushHistory()
    setFolders((prev) => prev.map((f) => (
      f.id === id
        ? { ...f, name: cleanName, color, starred, updatedAt: Date.now() }
        : f
    )))
  }

  function toggleFolderStarred(id) {
    pushHistory()
    setFolders((prev) => prev.map((f) => (f.id === id ? { ...f, starred: !f.starred, updatedAt: Date.now() } : f)))
  }

  function updateWorkspaceName(id, name) {
    const cleanName = name.trim()
    if (!cleanName) return
    if (workspaces.some(w => w.id !== id && w.name.toLowerCase() === cleanName.toLowerCase())) {
      setToast("A workspace with this name already exists")
      return
    }
    pushHistory()
    setWorkspaces((prev) => prev.map((w) => (w.id === id ? { ...w, name: cleanName, updatedAt: Date.now() } : w)))
  }

  async function updateLinkDetails(id, title, url, icon) {
    const rawClean = cleanCorruptedUrl((url || "").trim())
    const isWeb = isWebUrl(rawClean)
    let cleanUrl = isWeb ? normalizeLinkUrl(rawClean) : normalizeFileUrl(rawClean)
    if (!cleanUrl) return
    const cleanTitle = inferDefaultTitle(cleanUrl, title)
    const target = links.find(l => l.id === id)
    if (target && links.some(l => l.id !== id && l.workspaceId === target.workspaceId && l.parentId === target.parentId && l.title.toLowerCase() === cleanTitle.toLowerCase())) {
      setToast("A link or file with this name already exists here")
      return
    }
    let backupFileId = target ? target.backupFileId : null
    if (!isWeb && isFileUrl(cleanUrl)) {
      if (!isAbsoluteFileUrl(cleanUrl)) {
        try {
          cleanUrl = await resolveAbsoluteFileUrl(cleanUrl || cleanTitle)
        } catch {}
      }
      if (!backupFileId || cleanUrl !== target?.url) {
        backupFileId = backupFileId || makeId()
        backupLocalFile(cleanUrl, backupFileId).catch(console.warn)
      }
    }
    if (target && target.fileId && target.title !== cleanTitle) {
      updateFileRecordName(target.fileId, cleanTitle).catch(console.warn)
    }
    pushHistory()
    const isFile = isFileUrl(cleanUrl)
    const urlChanged = target ? target.url !== cleanUrl : false
    const oldDomain = target ? getDomainFromUrl(target.url) : ""
    const newDomain = getDomainFromUrl(cleanUrl)

    let updatedIcon = icon !== undefined ? icon : (isFile ? "" : inferLinkIcon(cleanUrl, cleanTitle))
    if (!isFile) {
      const isMismatched = isIconMismatched(updatedIcon, cleanUrl)
      const wasOldIcon = (
        !updatedIcon ||
        isMismatched ||
        (urlChanged && (
          updatedIcon === target?.icon ||
          (typeof updatedIcon === "string" && updatedIcon.includes("/_favicon/") && !updatedIcon.includes(encodeURIComponent(cleanUrl))) ||
          (oldDomain && typeof updatedIcon === "string" && updatedIcon.includes(oldDomain) && !updatedIcon.includes(newDomain))
        ))
      )
      if (wasOldIcon) {
        updatedIcon = inferLinkIcon(cleanUrl, cleanTitle)
      }
    }

    let updatedFavicon = target ? (target.favicon || "") : ""
    if (isFile) {
      updatedFavicon = ""
    } else if (urlChanged || !updatedFavicon || isIconMismatched(updatedFavicon, cleanUrl) || (oldDomain && updatedFavicon.includes(oldDomain) && !updatedFavicon.includes(newDomain))) {
      updatedFavicon = newDomain ? faviconUrl(newDomain) : ""
    }

    setLinks((prev) => prev.map((l) => (
      l.id === id
        ? {
            ...l,
            title: cleanTitle,
            url: cleanUrl,
            backupFileId: backupFileId,
            icon: updatedIcon,
            favicon: updatedFavicon,
            updatedAt: Date.now()
          }
        : l
    )))
  }

  function startRename(type, id, currentName) {
    setRenamingId(`${type}:${id}`)
    setRenameDraft(currentName)
  }

  function commitRename() {
    if (!renamingId) return
    const [type, id] = renamingId.split(":")
    const name = renameDraft.trim()
    if (name) {
      if (type === "folder") {
        const target = folders.find(f => f.id === id)
        if (target && folders.some(f => f.id !== id && f.workspaceId === target.workspaceId && f.parentId === target.parentId && f.name.toLowerCase() === name.toLowerCase())) {
          setToast("A folder with this name already exists here")
          return
        }
      } else if (type === "link") {
        const target = links.find(l => l.id === id)
        if (target && links.some(l => l.id !== id && l.workspaceId === target.workspaceId && l.parentId === target.parentId && l.title.toLowerCase() === name.toLowerCase())) {
          setToast("A link with this name already exists here")
          return
        }
        if (target && target.fileId) {
          updateFileRecordName(target.fileId, name).catch(console.warn)
        }
      } else if (type === "workspace") {
        if (workspaces.some(w => w.id !== id && w.name.toLowerCase() === name.toLowerCase())) {
          setToast("A workspace with this name already exists")
          return
        }
      }
      pushHistory()
      if (type === "folder") setFolders((prev) => prev.map((f) => (f.id === id ? { ...f, name, updatedAt: Date.now() } : f)))
      else if (type === "link") setLinks((prev) => prev.map((l) => (l.id === id ? { ...l, title: name, updatedAt: Date.now() } : l)))
      else if (type === "workspace") setWorkspaces((prev) => prev.map((w) => (w.id === id ? { ...w, name, updatedAt: Date.now() } : w)))
    }
    setRenamingId(null)
    setRenameDraft("")
  }

  function collectDescendants(folderId) {
    const folderIds = [folderId]
    const linkIds = []
    const stack = [folderId]
    while (stack.length) {
      const id = stack.pop()
      folders.filter((f) => f.parentId === id).forEach((f) => {
        folderIds.push(f.id)
        stack.push(f.id)
      })
      links.filter((l) => l.parentId === id).forEach((l) => linkIds.push(l.id))
    }
    return { folderIds, linkIds }
  }

  function deleteItems(items) {
    if (!items.length) return
    pushHistory()
    const foldersToDelete = new Set()
    const linksToDelete = new Set()
    items.forEach((it) => {
      if (it.type === "folder") {
        const { folderIds, linkIds } = collectDescendants(it.id)
        folderIds.forEach((id) => foldersToDelete.add(id))
        linkIds.forEach((id) => linksToDelete.add(id))
      } else if (it.type === "link") {
        linksToDelete.add(it.id)
      }
    })

    const deletedFileIds = []
    links.forEach((l) => {
      if (linksToDelete.has(l.id)) {
        if (l.fileId) deletedFileIds.push(l.fileId)
        if (l.backupFileId) deletedFileIds.push(l.backupFileId)
      }
    })
    if (deletedFileIds.length > 0) {
      markFilesDeleted(deletedFileIds).catch(console.error)
    }

    setFolders((prev) => prev.filter((f) => !foldersToDelete.has(f.id)))
    setLinks((prev) => prev.filter((l) => !linksToDelete.has(l.id)))
    setSelection((prev) => prev.filter((s) => !items.some((it) => it.type === s.type && it.id === s.id)))
    setToast(`Deleted ${foldersToDelete.size + linksToDelete.size} item(s)`)
    scheduleOrphanCleanup()
  }

  // Quick single-item delete via the row's X icon (independent of multi-select).
  function deleteOne(type, id) {
    deleteItems([{ type, id }])
  }

  function deleteWorkspace(id) {
    pushHistory()
    const deletedFileIds = []
    links.forEach((l) => {
      if (l.workspaceId === id) {
        if (l.fileId) deletedFileIds.push(l.fileId)
        if (l.backupFileId) deletedFileIds.push(l.backupFileId)
      }
    })
    if (deletedFileIds.length > 0) {
      markFilesDeleted(deletedFileIds).catch(console.error)
    }

    setWorkspaces((prev) => prev.filter((w) => w.id !== id))
    setFolders((prev) => prev.filter((f) => f.workspaceId !== id))
    setLinks((prev) => prev.filter((l) => l.workspaceId !== id))
    if (activeWorkspaceId === id) {
      const remaining = workspaces.filter((w) => w.id !== id)
      setActiveWorkspaceId(remaining[0] ? remaining[0].id : null)
    }
    scheduleOrphanCleanup()
  }

  // -------------------------------------------------------------------
  // Clipboard
  // -------------------------------------------------------------------
  function copySelection(mode) {
    if (!selection.length) return
    setClipboard({ mode, items: selection })
    setToast(mode === "cut" ? "Cut to clipboard" : "Copied to clipboard")
  }

  async function pasteFromSystemClipboard(targetFolderId, targetWorkspaceId = activeWorkspaceId) {
    const wsId = targetWorkspaceId || activeWorkspaceId
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        if (typeof navigator.clipboard.read === "function") {
          try {
            const clipboardItems = await navigator.clipboard.read()
            const files = []
            for (const item of clipboardItems) {
              for (const type of item.types) {
                if (
                  type.startsWith("image/") ||
                  type === "application/pdf" ||
                  type.startsWith("text/") ||
                  type === "application/json"
                ) {
                  const blob = await item.getType(type)
                  const name = blob.name || `file-${Date.now()}.${type.split("/")[1] || "bin"}`
                  files.push({
                    title: name,
                    fileObject: blob,
                    size: blob.size,
                    type: blob.type || type,
                    url: normalizeFileUrl(name)
                  })
                }
              }
            }
            if (files.length > 0) {
              await createFiles(files, targetFolderId, wsId)
              return
            }
          } catch {}
        }

        if (typeof navigator.clipboard.readText === "function") {
          const text = await navigator.clipboard.readText()
          if (text && text.trim()) {
            const files = extractFilesFromText(text)
            if (files.length > 0) {
              await createFiles(files, targetFolderId, wsId)
              return
            }
            const links = extractLinksFromText(text)
            if (links.length > 0) {
              links.forEach((l) => createLink(l.title, l.url, targetFolderId, wsId))
              return
            }
          }
        }
      }
      setToast("Clipboard is empty")
    } catch {
      setToast("Clipboard is empty")
    }
  }

  function pasteInto(targetFolderId, targetWorkspaceId = activeWorkspaceId) {
    const wsId = targetWorkspaceId || activeWorkspaceId
    if (!clipboard || !clipboard.items.length) {
      pasteFromSystemClipboard(targetFolderId, wsId)
      return
    }
    pushHistory()
    const now = Date.now()

    // Remove items from clipboard that are descendants of other folders in the clipboard,
    // so we don't paste them twice (once inside the parent, once at the target root).
    const topLevelClipboardFolderIds = new Set(clipboard.items.filter(i => i.type === "folder").map(i => i.id))
    const allClipboardDescendantFolders = new Set()
    const allClipboardDescendantLinks = new Set()
    topLevelClipboardFolderIds.forEach(fid => {
      const { folderIds, linkIds } = collectDescendants(fid)
      folderIds.forEach(id => { if (id !== fid) allClipboardDescendantFolders.add(id) })
      linkIds.forEach(id => allClipboardDescendantLinks.add(id))
    })

    const topLevelItems = clipboard.items.filter(it => {
      if (it.type === "folder" && allClipboardDescendantFolders.has(it.id)) return false
      if (it.type === "link" && allClipboardDescendantLinks.has(it.id)) return false
      return true
    })

    if (clipboard.mode === "cut") {
      const folderIds = new Set(topLevelItems.filter((i) => i.type === "folder").map((i) => i.id))
      const linkIds = new Set(topLevelItems.filter((i) => i.type === "link").map((i) => i.id))
      
      const descendantFolderIds = new Set()
      const descendantLinkIds = new Set()

      folderIds.forEach((fid) => {
        const { folderIds: descF, linkIds: descL } = collectDescendants(fid)
        if (descF.includes(targetFolderId)) {
          folderIds.delete(fid) // no dropping a folder into itself
        } else {
          descF.forEach(id => { if (id !== fid) descendantFolderIds.add(id) })
          descL.forEach(id => descendantLinkIds.add(id))
        }
      })
      
      setFolders((prev) => prev.map((f) => {
        if (folderIds.has(f.id)) return { ...f, parentId: targetFolderId, workspaceId: wsId, updatedAt: now }
        if (descendantFolderIds.has(f.id)) return { ...f, workspaceId: wsId, updatedAt: now }
        return f
      }))
      setLinks((prev) => prev.map((l) => {
        if (linkIds.has(l.id)) return { ...l, parentId: targetFolderId, workspaceId: wsId, updatedAt: now }
        if (descendantLinkIds.has(l.id)) return { ...l, workspaceId: wsId, updatedAt: now }
        return l
      }))
      setClipboard(null)
    } else {
      const newFolders = []
      const newLinks = []
      function duplicateFolder(sourceId, newParentId) {
        const src = folders.find((f) => f.id === sourceId)
        if (!src) return
        const clone = { ...src, id: makeId(), parentId: newParentId, workspaceId: wsId, createdAt: now, updatedAt: now }
        newFolders.push(clone)
        folders.filter((f) => f.parentId === sourceId).forEach((f) => duplicateFolder(f.id, clone.id))
        links.filter((l) => l.parentId === sourceId).forEach((l) => {
          let newLink = { ...l, id: makeId(), parentId: clone.id, workspaceId: wsId, createdAt: now, updatedAt: now }
          if (l.fileId) {
            const newFId = makeId()
            duplicateFileRecord(l.fileId, newFId).catch(console.warn)
            newLink.fileId = newFId
            newLink.url = chrome.runtime.getURL("tabs/viewer.html?id=" + newFId)
          }
          if (l.backupFileId) {
            const newBId = makeId()
            duplicateFileRecord(l.backupFileId, newBId).catch(console.warn)
            newLink.backupFileId = newBId
          }
          newLinks.push(newLink)
        })
      }
      topLevelItems.forEach((it) => {
        if (it.type === "folder") duplicateFolder(it.id, targetFolderId)
        else {
          const src = links.find((l) => l.id === it.id)
          if (src) {
            let newLink = { ...src, id: makeId(), parentId: targetFolderId, workspaceId: wsId, createdAt: now, updatedAt: now }
            if (src.fileId) {
              const newFId = makeId()
              duplicateFileRecord(src.fileId, newFId).catch(console.warn)
              newLink.fileId = newFId
              newLink.url = chrome.runtime.getURL("tabs/viewer.html?id=" + newFId)
            }
            if (src.backupFileId) {
              const newBId = makeId()
              duplicateFileRecord(src.backupFileId, newBId).catch(console.warn)
              newLink.backupFileId = newBId
            }
            newLinks.push(newLink)
          }
        }
      })
      setFolders((prev) => [...prev, ...newFolders])
      setLinks((prev) => [...prev, ...newLinks])
    }
    setToast("Pasted")
    if (targetFolderId && wsId === activeWorkspaceId) setExpanded((prev) => ({ ...prev, [targetFolderId]: true }))
  }

  function pasteTargetFolderId() {
    if (selection.length === 1 && selection[0].type === "folder") return selection[0].id
    return null
  }

  // -------------------------------------------------------------------
  // Drag & drop: move folders/links directly to a new parent (or the
  // workspace root when targetFolderId is null), without going through
  // the clipboard. Shares the same "no dropping a folder into itself or
  // its own descendants" guard as cut/paste.
  // -------------------------------------------------------------------
  function moveItems(items, targetFolderId, targetWorkspaceId = activeWorkspaceId) {
    if (!items || !items.length) return

    const folderItems = items.filter((i) => i.type === "folder")
    const linkItems = items.filter((i) => i.type === "link")

    const validFolderIds = new Set(
      folderItems
        .filter((i) => i.id !== targetFolderId)
        .filter((i) => {
          const { folderIds: desc } = collectDescendants(i.id)
          return !desc.includes(targetFolderId)
        })
        .map((i) => i.id)
    )
    const validLinkIds = new Set(linkItems.map((i) => i.id))

    const changedFolders = folders.some((f) => validFolderIds.has(f.id) && (f.parentId !== targetFolderId || f.workspaceId !== targetWorkspaceId))
    const changedLinks = links.some((l) => validLinkIds.has(l.id) && (l.parentId !== targetFolderId || l.workspaceId !== targetWorkspaceId))
    if (!changedFolders && !changedLinks) return

    // If moving to a new workspace, we must update the workspaceId of all descendants too!
    const descendantFolderIds = new Set()
    const descendantLinkIds = new Set()
    validFolderIds.forEach((id) => {
      const { folderIds, linkIds } = collectDescendants(id)
      folderIds.forEach(fid => descendantFolderIds.add(fid))
      linkIds.forEach(lid => descendantLinkIds.add(lid))
    })

    pushHistory()
    const now = Date.now()
    setFolders((prev) => prev.map((f) => {
      if (validFolderIds.has(f.id)) return { ...f, parentId: targetFolderId, workspaceId: targetWorkspaceId, updatedAt: now }
      if (descendantFolderIds.has(f.id)) return { ...f, workspaceId: targetWorkspaceId, updatedAt: now }
      return f
    }))
    setLinks((prev) => prev.map((l) => {
      if (validLinkIds.has(l.id)) return { ...l, parentId: targetFolderId, workspaceId: targetWorkspaceId, updatedAt: now }
      if (descendantLinkIds.has(l.id)) return { ...l, workspaceId: targetWorkspaceId, updatedAt: now }
      return l
    }))
    if (targetFolderId && targetWorkspaceId === activeWorkspaceId) setExpanded((prev) => ({ ...prev, [targetFolderId]: true }))
    setToast(`Moved ${validFolderIds.size + validLinkIds.size} item(s)`)
  }

  // -------------------------------------------------------------------
  // Chrome tabs integration
  // -------------------------------------------------------------------
  async function openSaveTabs() {
    try {
      const tabs = await chrome.tabs.query({ currentWindow: true })
      setModal({ type: "saveTabs", targetId: selectedFolderId, ...captureSaveTabs(tabs), id: makeId() })
    } catch {
      setToast("Could not read this window's tabs. Try Save tabs again.")
    }
  }

  function saveTabs(targetFolderId, mode, tabs, folderName) {
    if (!activeWorkspaceId || !tabs?.length) return
    const now = Date.now()
    const folder = folderName ? makeFolderRecord(folderName, null, now) : null
    const parentId = folder?.id || targetFolderId || null
    if (parentId && !folder && !wsFolders.some(item => item.id === parentId)) {
      setToast("Choose a folder in the current workspace.")
      return
    }
    const inTarget = link => link.workspaceId === activeWorkspaceId && link.parentId === parentId
    const existing = links.filter(inTarget)
    const seen = new Set(mode === "append" ? existing.map(link => link.url) : [])
    const added = []
    for (const tab of tabs) {
      if (seen.has(tab.url)) continue
      seen.add(tab.url)
      added.push({
        id: makeId(), workspaceId: activeWorkspaceId, parentId, title: tab.title || tab.url,
        url: tab.url, favicon: tab.favIconUrl || "", icon: inferLinkIcon(tab.url, tab.title || tab.url),
        createdAt: now, updatedAt: now
      })
    }
    if (added.length) {
      pushHistory()
      const nextLinks = [...(mode === "replace" ? links.filter(link => !inTarget(link)) : links), ...added]
      const nextFolders = folder ? [...folders, folder] : folders
      const nextExpanded = parentId ? { ...expanded, [parentId]: true } : expanded
      // Commit immediately so closing the panel after Save cannot cancel the write.
      saveState({ workspaces, folders: nextFolders, links: nextLinks, activeWorkspaceId, expanded: nextExpanded })
      setLinks(nextLinks)
      if (folder) setFolders(nextFolders)
      if (parentId) setExpanded(nextExpanded)
    }
    const skipped = tabs.length - added.length
    setToast(`Saved ${added.length} tab(s)${skipped ? ` · skipped ${skipped} duplicate(s)` : ""}`)
    setModal(null)
  }

  // Accepts either a single target ({type, id}) or an array of targets (multi-select "Open").
  // Results are de-duplicated by link id so overlapping selections (e.g. a folder and one
  // of its own links both selected) don't open the same tab twice.
  function collectLinksForOpen(target) {
    if (Array.isArray(target)) {
      const seen = new Set()
      const collected = []
      target.forEach((t) => {
        collectLinksForOpen(t).forEach((l) => {
          if (!seen.has(l.id)) {
            seen.add(l.id)
            collected.push(l)
          }
        })
      })
      return collected
    }
    if (target.type === "workspace") return links.filter((l) => l.workspaceId === target.id)
    if (target.type === "link") {
      const l = links.find((x) => x.id === target.id)
      return l ? [l] : []
    }
    const { linkIds } = collectDescendants(target.id)
    return links.filter((l) => linkIds.includes(l.id))
  }

  function createTabSafely(url, active = true) {
    if (typeof chrome === "undefined" || !chrome.tabs) {
      window.open(url, "_blank")
      return
    }
    try {
      const res = chrome.tabs.create({ url, active }, () => {
        if (chrome.runtime.lastError) {
          const msg = chrome.runtime.lastError.message || ""
          if (url.startsWith("file://") && (msg.includes("file") || msg.includes("access") || msg.includes("Cannot navigate to a \"file\" URL"))) {
            setToast("To open local files directly from disk, please enable 'Allow access to file URLs' in extension settings.")
            try {
              chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` })
            } catch {}
          } else {
            setToast(`Could not open: ${msg}`)
          }
        }
      })
      if (res && typeof res.catch === "function") {
        res.catch((err) => {
          const msg = err && err.message ? err.message : String(err)
          if (url.startsWith("file://") && (msg.includes("file") || msg.includes("access") || msg.includes("Cannot navigate to a \"file\" URL"))) {
            setToast("To open local files directly from disk, please enable 'Allow access to file URLs' in extension settings.")
            try {
              chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` })
            } catch {}
          } else {
            setToast(`Could not open: ${msg}`)
          }
        })
      }
    } catch (err) {
      setToast(`Could not open: ${err.message || err}`)
    }
  }

  async function openUrl(target, active = true) {
    if (!target) return
    const rawUrl = typeof target === "string" ? target : (target.url || "")
    if (!rawUrl) return

    const link = typeof target === "object" && target.id ? target : links.find((l) => l.url === rawUrl || l.id === rawUrl)

    const uncorrupted = cleanCorruptedUrl(rawUrl)
    const isWeb = isWebUrl(uncorrupted)

    if (isWeb) {
      const finalWebUrl = normalizeLinkUrl(uncorrupted)
      if (rawUrl !== finalWebUrl) {
        setLinks((prev) => prev.map((l) => (l.url === rawUrl ? { ...l, url: finalWebUrl, updatedAt: Date.now() } : l)))
      }
      createTabSafely(finalWebUrl, active)
      return
    }

    let finalFileUrl = normalizeFileUrl(uncorrupted).replace(/^["']|["']$/g, "").trim()
    if (finalFileUrl.startsWith("file:///") && !isAbsoluteFileUrl(finalFileUrl)) {
      try {
        const resolved = await resolveAbsoluteFileUrl(finalFileUrl)
        if (resolved && isAbsoluteFileUrl(resolved)) {
          finalFileUrl = resolved
          if (link) {
            setLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, url: resolved, updatedAt: Date.now() } : l)))
          }
        }
      } catch (err) {
        console.warn("[TabExplorer] Failed to resolve file URL on open:", err)
      }
    }

    const possibleDiskPath = (link && link.originalPath) || (finalFileUrl.startsWith("file://") ? finalFileUrl : "")

    // =========================================================================
    // 1. PRIMARY: Try to open through the version saved in the extension
    // =========================================================================
    let savedRecord = null

    // A) Check direct viewer URL
    if (rawUrl.includes("tabs/viewer.html")) {
      try {
        const urlObj = new URL(rawUrl, "chrome-extension://dummy/")
        const fid = urlObj.searchParams.get("id")
        if (fid) {
          const rec = await getFileRecord(fid)
          if (rec && rec.blob) savedRecord = rec
        }
      } catch {}
    }

    // B) Check link.fileId
    if (!savedRecord && link && link.fileId) {
      try {
        const rec = await getFileRecord(link.fileId)
        if (rec && rec.blob) savedRecord = rec
      } catch {}
    }

    // C) Check link.backupFileId
    if (!savedRecord && link && link.backupFileId) {
      try {
        const rec = await getFileRecord(link.backupFileId)
        if (rec && rec.blob) savedRecord = rec
      } catch {}
    }

    // D) Search IndexedDB by originalPath or filename
    if (!savedRecord) {
      const searchTarget = finalFileUrl || (link && (link.originalPath || link.url || link.title))
      if (searchTarget) {
        try {
          const rec = await findFileRecordByPath(searchTarget)
          if (rec && rec.blob) {
            savedRecord = rec
            if (link && !link.backupFileId) {
              setLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, backupFileId: rec.id, updatedAt: Date.now() } : l)))
            }
          }
        } catch {}
      }
    }

    // If extension stored version exists and works, open it in viewer!
    if (savedRecord && savedRecord.blob) {
      const viewerUrl = chrome.runtime.getURL(`tabs/viewer.html?id=${savedRecord.id}`)
      createTabSafely(viewerUrl, active)
      return
    }

    // =========================================================================
    // 2. FALLBACK: If saved version doesn't exist or doesn't work, use absolute path
    // =========================================================================
    const diskUrlToOpen = possibleDiskPath || finalFileUrl

    if (diskUrlToOpen && diskUrlToOpen.startsWith("file://")) {
      if (chrome.extension && typeof chrome.extension.isAllowedFileSchemeAccess === "function") {
        chrome.extension.isAllowedFileSchemeAccess((isAllowed) => {
          if (!isAllowed) {
            setToast("To open local file paths directly, please enable 'Allow access to file URLs' in extension settings.")
            try {
              chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` })
            } catch {}
            return
          }
          createTabSafely(diskUrlToOpen, active)
        })
        return
      }
      createTabSafely(diskUrlToOpen, active)
      return
    }

    createTabSafely(finalFileUrl || rawUrl, active)
  }

  async function openTabsBatched(itemsList) {
    if (typeof chrome === "undefined" || !chrome.tabs || !itemsList || !itemsList.length) return
    const resolvedList = await Promise.all(
      itemsList.map(async (item) => {
        const rawUrl = typeof item === "string" ? item : (item.url || "")
        const link = typeof item === "object" && item.id ? item : links.find((l) => l.url === rawUrl || l.id === rawUrl)

        const uncorrupted = cleanCorruptedUrl(rawUrl)
        if (isWebUrl(uncorrupted)) {
          if (rawUrl !== uncorrupted) {
            setLinks((prev) => prev.map((l) => (l.url === rawUrl ? { ...l, url: uncorrupted, updatedAt: Date.now() } : l)))
          }
          return normalizeLinkUrl(uncorrupted)
        }

        let norm = normalizeFileUrl(uncorrupted)
        if (norm && norm.startsWith("file:///") && !isAbsoluteFileUrl(norm)) {
          try {
            const res = await resolveAbsoluteFileUrl(norm)
            if (res && isAbsoluteFileUrl(res)) {
              if (link) {
                setLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, url: res, updatedAt: Date.now() } : l)))
              }
              norm = res
            }
          } catch {}
        }

        // 1. Try extension storage first
        let savedRecord = null
        if (rawUrl.includes("tabs/viewer.html")) {
          try {
            const urlObj = new URL(rawUrl, "chrome-extension://dummy/")
            const fid = urlObj.searchParams.get("id")
            if (fid) {
              const rec = await getFileRecord(fid)
              if (rec && rec.blob) savedRecord = rec
            }
          } catch {}
        }
        if (!savedRecord && link && link.fileId) {
          try {
            const rec = await getFileRecord(link.fileId)
            if (rec && rec.blob) savedRecord = rec
          } catch {}
        }
        if (!savedRecord && link && link.backupFileId) {
          try {
            const rec = await getFileRecord(link.backupFileId)
            if (rec && rec.blob) savedRecord = rec
          } catch {}
        }
        if (!savedRecord) {
          const searchTarget = norm || (link && (link.originalPath || link.url || link.title))
          if (searchTarget) {
            try {
              const rec = await findFileRecordByPath(searchTarget)
              if (rec && rec.blob) {
                savedRecord = rec
                if (link && !link.backupFileId) {
                  setLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, backupFileId: rec.id, updatedAt: Date.now() } : l)))
                }
              }
            } catch {}
          }
        }

        if (savedRecord && savedRecord.blob) {
          return chrome.runtime.getURL(`tabs/viewer.html?id=${savedRecord.id}`)
        }

        // 2. Fallback to absolute disk path
        const diskPath = (link && link.originalPath) || (norm && norm.startsWith("file://") ? norm : "")
        return diskPath || norm || rawUrl
      })
    )
    const normalized = resolvedList.filter(Boolean)
    if (!normalized.length) return

    const hasFileUrls = normalized.some((u) => u.startsWith("file://"))
    if (hasFileUrls && chrome.extension && typeof chrome.extension.isAllowedFileSchemeAccess === "function") {
      chrome.extension.isAllowedFileSchemeAccess((isAllowed) => {
        if (!isAllowed) {
          setToast("To open local files directly from disk, please enable 'Allow access to file URLs' in extension settings.")
          try {
            chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` })
          } catch {}
          const nonFileUrls = normalized.filter((u) => !u.startsWith("file://"))
          if (nonFileUrls.length) runBatched(nonFileUrls)
          return
        }
        runBatched(normalized)
      })
      return
    }

    runBatched(normalized)

    function runBatched(list) {
      let i = 0
      function openNext() {
        const batch = list.slice(i, i + BATCH_SIZE)
        batch.forEach((url) => createTabSafely(url, false))
        i += BATCH_SIZE
        if (i < list.length) setTimeout(openNext, BATCH_DELAY_MS)
      }
      openNext()
    }
  }

  function requestOpen(target) {
    const targetLinks = collectLinksForOpen(target)
    if (!targetLinks.length) {
      setToast("Nothing to open")
      return
    }
    if (targetLinks.length === 1) {
      openUrl(targetLinks[0])
      return
    }
    if (targetLinks.length > BATCH_SIZE) {
      setModal({ type: "batchWarning", target, count: targetLinks.length })
      return
    }
    openTabsBatched(targetLinks)
  }

  // Opens exactly the set of items the user multi-selected (folders and/or links),
  // instead of silently falling back to "open the whole workspace".
  function requestOpenMultiple(items) {
    const targetLinks = collectLinksForOpen(items)
    if (!targetLinks.length) {
      setToast("Nothing to open")
      return
    }
    if (targetLinks.length === 1) {
      openUrl(targetLinks[0])
      return
    }
    if (targetLinks.length > BATCH_SIZE) {
      setModal({ type: "batchWarning", target: items, count: targetLinks.length })
      return
    }
    openTabsBatched(targetLinks)
  }

  // -------------------------------------------------------------------
  // Keyboard shortcuts
  // -------------------------------------------------------------------
  useEffect(() => {
    if (!loaded) return
    function onKeyDown(e) {
      if (renamingId || modal) return
      const tag = (e.target && e.target.tagName) || ""
      if (tag === "INPUT" || tag === "TEXTAREA") return

      const cmd = e.ctrlKey || e.metaKey
      if (cmd && e.key.toLowerCase() === "a") {
        e.preventDefault()
        setSelection(flatVisible)
      } else if (cmd && e.key.toLowerCase() === "c") {
        e.preventDefault()
        copySelection("copy")
      } else if (cmd && e.key.toLowerCase() === "x") {
        e.preventDefault()
        copySelection("cut")
      } else if (cmd && e.key.toLowerCase() === "v") {
        // Allow the native paste event to fire with e.clipboardData.
        // The onPaste handler below captures both OS files/paths and internal clipboard items.
      } else if (cmd && e.toLowerCase?.() === "e" || (cmd && e.key && e.key.toLowerCase() === "e")) {
        e.preventDefault()
        if (selection.length > 0) {
          exportSelection(selection)
        } else if (activeWorkspaceId) {
          exportSelection([{ type: "workspace", id: activeWorkspaceId }])
        }
      } else if (cmd && e.key.toLowerCase() === "z") {
        e.preventDefault()
        undo()
      } else if (cmd && e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault()
        openSaveTabs()
      } else if (e.key === "Escape") {
        clearSelection()
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selection.length) {
          e.preventDefault()
          deleteItems(selection)
        }
      } else if (e.key === "Enter") {
        if (selection.length) {
          e.preventDefault()
          requestOpenMultiple(selection)
        }
      } else if (e.key === "F2") {
        if (selection.length === 1) {
          const sel = selection[0]
          const item = sel.type === "folder" ? folders.find((f) => f.id === sel.id) : links.find((l) => l.id === sel.id)
          if (item) startRename(sel.type, sel.id, sel.type === "folder" ? item.name : item.title)
        }
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, selection, flatVisible, clipboard, renamingId, folders, links, selectedFolderId, modal])

  useEffect(() => {
    if (!loaded) return
    function onPaste(e) {
      if (renamingId) return
      const tag = (e.target && e.target.tagName) || ""
      if (tag === "INPUT" || tag === "TEXTAREA") return

      // 0. Check if folders or directory entries are in clipboardData
      const droppedEntries = extractDroppedEntries(e.clipboardData)
      if (droppedEntries.some((en) => en && en.isDirectory)) {
        e.preventDefault()
        readAllDroppedEntries(droppedEntries).then((trees) => {
          if (trees && trees.length > 0) {
            createDroppedFoldersAndFiles(trees, pasteTargetFolderId(), activeWorkspaceId)
          }
        })
        return
      }

      // 1. Check if files or links are in clipboardData
      const dropped = extractDroppedItems(e.clipboardData)
      if (dropped.files && dropped.files.length > 0) {
        e.preventDefault()
        createFiles(dropped.files, pasteTargetFolderId(), activeWorkspaceId)
        return
      }
      if (dropped.links && dropped.links.length > 0) {
        e.preventDefault()
        dropped.links.forEach((l) => createLink(l.title, l.url, pasteTargetFolderId(), activeWorkspaceId))
        return
      }

      // 2. If internal clipboard has items, paste internal clipboard items
      if (clipboard && clipboard.items && clipboard.items.length) {
        e.preventDefault()
        pasteInto(pasteTargetFolderId(), activeWorkspaceId)
        return
      }

      // 3. Check plain text
      const rawText = e.clipboardData ? e.clipboardData.getData("text/plain") : ""
      if (rawText && rawText.trim()) {
        const textFiles = extractFilesFromText(rawText)
        if (textFiles && textFiles.length > 0) {
          e.preventDefault()
          createFiles(textFiles, pasteTargetFolderId(), activeWorkspaceId)
          return
        }
        const textLinks = extractLinksFromText(rawText)
        if (textLinks && textLinks.length > 0) {
          e.preventDefault()
          textLinks.forEach((l) => createLink(l.title, l.url, pasteTargetFolderId(), activeWorkspaceId))
          return
        }
      }
    }
    window.addEventListener("paste", onPaste)
    return () => window.removeEventListener("paste", onPaste)
  }, [loaded, renamingId, clipboard, activeWorkspaceId, selectedFolderId, selection, links, folders])

  // -------------------------------------------------------------------
  // Context menu
  // -------------------------------------------------------------------
  function openContextMenu(e, target) {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({ x: e.clientX, y: e.clientY, target })
  }

  useEffect(() => {
    function closeOnOutsidePointerDown(e) {
      if (e.target && e.target.closest && e.target.closest(".ctx-menu")) return
      setContextMenu(null)
    }
    window.addEventListener("pointerdown", closeOnOutsidePointerDown, true)
    return () => window.removeEventListener("pointerdown", closeOnOutsidePointerDown, true)
  }, [])

  return {
    // data
    workspaces, folders, links, activeWorkspaceId, activeWorkspace, expanded, loaded, loadError, retryLoad,
    wsFolders, wsLinks, childFolders, childLinks, directCount, countUnder, matchesSearch, query,
    globalChildFolders, globalChildLinks, globalDirectCount,
    globalSearchResults, getWorkspaceName, getFolderPath,
    FOLDER_PALETTE,
    // workspace collapse (independent of the workspace switcher)
    collapsedWorkspaces, toggleWorkspaceCollapsed,
    // selection
    selection, isSelected, clickSelect, clearSelection, selectedFolderId, setSelection,
    // rename
    renamingId, renameDraft, setRenameDraft, startRename, commitRename, setRenamingId,
    // search
    search, setSearch,
    // clipboard
    clipboard, copySelection, pasteInto, pasteTargetFolderId,
    // drag & drop
    moveItems,
    // context menu
    contextMenu, openContextMenu, setContextMenu,
    // modal
    modal, setModal,
    // toast
    toast, setToast,
    // backup
    exportData, exportSelection, importData, applyImport, resetData,
    // crud
    createWorkspace, createFolder, createLink, createLinksFromTabs, createFiles, createDroppedFoldersAndFiles, updateFolderColor, updateFolderDetails, toggleFolderStarred, updateLinkDetails, updateWorkspaceName, deleteItems, deleteOne, deleteWorkspace,
    setActiveWorkspaceId, setExpanded,
    // tabs
    openUrl, createTabSafely, saveTabs, openSaveTabs, requestOpen, requestOpenMultiple, collectLinksForOpen, openTabsBatched,
    // undo
    undo, historyCount
  }
}

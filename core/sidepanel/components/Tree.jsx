import React, { useEffect, useMemo, useRef, useState } from "react"
import { ChevronRight, Star, X } from "lucide-react"
import {
  inferLinkIcon,
  isFileUrl,
  isWebUrl,
  normalizeLinkUrl,
  normalizeFileUrl,
  extractDroppedItems,
  extractDroppedEntries,
  readAllDroppedEntries,
  extractFilesFromDataTransfer,
  resolveDroppedTabs,
  resolveIconUrl,
  getDomainFromUrl,
  faviconUrl,
  isIconMismatched
} from "../lib/utils"
import { FileIconGlyph } from "../lib/fileIcons"
import { prefetchFileForLink, getCachedFileForLink } from "../lib/fileStorage"

function getIconSources(link) {
  if (!link || !link.url) return []
  const sources = []

  const currentExtId = typeof chrome !== "undefined" && chrome?.runtime?.id ? chrome.runtime.id : ""

  // 1. link.icon (with stale extension ID updated to current runtime ID)
  // Skip if icon belongs to a different domain/service than link.url
  if (link.icon && typeof link.icon === "string" && !isIconMismatched(link.icon, link.url)) {
    const resolved = resolveIconUrl(link.icon, link.url)
    if (resolved && !sources.includes(resolved)) {
      sources.push(resolved)
    }
  }

  // 2. If chrome extension _favicon endpoint is available, and link.url is web URL
  if (currentExtId && isWebUrl(link.url) && /^https?:\/\//i.test(link.url)) {
    const chromeFavicon = `chrome-extension://${currentExtId}/_favicon/?pageUrl=${encodeURIComponent(link.url)}&size=64`
    if (!sources.includes(chromeFavicon)) {
      sources.push(chromeFavicon)
    }
  }

  // 3. link.favicon (the real site favicon URL captured when saving tab)
  // Skip if favicon belongs to a different domain/service than link.url
  if (link.favicon && typeof link.favicon === "string" && !link.favicon.startsWith("chrome://") && !isIconMismatched(link.favicon, link.url)) {
    if (!sources.includes(link.favicon)) {
      sources.push(link.favicon)
    }
  }

  // 4. Reliable domain favicon service (Google S2 Favicon API)
  const domain = getDomainFromUrl(link.url)
  if (domain) {
    const s2 = faviconUrl(domain)
    if (!sources.includes(s2)) {
      sources.push(s2)
    }
  }

  return sources
}

function WebLinkIcon({ link }) {
  const sources = useMemo(() => getIconSources(link), [link.id, link.url, link.icon, link.favicon])
  const [sourceIndex, setSourceIndex] = useState(0)

  useEffect(() => {
    setSourceIndex(0)
  }, [link.id, link.url, link.icon, link.favicon])

  if (sourceIndex < sources.length) {
    return (
      <img
        key={sources[sourceIndex]}
        src={sources[sourceIndex]}
        width="12"
        height="12"
        onError={() => setSourceIndex((prev) => prev + 1)}
        style={{ flexShrink: 0, borderRadius: 2 }}
        alt=""
      />
    )
  }

  const fallback = (link.title || link.url || "?").trim().charAt(0).toUpperCase()
  return <span className="link-fallback" title={link.url}>{fallback}</span>
}

function LinkGlyph({ link }) {
  const isFile = isFileUrl(link.url) || !!link.fileId || !!link.isStoredFile || !!link.backupFileId

  if (isFile) {
    return <FileIconGlyph link={link} size={12} />
  }

  return <WebLinkIcon link={link} />
}

function darkerFolderBack(frontColor) {
  const hex = (frontColor || "#2B2B2B").replace("#", "")
  if (!/^[0-9a-f]{6}$/i.test(hex)) return "#242424"
  const ratio = 0x24 / 0x2b
  const channels = [0, 2, 4].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16)
    return Math.max(0, Math.min(255, Math.round(value * ratio))).toString(16).padStart(2, "0")
  })
  return `#${channels.join("")}`
}

function FolderGlyph({ color }) {
  const front = color || "#2B2B2B"
  const back = darkerFolderBack(front)
  return (
    <svg viewBox="0 0 16 13" className="folder-glyph" aria-hidden="true">
      <path d="M0 2.4C0 1.4 0.8 0.6 1.8 0.6H6L7.4 2H14.2C15.2 2 16 2.8 16 3.8V10.6C16 11.6 15.2 12.4 14.2 12.4H1.8C0.8 12.4 0 11.6 0 10.6V2.4Z" fill={back} />
      <path d="M0 4.2H16V10.6C16 11.6 15.2 12.4 14.2 12.4H1.8C0.8 12.4 0 11.6 0 10.6V4.2Z" fill={front} />
    </svg>
  )
}

function RenameInput({ value, onChange, onCommit, onCancel }) {
  return (
    <input
      autoFocus
      className="rename-input"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onCommit}
      onKeyDown={(e) => {
        if (e.key === "Enter") onCommit()
        if (e.key === "Escape") onCancel()
      }}
      onClick={(e) => e.stopPropagation()}
    />
  )
}

// Builds a stable key for drag-over tracking so folder ids and link ids
// (and the special "root" target) can never collide.
function dragKey(type, id) {
  return `${type}:${id}`
}

// How close (in px) the pointer must be to the top/bottom edge of the
// scrollable tree container before we start auto-scrolling during a drag.
const AUTO_SCROLL_THRESHOLD = 52
const AUTO_SCROLL_MIN_STEP = 3
const AUTO_SCROLL_MAX_STEP = 16

export default function Tree({ engine }) {
  const {
    activeWorkspaceId,
    folders = [], links = [], collectLinksForOpen,
    childFolders, childLinks, wsFolders, wsLinks, expanded, setExpanded,
    isSelected, clickSelect, directCount, selection, selectedFolderId,
    renamingId, renameDraft, setRenameDraft, commitRename, setRenamingId, startRename,
    openContextMenu, query, deleteOne, toggleFolderStarred, clearSelection,
    globalSearchResults, getFolderPath, getWorkspaceName,
    globalChildFolders, globalChildLinks, globalDirectCount,
    moveItems, setToast, setActiveWorkspaceId, openUrl
  } = engine

  const [hoveredFolderId, setHoveredFolderId] = useState(null)
  const scopeFolderId = hoveredFolderId || selectedFolderId

  // Drag & drop UI state (purely visual — the actual mutation lives in moveItems).
  const [dragOverKey, setDragOverKey] = useState(null)
  const pointerDragRef = useRef(null)
  const lastHoveredTargetRef = useRef(null)
  const [pointerDragPos, setPointerDragPos] = useState(null)
  const [nativeDraggedItems, setNativeDraggedItems] = useState(null)
  const [nativeDragging, setNativeDragging] = useState(false)
  const isNativeDragActiveRef = useRef(false)
  const activeFileDrag = useRef(null)
  const treeContainerRef = useRef(null)
  const lastPointerPosRef = useRef(null)

  const draggingKeys = useMemo(() => {
    if (!nativeDragging && !pointerDragPos) return null
    const items = (pointerDragPos && pointerDragRef.current?.items) || (nativeDragging ? nativeDraggedItems : null)
    return items ? new Set(items.map((it) => dragKey(it.type, it.id))) : null
  }, [pointerDragPos, nativeDragging, nativeDraggedItems])

  // Ensure that any drag state is completely reset whenever tree contents or active workspace change
  useEffect(() => {
    setNativeDraggedItems(null)
    setNativeDragging(false)
    isNativeDragActiveRef.current = false
    setPointerDragPos(null)
    pointerDragRef.current = null
    setDragOverKey(null)
  }, [folders, links, activeWorkspaceId])

  const scopeIds = useMemo(() => {
    const folderSet = new Set()
    const linkSet = new Set()
    if (!scopeFolderId) return { folders: folderSet, links: linkSet }
    const stack = [scopeFolderId]
    while (stack.length) {
      const id = stack.pop()
      childFolders(id).forEach((f) => {
        folderSet.add(f.id)
        stack.push(f.id)
      })
      childLinks(id).forEach((l) => linkSet.add(l.id))
    }
    return { folders: folderSet, links: linkSet }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeFolderId, childFolders, childLinks, wsFolders, wsLinks])

  function updateDropTargetAt(x, y) {
    const el = document.elementFromPoint(x, y)
    let newDragOverKey = null
    let targetEl = null
    if (el) {
      targetEl = el.closest('[data-dropkey]')
      if (targetEl) {
        newDragOverKey = targetEl.getAttribute('data-dropkey')
      }
    }
    setDragOverKey(newDragOverKey)

    if (lastHoveredTargetRef.current !== targetEl) {
      if (lastHoveredTargetRef.current) {
        lastHoveredTargetRef.current.classList.remove('ws-header-drop-target')
      }
      if (targetEl && newDragOverKey && newDragOverKey.startsWith('workspace:')) {
        targetEl.classList.add('ws-header-drop-target')
      }
      lastHoveredTargetRef.current = targetEl
    }
  }

  // Continuous auto-scroll loop during drag (essential for touchpad users who hold their
  // finger at the top or bottom of the panel to scroll without needing a mouse wheel).
  useEffect(() => {
    const isDragging = !!pointerDragPos || nativeDragging
    if (!isDragging) return

    let rafId
    function tick() {
      const el = treeContainerRef.current
      const pos = lastPointerPosRef.current
      if (el && pos) {
        const { x, y } = pos
        const rect = el.getBoundingClientRect()
        let scrolled = false

        // Check horizontal tolerance (allow cursor to be slightly left/right of tree container)
        const withinHorizontal = x >= rect.left - 50 && x <= rect.right + 50

        if (withinHorizontal) {
          // Top auto-scroll zone: cursor near or above the top edge
          if (y <= rect.top + AUTO_SCROLL_THRESHOLD && y >= 0) {
            const dist = (rect.top + AUTO_SCROLL_THRESHOLD) - y
            const ratio = Math.min(1, Math.max(0, dist / AUTO_SCROLL_THRESHOLD))
            const step = Math.round(AUTO_SCROLL_MIN_STEP + (AUTO_SCROLL_MAX_STEP - AUTO_SCROLL_MIN_STEP) * ratio)
            const oldScroll = el.scrollTop
            el.scrollTop = Math.max(0, el.scrollTop - step)
            if (el.scrollTop !== oldScroll) scrolled = true
          }
          // Bottom auto-scroll zone: cursor near or below the bottom edge
          else if (y >= rect.bottom - AUTO_SCROLL_THRESHOLD && y <= window.innerHeight) {
            const dist = y - (rect.bottom - AUTO_SCROLL_THRESHOLD)
            const ratio = Math.min(1, Math.max(0, dist / AUTO_SCROLL_THRESHOLD))
            const step = Math.round(AUTO_SCROLL_MIN_STEP + (AUTO_SCROLL_MAX_STEP - AUTO_SCROLL_MIN_STEP) * ratio)
            const oldScroll = el.scrollTop
            const maxScroll = el.scrollHeight - el.clientHeight
            el.scrollTop = Math.min(maxScroll, el.scrollTop + step)
            if (el.scrollTop !== oldScroll) scrolled = true
          }
        }

        // If the tree scrolled under the cursor, update the hovered drop target in real time
        if (scrolled && pointerDragRef.current?.active) {
          updateDropTargetAt(x, y)
        }
      }
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [!!pointerDragPos, nativeDragging])

  useEffect(() => {
    function onWindowDragEnd() {
      handleItemDragEnd()
    }
    function onWindowDragOver(e) {
      lastPointerPosRef.current = { x: e.clientX, y: e.clientY }
      if (!nativeDragging) setNativeDragging(true)
      isNativeDragActiveRef.current = true
      updateDropTargetAt(e.clientX, e.clientY)
    }
    window.addEventListener("dragend", onWindowDragEnd)
    window.addEventListener("dragover", onWindowDragOver)
    return () => {
      window.removeEventListener("dragend", onWindowDragEnd)
      window.removeEventListener("dragover", onWindowDragOver)
    }
  }, [nativeDragging])

  // Pre-load file blobs in memory for instant drag-and-drop file access
  useEffect(() => {
    if (!wsLinks || !wsLinks.length) return
    const timeout = setTimeout(() => {
      wsLinks.forEach((link) => {
        if (link.fileId || link.backupFileId || link.isStoredFile || isFileUrl(link.url)) {
          prefetchFileForLink(link)
        }
      })
    }, 150)
    return () => clearTimeout(timeout)
  }, [wsLinks])

  // When selection changes, immediately prefetch all selected items so they are ready to drag
  useEffect(() => {
    if (!selection || !selection.length) return
    selection.forEach((item) => {
      if (item.type === "link") {
        const link = links.find((l) => l.id === item.id)
        if (link) prefetchFileForLink(link)
      } else if (item.type === "folder") {
        const nested = collectLinksForOpen ? collectLinksForOpen(item) : []
        nested.forEach((l) => prefetchFileForLink(l))
      }
    })
  }, [selection, links, collectLinksForOpen])

  function handleItemDragStart(e, item, rawItem) {
    if (renamingId) {
      e.preventDefault()
      return
    }

    const isMulti = isSelected(item.type, item.id) && selection.length > 1
    const itemsToDrag = isMulti ? selection : [item]

    isNativeDragActiveRef.current = true
    setNativeDragging(true)
    setNativeDraggedItems(itemsToDrag)
    pointerDragRef.current = null
    setPointerDragPos(null)

    e.dataTransfer.effectAllowed = "copyMove"
    e.dataTransfer.setData("application/x-tabexplorer-items", JSON.stringify(itemsToDrag))

    const uriList = []
    const plainList = []
    const htmlList = []
    let primaryDownloadUrl = null
    const activeDragFiles = []

    // Collect all links involved in the drag (including children if a folder is dragged)
    const allLinksToProcess = collectLinksForOpen(itemsToDrag)
    const fileLinks = allLinksToProcess.filter(
      link => isFileUrl(link.url) || link.fileId || link.isStoredFile || link.backupFileId
    )
    const hasAnyFiles = fileLinks.length > 0

    allLinksToProcess.forEach((link) => {
      const isFile = isFileUrl(link.url) || !!link.fileId || !!link.isStoredFile || !!link.backupFileId
      const cached = getCachedFileForLink(link)
      const displayName = link.title || (cached && cached.file && cached.file.name) || "file"

      if (isFile) {
        if (cached && (cached.file || cached.record)) {
          if (cached.file) {
            try {
              e.dataTransfer.items.add(cached.file)
            } catch (err) {
              console.warn("[TabExplorer] Could not add file to dataTransfer:", err)
            }
          }
          if (cached.base64) {
            activeDragFiles.push({
              name: cached.file?.name || cached.record?.name || displayName,
              type: cached.file?.type || cached.record?.type || "application/octet-stream",
              size: cached.record?.size || cached.file?.size || 0,
              base64: cached.base64
            })
          }
        }
        plainList.push(displayName)
      } else {
        const effectiveUrl = link.url || ""
        if (effectiveUrl) {
          uriList.push(effectiveUrl)
          plainList.push(link.originalPath || effectiveUrl)
          htmlList.push(`<a href="${effectiveUrl}">${displayName}</a>`)
        }
      }
    })

    // If dragging an empty folder, still provide folder name in plain text
    if (!allLinksToProcess.length && itemsToDrag.length === 1 && itemsToDrag[0].type === "folder") {
      const folder = folders.find((f) => f.id === itemsToDrag[0].id) || rawItem
      if (folder) plainList.push(folder.name || "folder")
    }

    if (hasAnyFiles) {
      const dragId = crypto.randomUUID()
      activeFileDrag.current = dragId
      try {
        e.dataTransfer.setData("text/x-tabexplorer-file", JSON.stringify({ dragId, count: fileLinks.length }))
        e.dataTransfer.setData("application/x-tabexplorer-file-drag", "true")
        e.dataTransfer.setData("application/x-tabexplorer-drag", "true")
      } catch {}

      const filePayload = {
        dragId,
        files: activeDragFiles,
        timestamp: Date.now()
      }
      try {
        chrome.storage.local.set({ __tabExplorerActiveDrag: filePayload })
      } catch {}

      const uncachedLinks = allLinksToProcess.filter((l) => {
        const isFile = isFileUrl(l.url) || !!l.fileId || !!l.isStoredFile || !!l.backupFileId
        return isFile && !getCachedFileForLink(l)?.base64
      })

      if (uncachedLinks.length > 0) {
        Promise.all(uncachedLinks.map((l) => prefetchFileForLink(l))).then((entries) => {
          const additional = []
          entries.forEach((ent, idx) => {
            if (ent && ent.base64) {
              const l = uncachedLinks[idx]
              additional.push({
                name: ent.file?.name || ent.record?.name || l.title || "file",
                type: ent.file?.type || ent.record?.type || "application/octet-stream",
                size: ent.record?.size || ent.file?.size || 0,
                base64: ent.base64
              })
            }
          })
          if (additional.length && activeFileDrag.current === dragId) {
            chrome.storage.local.set({
              __tabExplorerActiveDrag: { ...filePayload, files: [...activeDragFiles, ...additional] }
            })
          }
        })
      }
    } else {
      // Normal web bookmarks drag
      if (primaryDownloadUrl) {
        try {
          e.dataTransfer.setData("DownloadURL", primaryDownloadUrl)
        } catch {}
      }
      if (uriList.length) {
        try {
          e.dataTransfer.setData("text/uri-list", uriList.join("\r\n"))
        } catch {}
      }
      if (htmlList.length) {
        try {
          e.dataTransfer.setData("text/html", htmlList.join("<br/>"))
        } catch {}
      }
    }

    if (plainList.length) {
      try {
        e.dataTransfer.setData("text/plain", plainList.join("\n"))
      } catch {}
    }

    if (itemsToDrag.length > 1) {
      try {
        const dragBadge = document.createElement("div")
        dragBadge.innerText = `${itemsToDrag.length} items`
        dragBadge.style.position = "absolute"
        dragBadge.style.top = "-9999px"
        dragBadge.style.left = "-9999px"
        dragBadge.style.padding = "5px 10px"
        dragBadge.style.background = "#2563eb"
        dragBadge.style.color = "#ffffff"
        dragBadge.style.fontWeight = "600"
        dragBadge.style.fontSize = "12px"
        dragBadge.style.borderRadius = "6px"
        dragBadge.style.boxShadow = "0 4px 12px rgba(0,0,0,0.3)"
        dragBadge.style.zIndex = "99999"
        document.body.appendChild(dragBadge)
        e.dataTransfer.setDragImage(dragBadge, dragBadge.offsetWidth / 2, dragBadge.offsetHeight / 2)
        setTimeout(() => {
          if (dragBadge.parentNode) dragBadge.parentNode.removeChild(dragBadge)
        }, 0)
      } catch {}
    }
  }

  function handleItemDragEnd() {
    activeFileDrag.current = null
    isNativeDragActiveRef.current = false
    setNativeDragging(false)
    setNativeDraggedItems(null)
    lastPointerPosRef.current = null
    setDragOverKey(null)
    if (lastHoveredTargetRef.current) {
      lastHoveredTargetRef.current.classList.remove('ws-header-drop-target')
      lastHoveredTargetRef.current = null
    }
    try {
      chrome.storage.local.remove("__tabExplorerActiveDrag")
    } catch {}
  }

  useEffect(() => {
    function onPointerMove(e) {
      const state = pointerDragRef.current
      if (!state) return
      
      if (!state.active) {
        const dx = e.clientX - state.startX
        const dy = e.clientY - state.startY
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
          state.active = true
        } else {
          return
        }
      }

      lastPointerPosRef.current = { x: e.clientX, y: e.clientY }
      setPointerDragPos({ x: e.clientX, y: e.clientY, numItems: state.items.length })
      updateDropTargetAt(e.clientX, e.clientY)
    }

    function onPointerUp(e) {
      if (lastHoveredTargetRef.current) {
        lastHoveredTargetRef.current.classList.remove('ws-header-drop-target')
        lastHoveredTargetRef.current = null
      }
      const state = pointerDragRef.current
      if (state && state.active) {
         try {
           const el = document.elementFromPoint(e.clientX, e.clientY)
           if (el) {
              const targetEl = el.closest('[data-dropkey]')
              if (targetEl) {
                 const target = targetEl.getAttribute('data-droptarget')
                 let targetFolderId = null
                 let targetWorkspaceId = activeWorkspaceId

                 if (target === "__root__") {
                     targetFolderId = null
                     targetWorkspaceId = activeWorkspaceId
                 } else if (target && target.startsWith("__workspace__")) {
                     targetFolderId = null
                     targetWorkspaceId = target.slice("__workspace__".length)
                 } else {
                     targetFolderId = target
                     targetWorkspaceId = activeWorkspaceId
                 }
                 
                 engine.moveItems(state.items, targetFolderId, targetWorkspaceId)
                 engine.clearSelection() // Clear selection so it doesn't look stuck
                 if (targetWorkspaceId !== activeWorkspaceId) {
                   engine.setActiveWorkspaceId(targetWorkspaceId)
                 }
                 if (engine.setToast) engine.setToast(`Moved to workspace ${targetWorkspaceId}`)
              }
           }
         } catch (err) {
           if (engine.setToast) engine.setToast(`Error: ${err.message}`)
         }
      }
      pointerDragRef.current = null
      lastPointerPosRef.current = null
      setPointerDragPos(null)
      setDragOverKey(null)
      setNativeDraggedItems(null)
      setNativeDragging(false)
      isNativeDragActiveRef.current = false
    }

    window.addEventListener("pointermove", onPointerMove)
    window.addEventListener("pointerup", onPointerUp)
    window.addEventListener("pointercancel", onPointerUp)
    return () => {
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerup", onPointerUp)
      window.removeEventListener("pointercancel", onPointerUp)
    }
  }, [moveItems])

  function handleDragOverTarget(e, key) {
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = "copy"
    setDragOverKey(key)
    lastPointerPosRef.current = { x: e.clientX, y: e.clientY }
    isNativeDragActiveRef.current = true
    if (!nativeDragging) setNativeDragging(true)
  }

  function handleDragLeaveTarget(e, key) {
    e.stopPropagation()
    setDragOverKey((prev) => (prev === key ? null : prev))
  }

  async function handleDropTarget(e, targetFolderId) {
    e.preventDefault()
    e.stopPropagation()
    setDragOverKey(null)
    isNativeDragActiveRef.current = false
    setNativeDragging(false)
    setNativeDraggedItems(null)
    lastPointerPosRef.current = null
    try {
      chrome.storage.local.remove("__tabExplorerActiveDrag")
    } catch {}

    // SYNCHRONOUSLY capture dropped directory entries before any async operations
    const droppedEntries = extractDroppedEntries(e.dataTransfer)

    // 1. Check for internal move JSON payload
    const tabExplorerData = e.dataTransfer.getData("application/x-tabexplorer-items")
    if (tabExplorerData) {
      try {
        const items = JSON.parse(tabExplorerData)
        if (Array.isArray(items) && items.length && items[0].id && items[0].type) {
          moveItems(items, targetFolderId)
          clearSelection()
          return
        }
      } catch {}
    }

    const raw = e.dataTransfer.getData("text/plain")
    if (raw) {
      try {
        const items = JSON.parse(raw)
        if (Array.isArray(items) && items.length && items[0].id && items[0].type) {
          moveItems(items, targetFolderId)
          clearSelection()
          return
        }
      } catch {
        // not a JSON internal move payload
      }
    }

    // 2. Check for browser tabs dragged from BrowserTabsTray (instant synchronous payload)
    const browserTabsData = e.dataTransfer.getData("application/x-tabexplorer-browser-tabs")
    if (browserTabsData) {
      try {
        const tabs = JSON.parse(browserTabsData)
        if (Array.isArray(tabs) && tabs.length > 0) {
          if (engine.createLinksFromTabs) {
            await engine.createLinksFromTabs(tabs, targetFolderId, activeWorkspaceId)
          } else {
            tabs.forEach((t) => {
              if (engine.createLink) engine.createLink(t.title, t.url, targetFolderId, activeWorkspaceId)
            })
          }
          return
        }
      } catch {}
    }

    // 3. Check for dropped folders/directories from OS
    if (droppedEntries.some((en) => en && en.isDirectory)) {
      if (engine.createDroppedFoldersAndFiles) {
        const trees = await readAllDroppedEntries(droppedEntries)
        if (trees && trees.length > 0) {
          await engine.createDroppedFoldersAndFiles(trees, targetFolderId, activeWorkspaceId)
          return
        }
      }
    }

    // 4. SYNCHRONOUSLY extract OS files and items before ANY async/await call!
    const dropped = extractDroppedItems(e.dataTransfer)
    if (dropped.files && dropped.files.length > 0) {
      if (engine.createFiles) {
        engine.createFiles(dropped.files, targetFolderId)
      }
      return
    }

    // 5. Check for browser tabs / web links dropped from Chrome address bar or page
    if (dropped.links && dropped.links.length > 0) {
      try {
        const browserTabs = await resolveDroppedTabs(dropped.links)
        if (browserTabs && browserTabs.length > 0) {
          if (engine.createLinksFromTabs) {
            await engine.createLinksFromTabs(browserTabs, targetFolderId, activeWorkspaceId)
          } else {
            browserTabs.forEach((t) => {
              if (engine.createLink) engine.createLink(t.title, t.url, targetFolderId, activeWorkspaceId)
            })
          }
          return
        }
      } catch (err) {
        console.warn("[TabExplorer] resolveDroppedTabs error:", err)
      }

      dropped.links.forEach((l) => {
        if (engine.createLink) engine.createLink(l.title, l.url, targetFolderId)
      })
      return
    }

    // 6. Fallback: single link or path from text/plain
    const trimmed = (raw || "").trim().replace(/^["']|["']$/g, "")
    if (trimmed) {
      if (isWebUrl(trimmed)) {
        if (engine.createLink) engine.createLink("", trimmed, targetFolderId)
      } else if (isFileUrl(trimmed)) {
        if (engine.createFiles) {
          engine.createFiles([{ title: "", url: normalizeFileUrl(trimmed) }], targetFolderId)
        }
      }
    }
  }

  function handleTreeDragOver(e) {
    e.preventDefault()
    e.dataTransfer.dropEffect = "copy"
    setDragOverKey("__root__")
    lastPointerPosRef.current = { x: e.clientX, y: e.clientY }
    isNativeDragActiveRef.current = true
    if (!nativeDragging) setNativeDragging(true)
  }

  function handleTreeDragLeave(e) {
    if (e.currentTarget.contains(e.relatedTarget)) return
    setDragOverKey((prev) => (prev === "__root__" ? null : prev))
    isNativeDragActiveRef.current = false
    setNativeDragging(false)
  }

  function handleTreeDrop(e) {
    isNativeDragActiveRef.current = false
    setNativeDragging(false)
    setNativeDraggedItems(null)
    lastPointerPosRef.current = null
    try {
      chrome.storage.local.remove("__tabExplorerActiveDrag")
    } catch {}
    handleDropTarget(e, null)
  }

  // ---------------------------------------------------------------------
  // Normal (non-search) hierarchical tree — scoped to the active workspace.
  // ---------------------------------------------------------------------
  function renderFolder(folder, depth, global = false) {
    const isOpen = !!expanded[folder.id]
    const kids = global ? globalChildFolders(folder.id) : childFolders(folder.id)
    const kidLinks = global ? globalChildLinks(folder.id) : childLinks(folder.id)
    const count = global ? globalDirectCount(folder.id) : directCount(folder.id)
    const selected = isSelected("folder", folder.id)
    const renaming = renamingId === `folder:${folder.id}`
    const inScope = global ? false : scopeIds.folders.has(folder.id)
    const key = dragKey("folder", folder.id)
    const isDropTarget = global ? false : dragOverKey === key
    const isDragging = global ? false : draggingKeys ? draggingKeys.has(key) : false

    return (
      <div key={folder.id}>
        <div
          className={`row${selected ? " row-selected" : ""}${inScope ? " row-in-scope" : ""}${isDropTarget ? " row-drop-target" : ""}${isDragging ? " row-dragging" : ""}`}
          style={{ paddingLeft: 12 + depth * 16 }}
          data-dropkey={key}
          data-droptarget={folder.id}
          onClick={(e) => {
            e.stopPropagation()
            clickSelect("folder", folder.id, e)
          }}
          onContextMenu={(e) => openContextMenu(e, { type: "folder", id: folder.id })}
          onMouseEnter={() => setHoveredFolderId(folder.id)}
          onMouseLeave={() => setHoveredFolderId((prev) => (prev === folder.id ? null : prev))}
          {...(!global ? {
            onDragOver: (e) => handleDragOverTarget(e, key),
            onDragLeave: (e) => handleDragLeaveTarget(e, key),
            onDrop: (e) => handleDropTarget(e, folder.id)
          } : {})}
        >
          {/* Dedicated, wider hitbox toggle — never part of the draggable content. */}
          <button
            className="chevron-btn"
            draggable={false}
            onClick={(e) => {
              e.stopPropagation()
              setExpanded((prev) => ({ ...prev, [folder.id]: !prev[folder.id] }))
            }}
          >
            <ChevronRight size={13} style={{ transform: isOpen ? "rotate(90deg)" : "rotate(0deg)", transition: "transform .12s ease" }} />
          </button>

          {/* Drag is scoped to the content element only, so the chevron never
              accidentally starts a drag and always toggles reliably. */}
          <div
            className="row-content"
            draggable={!renaming && !global}
            onDragStart={(e) => handleItemDragStart(e, { type: "folder", id: folder.id }, folder)}
            onDragEnd={handleItemDragEnd}
            onPointerEnter={() => {
              const nested = collectLinksForOpen ? collectLinksForOpen({ type: "folder", id: folder.id }) : []
              nested.forEach((l) => prefetchFileForLink(l))
            }}
            {...(!global && !renaming ? {
              onPointerDown: (e) => {
                if (e.button !== 0) return
                const items = isSelected("folder", folder.id) && selection.length > 1 ? selection : [{ type: "folder", id: folder.id }]
                pointerDragRef.current = { active: false, items, startX: e.clientX, startY: e.clientY }
                lastPointerPosRef.current = { x: e.clientX, y: e.clientY }
              }
            } : {})}
          >
            <FolderGlyph color={folder.color} />
            {renaming ? (
              <RenameInput value={renameDraft} onChange={setRenameDraft} onCommit={commitRename} onCancel={() => setRenamingId(null)} />
            ) : (
              <span className="row-label">{folder.name}</span>
            )}
          </div>

          {!renaming && (
            <span className="folder-actions">
              <button
                className="row-delete"
                title="Delete"
                draggable={false}
                onClick={(e) => {
                  e.stopPropagation()
                  deleteOne("folder", folder.id)
                }}
              >
                <X size={13} />
              </button>
              <button
                className={`star-btn${folder.starred ? " star-btn-active" : ""}`}
                title={folder.starred ? "Unstar folder" : "Star folder"}
                draggable={false}
                onClick={(e) => {
                  e.stopPropagation()
                  toggleFolderStarred(folder.id)
                }}
              >
                <Star size={13} className="star-icon" />
              </button>
              <span className="badge">{count}</span>
            </span>
          )}
        </div>
        {isOpen && (
          <div className="tree-guide" style={{ "--guide-left": `${24 + depth * 16}px` }}>
            {kids.map((f) => renderFolder(f, depth + 1, global))}
            {kidLinks.map((l) => renderLink(l, depth + 1, global))}
          </div>
        )}
      </div>
    )
  }

  function renderLink(link, depth, global = false) {
    const selected = isSelected("link", link.id)
    const renaming = renamingId === `link:${link.id}`
    const inScope = global ? false : scopeIds.links.has(link.id)
    const key = dragKey("link", link.id)
    const isDropTarget = global ? false : dragOverKey === key
    const isDragging = global ? false : draggingKeys ? draggingKeys.has(key) : false

    return (
      <div
        key={link.id}
        className={`row${selected ? " row-selected" : ""}${inScope ? " row-in-scope" : ""}${isDropTarget ? " row-drop-target" : ""}${isDragging ? " row-dragging" : ""}`}
        style={{ paddingLeft: 12 + depth * 16 + 19 }}
        data-dropkey={key}
        data-droptarget={link.parentId || "__root__"}
        onClick={(e) => {
          e.stopPropagation()
          clickSelect("link", link.id, e)
        }}
        onDoubleClick={() => {
          if (openUrl) openUrl(link)
          else if (typeof chrome !== "undefined" && chrome.tabs) chrome.tabs.create({ url: normalizeLinkUrl(link.url) })
        }}
        onContextMenu={(e) => openContextMenu(e, { type: "link", id: link.id })}
        {...(!global ? {
          onDragOver: (e) => handleDragOverTarget(e, key),
          onDragLeave: (e) => handleDragLeaveTarget(e, key),
          onDrop: (e) => handleDropTarget(e, link.parentId || null)
        } : {})}
      >
        <div
            className="row-content"
            draggable={!renaming && !global}
            onDragStart={(e) => handleItemDragStart(e, { type: "link", id: link.id }, link)}
            onDragEnd={handleItemDragEnd}
            onPointerEnter={() => prefetchFileForLink(link)}
            {...(!global && !renaming ? {
              onPointerDown: (e) => {
                prefetchFileForLink(link)
                if (e.button !== 0) return
                const items = isSelected("link", link.id) && selection.length > 1 ? selection : [{ type: "link", id: link.id }]
                pointerDragRef.current = { active: false, items, startX: e.clientX, startY: e.clientY }
                lastPointerPosRef.current = { x: e.clientX, y: e.clientY }
              }
            } : {})}
          >
          <LinkGlyph link={link} />
          {renaming ? (
            <RenameInput value={renameDraft} onChange={setRenameDraft} onCommit={commitRename} onCancel={() => setRenamingId(null)} />
          ) : (
            <span className="row-label link-label">{link.title}</span>
          )}
        </div>
        {!renaming && (
          <button
            className="row-delete"
            title="Delete"
            draggable={false}
            onClick={(e) => {
              e.stopPropagation()
              deleteOne("link", link.id)
            }}
          >
            <X size={13} />
          </button>
        )}
      </div>
    )
  }

  // ---------------------------------------------------------------------
  // Search results — flat, cross-workspace, no nesting under parent folders.
  // Drag & drop is intentionally not wired here: dragging a hit into a
  // folder from a different workspace would leave its workspaceId out of
  // sync with its new parent, breaking the flat-model workspace scoping.
  // ---------------------------------------------------------------------
  function renderFlatFolder(folder) {
    const selected = isSelected("folder", folder.id)
    const renaming = renamingId === `folder:${folder.id}`
    const isOpen = !!expanded[folder.id]
    // Global (workspace-agnostic) count/children — this folder may not belong
    // to the currently active workspace at all.
    const count = globalDirectCount(folder.id)
    const path = getFolderPath(folder.parentId)
    const wsName = getWorkspaceName(folder.workspaceId)

    return (
      <div key={`sf-${folder.id}`}>
        <div
          className={`row${selected ? " row-selected" : ""}`}
          style={{ paddingLeft: 12 }}
          onClick={(e) => {
            e.stopPropagation()
            clickSelect("folder", folder.id, e)
          }}
          onContextMenu={(e) => openContextMenu(e, { type: "folder", id: folder.id })}
        >
          <button
            className="chevron-btn"
            onClick={(e) => {
              e.stopPropagation()
              setExpanded((prev) => ({ ...prev, [folder.id]: !prev[folder.id] }))
            }}
          >
            <ChevronRight size={13} style={{ transform: isOpen ? "rotate(90deg)" : "rotate(0deg)", transition: "transform .12s ease" }} />
          </button>
          <div
            className="row-content"
            draggable={!renaming}
            onDragStart={(e) => handleItemDragStart(e, { type: "folder", id: folder.id }, folder)}
            onDragEnd={handleItemDragEnd}
            onPointerEnter={() => {
              const nested = collectLinksForOpen ? collectLinksForOpen({ type: "folder", id: folder.id }) : []
              nested.forEach((l) => prefetchFileForLink(l))
            }}
          >
            <FolderGlyph color={folder.color} />
            {renaming ? (
              <RenameInput value={renameDraft} onChange={setRenameDraft} onCommit={commitRename} onCancel={() => setRenamingId(null)} />
            ) : (
              <span className="row-label">
                {folder.name}
                <span className="search-path">{wsName}{path ? ` / ${path}` : ""}</span>
              </span>
            )}
          </div>
          {!renaming && (
            <span className="folder-actions">
              <button
                className="row-delete"
                title="Delete"
                onClick={(e) => {
                  e.stopPropagation()
                  deleteOne("folder", folder.id)
                }}
              >
                <X size={13} />
              </button>
              <button
                className={`star-btn${folder.starred ? " star-btn-active" : ""}`}
                title={folder.starred ? "Unstar folder" : "Star folder"}
                onClick={(e) => {
                  e.stopPropagation()
                  toggleFolderStarred(folder.id)
                }}
              >
                <Star size={13} className="star-icon" />
              </button>
              <span className="badge">{count}</span>
            </span>
          )}
        </div>
        {/* Expanded contents render via the normal folder/link renderers in
            "global" mode: read-only (no drag) since a search hit's children
            may belong to a different workspace than the active one. */}
        {isOpen && (
          <div className="tree-guide" style={{ "--guide-left": "24px" }}>
            {globalChildFolders(folder.id).map((f) => renderFolder(f, 1, true))}
            {globalChildLinks(folder.id).map((l) => renderLink(l, 1, true))}
          </div>
        )}
      </div>
    )
  }

  function renderFlatLink(link) {
    const selected = isSelected("link", link.id)
    const renaming = renamingId === `link:${link.id}`
    const path = getFolderPath(link.parentId)
    const wsName = getWorkspaceName(link.workspaceId)

    return (
      <div
        key={`sl-${link.id}`}
        className={`row${selected ? " row-selected" : ""}`}
        style={{ paddingLeft: 12 }}
        onClick={(e) => {
          e.stopPropagation()
          clickSelect("link", link.id, e)
        }}
        onDoubleClick={() => {
          if (openUrl) openUrl(link)
          else if (typeof chrome !== "undefined" && chrome.tabs) chrome.tabs.create({ url: normalizeLinkUrl(link.url) })
        }}
        onContextMenu={(e) => openContextMenu(e, { type: "link", id: link.id })}
      >
        <div
          className="row-content"
          draggable={!renaming}
          onDragStart={(e) => handleItemDragStart(e, { type: "link", id: link.id }, link)}
          onDragEnd={handleItemDragEnd}
          onPointerEnter={() => prefetchFileForLink(link)}
        >
          <LinkGlyph link={link} />
          {renaming ? (
            <RenameInput value={renameDraft} onChange={setRenameDraft} onCommit={commitRename} onCancel={() => setRenamingId(null)} />
          ) : (
            <span className="row-label link-label">
              {link.title}
              <span className="search-path">{wsName}{path ? ` / ${path}` : ""}</span>
            </span>
          )}
        </div>
        {!renaming && (
          <button
            className="row-delete"
            title="Delete"
            onClick={(e) => {
              e.stopPropagation()
              deleteOne("link", link.id)
            }}
          >
            <X size={13} />
          </button>
        )}
      </div>
    )
  }

  // Clicking empty tree space (not any row) clears selection. Rows stopPropagation()
  // so this only fires on genuine empty-area clicks.
  function handleEmptyClick(e) {
    e.stopPropagation()
    clearSelection()
  }

  if (query) {
    const { folders: matchedFolders, links: matchedLinks } = globalSearchResults
    return (
      <div className="tree" ref={treeContainerRef} onClick={handleEmptyClick}>
        {matchedFolders.map((f) => renderFlatFolder(f))}
        {matchedLinks.map((l) => renderFlatLink(l))}
        {matchedFolders.length === 0 && matchedLinks.length === 0 && (
          <div className="empty-state">No matching folders or links found.</div>
        )}
      </div>
    )
  }

  return (
    <div
      className={`tree${dragOverKey === "__root__" ? " tree-drop-target" : ""}`}
      ref={treeContainerRef}
      data-dropkey="__root__"
      data-droptarget="__root__"
      onClick={handleEmptyClick}
      onMouseLeave={() => setHoveredFolderId(null)}
      onDragOver={handleTreeDragOver}
      onDragLeave={handleTreeDragLeave}
      onDrop={handleTreeDrop}
    >
      {childFolders(null).map((f) => renderFolder(f, 0))}
      {childLinks(null).map((l) => renderLink(l, 0))}
      {wsFolders.length === 0 && wsLinks.length === 0 && (
        <div className="empty-state">No folders yet. Save your current tabs or create a folder to get started.</div>
      )}
      {pointerDragPos && (
        <div style={{
          position: "fixed",
          top: pointerDragPos.y + 14,
          left: pointerDragPos.x + 14,
          padding: "4px 10px",
          background: "var(--selected-bg)",
          color: "var(--selected-fg)",
          fontSize: 12,
          borderRadius: 6,
          boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
          whiteSpace: "nowrap",
          pointerEvents: "none",
          zIndex: 9999
        }}>
          {pointerDragPos.numItems} item{pointerDragPos.numItems !== 1 ? 's' : ''}
        </div>
      )}
    </div>
  )
}
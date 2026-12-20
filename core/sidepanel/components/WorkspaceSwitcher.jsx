import React, { useRef, useEffect, useState } from "react"
import { extractDroppedItems, extractDroppedEntries, readAllDroppedEntries, extractFilesFromDataTransfer, isFileUrl, isWebUrl, resolveDroppedTabs } from "../lib/utils"

export default function WorkspaceSwitcher({
  workspaces,
  activeWorkspaceId,
  onSelect,
  onContextMenu,
  onDropFiles,
  onDropFoldersAndFiles,
  onMoveItems,
  onDropLink,
  onDropTabs
}) {
  const rowRef = useRef(null)
  const [dragOverWsId, setDragOverWsId] = useState(null)

  useEffect(() => {
    const el = rowRef.current
    if (!el) return

    const handleWheel = (e) => {
      // If there's a vertical scroll (deltaY), translate it to horizontal
      if (e.deltaY !== 0) {
        e.preventDefault()
        el.scrollLeft += e.deltaY
      }
    }

    el.addEventListener("wheel", handleWheel, { passive: false })
    return () => el.removeEventListener("wheel", handleWheel)
  }, [])

  return (
    <>
      <div className="section-label">Workspaces</div>
      <div className="ws-row" ref={rowRef}>
        {workspaces.map((w) => (
          <button
            key={w.id}
            className={`ws-pill${w.id === activeWorkspaceId ? " ws-pill-active" : ""}${dragOverWsId === w.id ? " ws-pill-drop-target" : ""}`}
            data-dropkey={`workspace:${w.id}`}
            data-droptarget={`__workspace__${w.id}`}
            onClick={() => onSelect(w.id)}
            onContextMenu={(e) => onContextMenu(e, { type: "workspace", id: w.id })}
            onDragOver={(e) => {
              e.preventDefault()
              e.stopPropagation()
              e.dataTransfer.dropEffect = "copy"
              setDragOverWsId(w.id)
            }}
            onDragLeave={(e) => {
              e.stopPropagation()
              setDragOverWsId((prev) => (prev === w.id ? null : prev))
            }}
            onDrop={async (e) => {
              e.preventDefault()
              e.stopPropagation()
              setDragOverWsId(null)
              try {
                chrome.storage.local.remove("__tabExplorerActiveDrag")
              } catch {}

              // Synchronously capture dropped directory entries before any async operations
              const droppedEntries = extractDroppedEntries(e.dataTransfer)

              const tabExpData = e.dataTransfer.getData("application/x-tabexplorer-items")
              if (tabExpData) {
                try {
                  const items = JSON.parse(tabExpData)
                  if (Array.isArray(items) && items.length && items[0].id && items[0].type) {
                    onMoveItems?.(items, null, w.id)
                    return
                  }
                } catch {}
              }

              const raw = e.dataTransfer.getData("text/plain")
              if (raw) {
                try {
                  const items = JSON.parse(raw)
                  if (Array.isArray(items) && items.length && items[0].id && items[0].type) {
                    onMoveItems?.(items, null, w.id)
                    return
                  }
                } catch {}
              }

              // 2. Custom browser tabs from BrowserTabsTray
              const browserTabsData = e.dataTransfer.getData("application/x-tabexplorer-browser-tabs")
              if (browserTabsData) {
                try {
                  const tabs = JSON.parse(browserTabsData)
                  if (Array.isArray(tabs) && tabs.length > 0) {
                    onDropTabs?.(tabs, null, w.id)
                    return
                  }
                } catch {}
              }

              // 3. Dropped folders/directories from OS
              if (droppedEntries.some((en) => en && en.isDirectory)) {
                if (onDropFoldersAndFiles) {
                  const trees = await readAllDroppedEntries(droppedEntries)
                  if (trees && trees.length > 0) {
                    await onDropFoldersAndFiles(trees, null, w.id)
                    return
                  }
                }
              }

              // 4. SYNCHRONOUSLY extract OS files before any await!
              const dropped = extractDroppedItems(e.dataTransfer)
              if (dropped.files && dropped.files.length > 0) {
                onDropFiles?.(dropped.files, null, w.id)
                return
              }

              // 5. Web links / browser address bar drops
              if (dropped.links && dropped.links.length > 0) {
                try {
                  const browserTabs = await resolveDroppedTabs(dropped.links)
                  if (browserTabs && browserTabs.length > 0) {
                    onDropTabs?.(browserTabs, null, w.id)
                    return
                  }
                } catch (err) {
                  console.warn("[WorkspaceSwitcher] resolveDroppedTabs error:", err)
                }
                dropped.links.forEach((l) => onDropLink?.(l.title, l.url, null, w.id))
                return
              }

              const trimmed = (raw || "").trim().replace(/^["']|["']$/g, "")
              if (trimmed && (isFileUrl(trimmed) || isWebUrl(trimmed))) {
                onDropLink?.("", trimmed, null, w.id)
              }
            }}
          >
            <span className="ws-dot" style={{ background: w.color || "#2f6690" }} />
            {w.name}
          </button>
        ))}
      </div>
    </>
  )
}

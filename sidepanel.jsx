import React, { useRef, useState, useEffect } from "react"
import { Maximize2, FolderPlus, Link2, ChevronRight, AlertTriangle, RotateCcw, HardDrive } from "lucide-react"

import logo from "./assets/logo.png"
import "./core/sidepanel/sidepanel.css"

import { useTabExplorer } from "./core/sidepanel/hooks/useTabExplorer"
import Toolbar from "./core/sidepanel/components/Toolbar"
import WorkspaceSwitcher from "./core/sidepanel/components/WorkspaceSwitcher"
import SearchBar from "./core/sidepanel/components/SearchBar"
import Tree from "./core/sidepanel/components/Tree"
import ContextMenu from "./core/sidepanel/components/ContextMenu"
import Modal from "./core/sidepanel/components/Modal"
import BrowserTabsTray from "./core/sidepanel/components/BrowserTabsTray"
import { extractDroppedItems, extractDroppedEntries, readAllDroppedEntries, extractFilesFromDataTransfer, isFileUrl, formatBytes, resolveDroppedTabs } from "./core/sidepanel/lib/utils"
import { getTotalStoredFilesSize } from "./core/sidepanel/lib/fileStorage"

// =====================================================================================
// TabExplorer â€” Side Panel (Surface A)
// Tier-1 / v1 MVP base operations only (see Cahier des Charges Â§5.2, Â§7.1).
// All state is centralized in useTabExplorer() and persisted to chrome.storage.local,
// so everything saved here is still there next time the panel (or the browser) opens.
// =====================================================================================

export default function SidePanel() {
  const engine = useTabExplorer()
  const { loaded } = engine   // pulled out early so hooks below can reference it
  const importInputRef = useRef(null)
  const [wsHeaderDragOver, setWsHeaderDragOver] = useState(false)
  
  const [restorableTabs, setRestorableTabs] = useState(null)
  const startupCheck = useRef(null)

  useEffect(() => {
    if (!loaded || !globalThis.chrome?.runtime?.sendMessage) return
    let mounted = true
    startupCheck.current ??= chrome.runtime.sendMessage({ type: "checkStartupRestore" })
    startupCheck.current.then(tabs => {
      if (mounted && tabs?.length) setRestorableTabs(tabs)
    }).catch(error => console.warn("[TabExplorer] Startup restore check failed", error))
    return () => { mounted = false }
  }, [loaded])

  function handleRestoreSession() {
    chrome.runtime.sendMessage({ type: "restoreMissingTabs", tabs: restorableTabs }).catch(console.error)
    setRestorableTabs(null)
  }

  function handleDismissSession() {
    setRestorableTabs(null)
  }

  const {
    workspaces, activeWorkspace, activeWorkspaceId,
    selection, selectedFolderId,
    clickSelect, isSelected, clearSelection,
    search, setSearch,
    contextMenu, openContextMenu, setContextMenu,
    modal, setModal,
    toast,
    clipboard, copySelection, pasteInto,
    createWorkspace, createFolder, createLink, createFiles, deleteItems, deleteWorkspace,
    setActiveWorkspaceId,
    saveTabs, openSaveTabs, requestOpen, requestOpenMultiple, collectLinksForOpen, openTabsBatched,
    openUrl,
    undo, historyCount,
    folders, links, startRename,
    collapsedWorkspaces, toggleWorkspaceCollapsed
  } = engine

  const [totalStorage, setTotalStorage] = useState({ totalBytes: 0, fileBytes: 0, fileCount: 0 })

  useEffect(() => {
    let isMounted = true
    if (!loaded) return
    getTotalStoredFilesSize().then(({ totalBytes: fileBytes, count: fileCount }) => {
      if (!isMounted) return
      let metaBytes = 0
      try {
        metaBytes =
          new TextEncoder().encode(JSON.stringify(workspaces)).length +
          new TextEncoder().encode(JSON.stringify(folders)).length +
          new TextEncoder().encode(JSON.stringify(links)).length
      } catch {}
      setTotalStorage({
        totalBytes: fileBytes + metaBytes,
        fileBytes,
        fileCount
      })
    }).catch(() => {})
    return () => { isMounted = false }
  }, [loaded, workspaces, folders, links])

  const [browserTabsState, setBrowserTabsState] = useState({ all: [], highlighted: [] })

  useEffect(() => {
    let mounted = true
    function updateTabs() {
      if (typeof chrome === "undefined" || !chrome.tabs || !chrome.tabs.query) return
      const process = (list) => {
        if (!mounted) return
        const valid = (list || []).filter(
          (t) => t && t.url && !t.url.startsWith("chrome-extension://")
        )
        const highlighted = valid.filter((t) => t.highlighted)
        setBrowserTabsState({ all: valid, highlighted })
      }
      chrome.tabs.query({ currentWindow: true }, (tabs1) => {
        if (!mounted) return
        if (tabs1 && tabs1.length > 0) {
          process(tabs1)
          return
        }
        chrome.tabs.query({ lastFocusedWindow: true }, (tabs2) => {
          if (!mounted) return
          if (tabs2 && tabs2.length > 0) {
            process(tabs2)
            return
          }
          chrome.tabs.query({}, (tabs3) => {
            if (mounted && tabs3) process(tabs3)
          })
        })
      })
    }
    updateTabs()
    if (typeof chrome !== "undefined" && chrome.tabs) {
      chrome.tabs.onCreated?.addListener(updateTabs)
      chrome.tabs.onRemoved?.addListener(updateTabs)
      chrome.tabs.onUpdated?.addListener(updateTabs)
      chrome.tabs.onActivated?.addListener(updateTabs)
      chrome.tabs.onHighlighted?.addListener(updateTabs)
    }
    return () => {
      mounted = false
      if (typeof chrome !== "undefined" && chrome.tabs) {
        chrome.tabs.onCreated?.removeListener(updateTabs)
        chrome.tabs.onRemoved?.removeListener(updateTabs)
        chrome.tabs.onUpdated?.removeListener(updateTabs)
        chrome.tabs.onActivated?.removeListener(updateTabs)
        chrome.tabs.onHighlighted?.removeListener(updateTabs)
      }
    }
  }, [])

  useEffect(() => {
    if (!loaded || !globalThis.chrome?.storage?.session) return
    let mounted = true
    let key
    let handled
    function receive(request) {
      if (!mounted || !request || request.id === handled) return
      handled = request.id
      setModal({ type: "saveTabs", targetId: selectedFolderId, ...request })
      chrome.storage.session.remove(key).catch(console.error)
    }
    function onChange(changes, area) {
      if (area === "session" && key && changes[key]) receive(changes[key].newValue)
    }
    chrome.storage.onChanged.addListener(onChange)
    chrome.windows.getCurrent().then(async win => {
      key = `saveTabsRequest:${win.id}`
      receive((await chrome.storage.session.get(key))[key])
    }).catch(console.error)
    return () => {
      mounted = false
      chrome.storage.onChanged.removeListener(onChange)
    }
  }, [loaded, selectedFolderId, setModal])

  if (!loaded) {
    if (engine.loadError) return (
      <div className="panel-root loading">
        <p role="alert">Your workspace could not be loaded. Retry to open your saved work.</p>
        <button type="button" className="btn-primary" onClick={engine.retryLoad}>Retry</button>
      </div>
    )
    return <div className="panel-root loading">Loading TabExplorer…</div>
  }

  function onOpenTabsClick() {
    // Multi-select: open exactly what's selected, never the whole workspace.
    if (selection.length > 1) {
      requestOpenMultiple(selection)
      return
    }
    if (selection.length === 1) {
      requestOpen(selection[0])
      return
    }
    if (activeWorkspaceId) requestOpen({ type: "workspace", id: activeWorkspaceId })
  }

  function openFullPage() {
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.runtime) {
      chrome.tabs.create({ url: chrome.runtime.getURL("tabs/fullpage.html") })
    }
  }

  function onImportFile(e) {
    const file = e.target.files && e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => engine.importData(String(reader.result || ""))
    reader.readAsText(file)
    e.target.value = ""
  }

  function onResetClick() {
    if (window.confirm("Reset all TabExplorer workspaces, folders, and links? You can undo this from the saved undo history.")) {
      engine.resetData()
    }
  }

  const isWorkspaceCollapsed = activeWorkspace ? !!collapsedWorkspaces[activeWorkspace.id] : false
  const isWorkspaceRowSelected = activeWorkspace ? isSelected("workspace", activeWorkspace.id) : false

  function onPanelClick(e) {
    if (e.target.closest('button, input')) return
    clearSelection()
  }

  return (
    // Clicking anywhere that isn't a selectable row (folder/link/workspace) clears selection.
    // Rows themselves stopPropagation() so this only fires on genuine "empty space" clicks.
    <div
      className="panel-root"
      onClick={onPanelClick}
      onDragOver={(e) => {
        if (e.dataTransfer && e.dataTransfer.types && (e.dataTransfer.types.includes("Files") || e.dataTransfer.types.includes("text/plain") || e.dataTransfer.types.includes("text/uri-list"))) {
          e.preventDefault()
        }
      }}
      onDrop={async (e) => {
        if (e.target === e.currentTarget && activeWorkspace) {
          e.preventDefault()
          const droppedEntries = extractDroppedEntries(e.dataTransfer)
          const customBrowserTabs = e.dataTransfer.getData("application/x-tabexplorer-browser-tabs")
          if (customBrowserTabs) {
            try {
              const tabs = JSON.parse(customBrowserTabs)
              if (Array.isArray(tabs) && tabs.length > 0) {
                engine.createLinksFromTabs(tabs, null, activeWorkspace.id)
                return
              }
            } catch {}
          }
          if (droppedEntries.some((en) => en && en.isDirectory)) {
            if (engine.createDroppedFoldersAndFiles) {
              const trees = await readAllDroppedEntries(droppedEntries)
              if (trees && trees.length > 0) {
                await engine.createDroppedFoldersAndFiles(trees, null, activeWorkspace.id)
                return
              }
            }
          }
          const dropped = extractDroppedItems(e.dataTransfer)
          if (dropped.files && dropped.files.length > 0 && engine.createFiles) {
            engine.createFiles(dropped.files, null, activeWorkspace.id)
          } else if (dropped.links && dropped.links.length > 0 && engine.createLink) {
            dropped.links.forEach((l) => engine.createLink(l.title, l.url, null, activeWorkspace.id))
          }
        }
      }}
    >
      <header className="header">
        <div className="brand">
          <img src={logo} alt="" className="brand-logo" />
          <span className="brand-title">TAB <b>Explorer</b></span>
        </div>
      </header>

      {restorableTabs && (
        <div className="modal-overlay" style={{ zIndex: 2000 }}>
          <div className="modal-box" style={{ textAlign: 'center' }}>
            <div className="modal-title" style={{ fontSize: '15px', marginBottom: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <RotateCcw size={16} color="#2f6690" />
              <span>Restore Previous Session?</span>
            </div>
            <p className="modal-text" style={{ marginBottom: '16px' }}>
              Reopen <strong>{restorableTabs.length} missing tab{restorableTabs.length !== 1 ? "s" : ""}</strong> from your previous session?
            </p>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={handleDismissSession}>Dismiss</button>
              <button type="button" className="btn-primary" onClick={handleRestoreSession}>Restore</button>
            </div>
          </div>
        </div>
      )}

      <Toolbar
        onSaveTabs={openSaveTabs}
        onOpenTabs={onOpenTabsClick}
        onNewWorkspace={() => setModal({ type: "newWorkspace" })}
        onUndo={undo}
        canUndo={historyCount > 0}
      />

      <SearchBar value={search} onChange={setSearch} />

      <BrowserTabsTray
        engine={engine}
        onSaveTabsToFolder={(tabsToSave, folderId) => {
          engine.createLinksFromTabs(tabsToSave, folderId, activeWorkspaceId)
        }}
      />

      {/* Reserved purely for choosing the active workspace â€” no selection/collapse logic here. */}
      <WorkspaceSwitcher
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onSelect={(id) => {
          setActiveWorkspaceId(id)
          clearSelection()
        }}
        onContextMenu={openContextMenu}
        onDropFiles={(files, targetFolderId, targetWorkspaceId) => engine.createFiles(files, targetFolderId, targetWorkspaceId)}
        onDropFoldersAndFiles={(trees, targetFolderId, targetWorkspaceId) => engine.createDroppedFoldersAndFiles?.(trees, targetFolderId, targetWorkspaceId)}
        onMoveItems={engine.moveItems}
        onDropLink={(title, url, targetFolderId, targetWorkspaceId) => engine.createLink(title, url, targetFolderId, targetWorkspaceId)}
        onDropTabs={(tabs, targetFolderId, targetWorkspaceId) => engine.createLinksFromTabs(tabs, targetFolderId, targetWorkspaceId)}
      />

      {activeWorkspace ? (
        <>
          <div
            className={`ws-header${isWorkspaceRowSelected ? " ws-header-selected" : ""}${wsHeaderDragOver ? " ws-header-drop-target" : ""}`}
            data-dropkey={`workspace:${activeWorkspace.id}`}
            data-droptarget="__root__"
            onClick={(e) => {
              e.stopPropagation()
              clickSelect("workspace", activeWorkspace.id, e)
            }}
            onContextMenu={(e) => openContextMenu(e, { type: "workspace", id: activeWorkspace.id })}
            onDragOver={(e) => {
              e.preventDefault()
              e.stopPropagation()
              e.dataTransfer.dropEffect = "copy"
              setWsHeaderDragOver(true)
            }}
            onDragLeave={(e) => {
              e.stopPropagation()
              setWsHeaderDragOver(false)
            }}
            onDrop={async (e) => {
              e.preventDefault()
              e.stopPropagation()
              setWsHeaderDragOver(false)

              // SYNCHRONOUSLY capture dropped directory entries before any async operations
              const droppedEntries = extractDroppedEntries(e.dataTransfer)

              // 1. Internal move payload
              const tabExplorerData = e.dataTransfer.getData("application/x-tabexplorer-items")
              if (tabExplorerData) {
                try {
                  const items = JSON.parse(tabExplorerData)
                  if (Array.isArray(items) && items.length && items[0].id && items[0].type) {
                    engine.moveItems(items, null)
                    return
                  }
                } catch {}
              }

              const raw = e.dataTransfer.getData("text/plain")
              if (raw) {
                try {
                  const items = JSON.parse(raw)
                  if (Array.isArray(items) && items.length && items[0].id && items[0].type) {
                    engine.moveItems(items, null)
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
                    engine.createLinksFromTabs(tabs, null, activeWorkspace.id)
                    return
                  }
                } catch {}
              }

              // 3. Check for dropped folders/directories from OS
              if (droppedEntries.some((en) => en && en.isDirectory)) {
                if (engine.createDroppedFoldersAndFiles) {
                  const trees = await readAllDroppedEntries(droppedEntries)
                  if (trees && trees.length > 0) {
                    await engine.createDroppedFoldersAndFiles(trees, null, activeWorkspace.id)
                    return
                  }
                }
              }

              // 4. SYNCHRONOUSLY extract OS files before any await!
              const files = extractFilesFromDataTransfer(e.dataTransfer)
              if (files && files.length > 0) {
                engine.createFiles(files, null, activeWorkspace.id)
                return
              }

              // 5. Web links / browser address bar drops
              const dropped = extractDroppedItems(e.dataTransfer)
              if (dropped.links && dropped.links.length > 0) {
                try {
                  const browserTabs = await resolveDroppedTabs(dropped.links)
                  if (browserTabs && browserTabs.length > 0) {
                    engine.createLinksFromTabs(browserTabs, null, activeWorkspace.id)
                    return
                  }
                } catch (err) {
                  console.warn("[sidepanel] resolveDroppedTabs error:", err)
                }
                dropped.links.forEach((l) => engine.createLink(l.title, l.url, null))
                return
              }

              const trimmed = (raw || "").trim().replace(/^["']|["']$/g, "")
              if (trimmed && (isFileUrl(trimmed) || /^(https?|file):\/\//i.test(trimmed))) {
                if (engine.createLink) engine.createLink("", trimmed, null)
              }
            }}
          >
            <div className="ws-header-title">
              <button
                className="chevron-btn"
                title={isWorkspaceCollapsed ? "Expand" : "Collapse"}
                onClick={(e) => {
                  e.stopPropagation()
                  toggleWorkspaceCollapsed(activeWorkspace.id)
                }}
              >
                <ChevronRight
                  size={13}
                  style={{ transform: isWorkspaceCollapsed ? "rotate(0deg)" : "rotate(90deg)", transition: "transform .12s ease" }}
                />
              </button>
              <span>{activeWorkspace.name} Workspace</span>
            </div>
            <div className="ws-header-actions">
              <button
                title="New link"
                onClick={(e) => {
                  e.stopPropagation()
                  setModal({ type: "newLink", parentId: selectedFolderId })
                }}
              >
                <Link2 size={15} />
              </button>
              <button
                title="New folder"
                onClick={(e) => {
                  e.stopPropagation()
                  setModal({ type: "newFolder", parentId: selectedFolderId })
                }}
              >
                <FolderPlus size={15} />
              </button>
            </div>
          </div>

          {!isWorkspaceCollapsed && <Tree engine={engine} />}
        </>
      ) : (
        <div className="empty-state">Create a workspace to get started.</div>
      )}

      <footer className="status-bar">
        <div className="status-left">
          <span>{workspaces.length} Workspace{workspaces.length !== 1 ? 's' : ''}</span>
          <span className="status-separator">Â·</span>
          <span
            className="status-storage-pill"
            title={`Extension storage: ${totalStorage.fileCount} stored files (${formatBytes(totalStorage.fileBytes)}) + metadata (${formatBytes(totalStorage.totalBytes - totalStorage.fileBytes)})`}
          >
            <HardDrive size={11} className="storage-icon-inline" />
            {formatBytes(totalStorage.totalBytes)}
          </span>
        </div>
        <span className="backup-actions">
          <button onClick={engine.exportData} title="Export backup JSON">Export</button>
          <button onClick={() => importInputRef.current && importInputRef.current.click()} title="Import backup JSON">Import</button>
          <button onClick={onResetClick} title="Reset all data">Reset</button>
        </span>
        <input ref={importInputRef} className="file-input-hidden" type="file" accept="application/json,.json" onChange={onImportFile} />
      </footer>

      {toast && <div className="toast">{toast}</div>}

      {contextMenu && (
        <ContextMenu
          menu={contextMenu}
          onClose={() => setContextMenu(null)}
          selection={selection}
          clipboard={clipboard}
          onOpen={(target) => {
            if (selection.length > 1) requestOpenMultiple(selection)
            else requestOpen(target)
          }}
          onRename={(target) => {
            const item =
              target.type === "folder" ? folders.find((f) => f.id === target.id) :
              target.type === "link" ? links.find((l) => l.id === target.id) :
              workspaces.find((w) => w.id === target.id)
            if (item) startRename(target.type, target.id, target.type === "link" ? item.title : item.name)
          }}
          onDelete={(target) => {
            if (target.type === "workspace") deleteWorkspace(target.id)
            else deleteItems(selection.length ? selection : [target])
          }}
          onExportSelection={(items) => engine.exportSelection(items)}
          onCut={() => copySelection("cut")}
          onCopy={() => copySelection("copy")}
          onPaste={(folderId) => pasteInto(folderId)}
          browserTabsCount={browserTabsState.highlighted.length || (browserTabsState.all.length > 0 ? 1 : 0)}
          onSaveBrowserTabs={(folderId, wsId) => {
            const tabsToSave =
              browserTabsState.highlighted.length > 0
                ? browserTabsState.highlighted
                : browserTabsState.all.filter((t) => t.active)
            if (tabsToSave.length > 0 && engine.createLinksFromTabs) {
              engine.createLinksFromTabs(tabsToSave, folderId, wsId || activeWorkspaceId)
            }
          }}
          onNewFolder={(parentId) => setModal({ type: "newFolder", parentId })}
          onNewLink={(parentId) => setModal({ type: "newLink", parentId })}
          onEdit={(target) => setModal({ type: "edit", target })}
        />
      )}

      {modal && (
        <Modal
          key={modal.id || modal.type}
          modal={modal}
          workspaces={workspaces}
          folders={engine.wsFolders}
          allFolders={folders}
          links={links}
          activeWorkspaceId={activeWorkspaceId}
          onClose={() => setModal(null)}
          onCreateWorkspace={(name) => { createWorkspace(name); setModal(null) }}
          onCreateFolder={(name, parentId) => { createFolder(name, parentId); setModal(null) }}
          onCreateLink={(title, url, parentId, targetWorkspaceId, fileObj) => { createLink(title, url, parentId, targetWorkspaceId, fileObj); setModal(null) }}
          onUpdateWorkspace={(id, name) => { engine.updateWorkspaceName(id, name); setModal(null) }}
          onUpdateFolderColor={(id, color) => { engine.updateFolderColor(id, color); setModal(null) }}
          onUpdateFolder={(id, name, color, starred) => { engine.updateFolderDetails(id, name, color, starred); setModal(null) }}
          onUpdateLink={(id, title, url, icon) => { engine.updateLinkDetails(id, title, url, icon); setModal(null) }}
          onSaveTabs={saveTabs}
          onApplyImport={engine.applyImport}
          onConfirmBatch={(target) => {
            const targetLinks = collectLinksForOpen(target)
            openTabsBatched(targetLinks)
            setModal(null)
          }}
        />
      )}
    </div>
  )
}

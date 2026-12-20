import React, { useMemo, useState, useRef, useEffect } from "react"
import { FolderOpen, FileText, X, AlertTriangle, FolderPlus, HardDrive } from "lucide-react"
import {
  BATCH_SIZE,
  FOLDER_PALETTE,
  LINK_ICON_OPTIONS,
  inferLinkIcon,
  isFileUrl,
  formatBytes,
  calculateFolderStorage,
  resolveIconUrl,
  getDomainFromUrl,
  faviconUrl,
  getRootBrand,
  getIconTargetDomain,
  isIconMismatched
} from "../lib/utils"
import { getFileRecord, getFilesSizeMap } from "../lib/fileStorage"

export default function Modal({
  modal, workspaces, folders, allFolders, links, activeWorkspaceId, onClose,
  onCreateWorkspace, onCreateFolder, onCreateLink,
  onUpdateWorkspace, onUpdateFolderColor, onUpdateFolder, onUpdateLink,
  onSaveTabs, onConfirmBatch,
  onApplyImport
}) {
  const target = modal.target
  const editItem = useMemo(() => {
    if (!target) return null
    if (target.type === "folder") return (allFolders || folders || []).find((f) => f.id === target.id)
    if (target.type === "link") return (links || []).find((l) => l.id === target.id)
    return (workspaces || []).find((w) => w.id === target.id)
  }, [target, folders, allFolders, links, workspaces])

  const [text, setText] = useState(editItem ? (target.type === "link" ? editItem.title : editItem.name) : "")
  const [url, setUrl] = useState(editItem && target.type === "link" ? editItem.url : "")
  const [selectedFileObj, setSelectedFileObj] = useState(null)
  const fileInputRef = useRef(null)
  const [folderColor, setFolderColor] = useState(editItem && target.type === "folder" ? (editItem.color || FOLDER_PALETTE[0]) : FOLDER_PALETTE[0])
  const [folderStarred, setFolderStarred] = useState(editItem && target.type === "folder" ? !!editItem.starred : false)
  const isAutoLinkIcon = useMemo(() => {
    if (!editItem || target.type !== "link") return true
    const raw = (editItem.icon || "").trim()
    if (!raw) return true
    if (raw.includes("/_favicon/")) return true
    if (isIconMismatched(raw, editItem.url || "")) return true
    const itemDomain = getDomainFromUrl(editItem.url || "")
    if (itemDomain && raw.includes(itemDomain)) return true
    const itemBrand = getRootBrand(itemDomain)
    const iconBrand = getRootBrand(getIconTargetDomain(raw))
    if (itemBrand && iconBrand && itemBrand === iconBrand) return true
    return false
  }, [editItem, target])

  const initialLinkIcon = useMemo(() => {
    if (isAutoLinkIcon) return ""
    const raw = editItem ? (editItem.icon || "").trim() : ""
    const match = LINK_ICON_OPTIONS.find((opt) => opt.value && opt.value === raw)
    return match ? match.value : ""
  }, [isAutoLinkIcon, editItem])

  const [linkIcon, setLinkIcon] = useState(initialLinkIcon)
  const [userSelectedIcon, setUserSelectedIcon] = useState(false)
  const [customIcon, setCustomIcon] = useState(
    editItem && target.type === "link" && editItem.icon && !isAutoLinkIcon && !LINK_ICON_OPTIONS.some((o) => o.value === editItem.icon)
      ? editItem.icon
      : ""
  )
  const [saveTargetId, setSaveTargetId] = useState(modal.targetId || null)
  const [currentOnly, setCurrentOnly] = useState(false)
  const saveBatch = currentOnly ? modal.tabs?.filter(tab => tab.active) : modal.tabs
  const [saveMode, setSaveMode] = useState("append")
  const [newSaveFolderName, setNewSaveFolderName] = useState("")

  const [fileRecord, setFileRecord] = useState(null)
  const [filesSizeMap, setFilesSizeMap] = useState(new Map())

  useEffect(() => {
    let isMounted = true
    if (modal.type === "edit") {
      getFilesSizeMap().then((map) => {
        if (isMounted) setFilesSizeMap(map)
      }).catch(() => {})

      if (target?.type === "link" && editItem) {
        const fileIdToQuery = editItem.fileId || editItem.backupFileId
        if (fileIdToQuery) {
          getFileRecord(fileIdToQuery).then((rec) => {
            if (isMounted) setFileRecord(rec)
          }).catch(() => {})
        } else {
          setFileRecord(null)
        }
      }
    }
    return () => { isMounted = false }
  }, [modal, target, editItem])

  const folderStats = useMemo(() => {
    if (!target || target.type !== "folder") return null
    return calculateFolderStorage(target.id, allFolders || folders, links, filesSizeMap)
  }, [target, allFolders, folders, links, filesSizeMap])

  const wsStats = useMemo(() => {
    if (!target || target.type !== "workspace") return null
    const wsFolders = (allFolders || folders || []).filter((f) => f.workspaceId === target.id)
    const wsLinks = (links || []).filter((l) => l.workspaceId === target.id)
    let fileBytes = 0
    let metaBytes = 0
    let filesCount = 0
    let linksCount = 0
    wsLinks.forEach((l) => {
      const isF = isFileUrl(l.url) || !!l.fileId || !!l.backupFileId || !!l.isStoredFile
      if (isF) {
        filesCount++
        fileBytes +=
          (l.fileId && filesSizeMap.get(l.fileId)) ||
          (l.backupFileId && filesSizeMap.get(l.backupFileId)) ||
          l.fileSize ||
          0
      } else {
        linksCount++
      }
      try {
        metaBytes += new TextEncoder().encode(JSON.stringify(l)).length
      } catch {}
    })
    wsFolders.forEach((f) => {
      try {
        metaBytes += new TextEncoder().encode(JSON.stringify(f)).length
      } catch {}
    })
    return {
      wsFoldersCount: wsFolders.length,
      filesCount,
      linksCount,
      totalBytes: fileBytes + metaBytes
    }
  }, [target, allFolders, folders, links, filesSizeMap])

  // For importDialog
  const payload = modal.payload || {}
  const rawWorkspaces = Array.isArray(payload.rawWorkspaces) ? payload.rawWorkspaces : []
  const rawFolders = Array.isArray(payload.rawFolders) ? payload.rawFolders : []
  const rawLinks = Array.isArray(payload.rawLinks) ? payload.rawLinks : []
  const rawFiles = Array.isArray(payload.rawFiles) ? payload.rawFiles : []

  const [importMode, setImportMode] = useState("append")
  const [importTargetWsId, setImportTargetWsId] = useState(
    activeWorkspaceId || (workspaces[0] ? workspaces[0].id : "")
  )
  const [importTargetFolderId, setImportTargetFolderId] = useState(null)
  const [newImportFolderName, setNewImportFolderName] = useState("")
  const [importDestMode, setImportDestMode] = useState("append")

  const hasWorkspaces = rawWorkspaces.length > 0
  const hasUnassignedItems = rawWorkspaces.length === 0 ||
    rawFolders.some((f) => !f.workspaceId || !rawWorkspaces.some((w) => w.id === f.workspaceId)) ||
    rawLinks.some((l) => !l.workspaceId || !rawWorkspaces.some((w) => w.id === l.workspaceId))

  const targetWsFolders = useMemo(() => {
    const list = allFolders || folders || []
    return list.filter((f) => f.workspaceId === importTargetWsId)
  }, [allFolders, folders, importTargetWsId])

  function closeFromOverlay(e) {
    e.stopPropagation()
    onClose()
  }

  function formatDate(value) {
    return value ? new Date(value).toLocaleString() : "Unknown"
  }

  function submit(e) {
    e.preventDefault()
    if (modal.type === "newWorkspace") onCreateWorkspace(text)
    else if (modal.type === "newFolder") onCreateFolder(text, modal.parentId)
    else if (modal.type === "newLink") onCreateLink(text, url, modal.parentId, null, selectedFileObj)
    else if (modal.type === "saveTabs") {
      if (disabled) return
      const newFolder = saveTargetId === "__new__"
      onSaveTabs(newFolder ? null : saveTargetId, newFolder ? "append" : saveMode, saveBatch, newFolder ? newSaveFolderName.trim() : null)
    }
    else if (modal.type === "importDialog") {
      if (onApplyImport) {
        onApplyImport({
          mode: importMode,
          targetWsId: importTargetWsId,
          targetFolderId: importTargetFolderId,
          newFolderName: newImportFolderName,
          destMode: importDestMode,
          payload: modal.payload
        })
      }
    }
    else if (modal.type === "batchWarning") onConfirmBatch(modal.target)
    else if (modal.type === "edit" && editItem) {
      if (target.type === "workspace") onUpdateWorkspace(target.id, text)
      else if (target.type === "folder") onUpdateFolder(target.id, text, folderColor, folderStarred)
      else if (target.type === "link") {
        const savedIcon = customIcon.trim() || (userSelectedIcon && linkIcon ? linkIcon : inferLinkIcon(url, text))
        onUpdateLink(target.id, text, url, savedIcon)
      }
    }
  }

  let title = ""
  let body = null
  let primary = "Save"
  let disabled = false

  if (modal.type === "newWorkspace") {
    title = "New Workspace"
    primary = "Create"
    disabled = !text.trim()
    body = (
      <div className="modal-field">
        <div className="modal-label">Workspace Name</div>
        <input autoFocus className="modal-input" placeholder="e.g. Work, Research" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
    )
  } else if (modal.type === "newFolder") {
    title = "New Folder"
    primary = "Create"
    disabled = !text.trim()
    body = (
      <div className="modal-field">
        <div className="modal-label">Folder Name</div>
        <input autoFocus className="modal-input" placeholder="e.g. Docs, Projects" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
    )
  } else if (modal.type === "newLink") {
    title = "New Link or Local File"
    primary = "Create"
    disabled = !url.trim() && !selectedFileObj
    body = (
      <>
        <div className="modal-field">
          <div className="modal-label">Name (optional for files)</div>
          <input
            autoFocus
            className="modal-input"
            placeholder="e.g. My Document"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>

        <div className="modal-field">
          <div className="modal-label">URL or Local Path</div>
          <div className="modal-input-row">
            <input
              className="modal-input"
              placeholder="https://... or C:\path\to\file"
              value={url}
              onChange={(e) => {
                const clean = e.target.value.replace(/^["']|["']$/g, "")
                setUrl(clean)
                if (selectedFileObj && clean !== selectedFileObj.name) {
                  setSelectedFileObj(null)
                }
              }}
            />
            <button
              type="button"
              className="modal-browse-btn"
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
              title="Browse local file from computer"
            >
              <FolderOpen size={13} />
              <span>Browse</span>
            </button>
          </div>
          {selectedFileObj && (
            <div className="modal-file-badge">
              <FileText size={12} color="#2f6690" />
              <span className="modal-file-name" title={selectedFileObj.name}>{selectedFileObj.name}</span>
              <span className="modal-file-size">({formatBytes(selectedFileObj.size)})</span>
              <button
                type="button"
                className="modal-file-clear"
                title="Remove file"
                onClick={() => {
                  setSelectedFileObj(null)
                  setUrl("")
                }}
              >
                <X size={11} />
              </button>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files && e.target.files[0]
            if (file) {
              setSelectedFileObj(file)
              if (!text.trim()) setText(file.name)
              setUrl(file.name)
            }
          }}
        />
      </>
    )
  } else if (modal.type === "saveTabs") {
    title = "Save tabs"
    const count = saveBatch.length
    const noun = count === 1 ? "tab" : "tabs"
    primary = currentOnly ? "Save current tab" : modal.selected ? `Save ${count} selected ${noun}` : `Save all ${count} ${noun}`
    disabled = !count || (saveTargetId === "__new__" && !newSaveFolderName.trim())
    body = (
      <>
        {!modal.selected && modal.tabs.length > 1 && modal.tabs.some(tab => tab.active) && (
          <label><input type="checkbox" checked={currentOnly} onChange={e => setCurrentOnly(e.target.checked)} /> Current tab only</label>
        )}
        {!count && <p>No web or local file tabs to save in this {modal.selected ? "selection" : "window"}.</p>}
        <div className="modal-label">Target folder</div>
        <select className="modal-input" value={saveTargetId || ""} onChange={(e) => setSaveTargetId(e.target.value || null)}>
          <option value="">Workspace root</option>
          <option value="__new__">Create new folder...</option>
          {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        {saveTargetId === "__new__" && (
          <input
            autoFocus
            className="modal-input"
            placeholder="New folder name"
            value={newSaveFolderName}
            onChange={(e) => setNewSaveFolderName(e.target.value)}
          />
        )}
        <div className="modal-label">Mode</div>
        <div className="segmented">
          <button type="button" className={saveMode === "append" ? "seg-active" : ""} onClick={() => setSaveMode("append")}>Append</button>
          <button type="button" className={saveMode === "replace" ? "seg-active" : ""} onClick={() => setSaveMode("replace")}>Replace</button>
        </div>
      </>
    )
  } else if (modal.type === "importDialog") {
    title = "Import Data"
    primary = importMode === "replace" ? "Replace All" : "Import"
    disabled =
      importMode === "append" &&
      hasUnassignedItems &&
      importTargetFolderId === "__new__" &&
      !newImportFolderName.trim()

    body = (
      <>
        <div className="import-summary-card">
          <div className="import-summary-title">Backup Contents</div>
          <div className="import-summary-stats">
            {rawWorkspaces.length > 0 && (
              <span><b>{rawWorkspaces.length}</b> workspace{rawWorkspaces.length !== 1 ? "s" : ""}</span>
            )}
            {rawFolders.length > 0 && (
              <span><b>{rawFolders.length}</b> folder{rawFolders.length !== 1 ? "s" : ""}</span>
            )}
            {rawLinks.length > 0 && (
              <span><b>{rawLinks.length}</b> link{rawLinks.length !== 1 ? "s" : ""}</span>
            )}
            {rawFiles.length > 0 && (
              <span><b>{rawFiles.length}</b> file{rawFiles.length !== 1 ? "s" : ""}</span>
            )}
          </div>
        </div>

        <div className="modal-label">Mode</div>
        <div className="segmented">
          <button
            type="button"
            className={importMode === "append" ? "seg-active" : ""}
            onClick={() => setImportMode("append")}
          >
            Append
          </button>
          <button
            type="button"
            className={importMode === "replace" ? "seg-active" : ""}
            onClick={() => setImportMode("replace")}
          >
            Replace All
          </button>
        </div>

        {importMode === "replace" ? (
          <div className="import-warning-box">
            <AlertTriangle size={15} color="#d97706" style={{ flexShrink: 0, marginTop: 1 }} />
            <span>This will replace all current workspaces, folders, and links with this backup.</span>
          </div>
        ) : (
          <>
            {hasWorkspaces && (
              <div className="import-info-note">
                <FolderPlus size={14} color="#2f6690" style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{rawWorkspaces.length} workspace{rawWorkspaces.length !== 1 ? "s" : ""} will be created. Naming conflicts will be auto-resolved with suffixes.</span>
              </div>
            )}

            {hasUnassignedItems && (
              <>
                <div className="modal-label">Place items into Workspace</div>
                <select
                  className="modal-input"
                  value={importTargetWsId}
                  onChange={(e) => {
                    setImportTargetWsId(e.target.value)
                    setImportTargetFolderId(null)
                  }}
                >
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>

                <div className="modal-label">Target Location</div>
                <select
                  className="modal-input"
                  value={importTargetFolderId || ""}
                  onChange={(e) => setImportTargetFolderId(e.target.value || null)}
                >
                  <option value="">Workspace root</option>
                  <option value="__new__">Create new folder...</option>
                  {targetWsFolders.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>

                {importTargetFolderId === "__new__" && (
                  <input
                    autoFocus
                    className="modal-input"
                    placeholder="New folder name"
                    value={newImportFolderName}
                    onChange={(e) => setNewImportFolderName(e.target.value)}
                  />
                )}

                {importTargetFolderId && importTargetFolderId !== "__new__" && (
                  <>
                    <div className="modal-label">Destination Folder Mode</div>
                    <div className="segmented">
                      <button
                        type="button"
                        className={importDestMode === "append" ? "seg-active" : ""}
                        onClick={() => setImportDestMode("append")}
                      >
                        Append
                      </button>
                      <button
                        type="button"
                        className={importDestMode === "replace" ? "seg-active" : ""}
                        onClick={() => setImportDestMode("replace")}
                      >
                        Replace Content
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}
      </>
    )
  } else if (modal.type === "batchWarning") {
    title = "Open Many Tabs?"
    primary = "Open Anyway"
    body = <p className="modal-text">This will open {modal.count} tabs in batches of {BATCH_SIZE} to avoid freezing Chrome.</p>
  } else if (modal.type === "edit") {
    title = target.type === "workspace" ? "Edit Workspace" : "Edit / Details"
    if (!editItem) {
      body = <p className="modal-text">This item no longer exists.</p>
      disabled = true
    } else if (target.type === "workspace") {
      body = (
        <>
          <div className="modal-label">Workspace Name</div>
          <input autoFocus className="modal-input" placeholder="Workspace name" value={text} onChange={(e) => setText(e.target.value)} />
          {wsStats && (
            <div className="property-list">
              <div><span>Type</span><b>Workspace</b></div>
              <div>
                <span>Contents</span>
                <b>
                  {wsStats.filesCount} file{wsStats.filesCount !== 1 ? "s" : ""}, {wsStats.linksCount} link{wsStats.linksCount !== 1 ? "s" : ""}, {wsStats.wsFoldersCount} folder{wsStats.wsFoldersCount !== 1 ? "s" : ""}
                </b>
              </div>
              <div>
                <span>Storage</span>
                <b className="prop-storage-value">
                  <HardDrive size={12} className="storage-icon-inline" />
                  {formatBytes(wsStats.totalBytes)}
                </b>
              </div>
            </div>
          )}
        </>
      )
      disabled = !text.trim()
    } else if (target.type === "folder") {
      disabled = !text.trim()
      body = (
        <>
          <div className="modal-label">Name</div>
          <input autoFocus className="modal-input" placeholder="Folder name" value={text} onChange={(e) => setText(e.target.value)} />
          <label className="modal-check">
            <input type="checkbox" checked={folderStarred} onChange={(e) => setFolderStarred(e.target.checked)} />
            Starred
          </label>
          <div className="modal-label">Color</div>
          <div className="color-grid">
            {FOLDER_PALETTE.map((color) => (
              <button
                type="button"
                key={color}
                className={`color-swatch${folderColor === color ? " color-swatch-active" : ""}`}
                style={{ background: color }}
                onClick={() => setFolderColor(color)}
                title={color}
              />
            ))}
          </div>
          <input className="modal-input" value={folderColor} onChange={(e) => setFolderColor(e.target.value)} />
          <div className="property-list">
            <div><span>Type</span><b>Folder</b></div>
            {folderStats && (
              <>
                <div>
                  <span>Contents</span>
                  <b>
                    {folderStats.totalItems === 0
                      ? "Empty folder"
                      : `${folderStats.filesCount} file${folderStats.filesCount !== 1 ? "s" : ""}, ${folderStats.linksCount} link${folderStats.linksCount !== 1 ? "s" : ""}${folderStats.folderCount > 0 ? ` (${folderStats.folderCount} subfolder${folderStats.folderCount !== 1 ? "s" : ""})` : ""}`}
                  </b>
                </div>
                <div>
                  <span>Storage Used</span>
                  <b className="prop-storage-value">
                    <HardDrive size={12} className="storage-icon-inline" />
                    {formatBytes(folderStats.totalBytes)}
                    {folderStats.fileBytes > 0 && (
                      <span className="prop-sub-storage"> ({formatBytes(folderStats.fileBytes)} files)</span>
                    )}
                  </b>
                </div>
              </>
            )}
            <div><span>Created</span><b>{formatDate(editItem.createdAt)}</b></div>
            <div><span>Updated</span><b>{formatDate(editItem.updatedAt)}</b></div>
          </div>
        </>
      )
    } else {
      const isFile = isFileUrl(url) || !!editItem?.fileId || !!editItem?.backupFileId || !!editItem?.isStoredFile
      const autoIcon = isFile
        ? ""
        : (inferLinkIcon(url, text) || (getDomainFromUrl(url) ? faviconUrl(getDomainFromUrl(url)) : ""))

      const fileStoredSize =
        (fileRecord && fileRecord.size != null) ? fileRecord.size :
        (editItem.fileSize != null ? editItem.fileSize :
        (editItem.fileId && filesSizeMap.get(editItem.fileId)) ||
        (editItem.backupFileId && filesSizeMap.get(editItem.backupFileId)) ||
        0)

      let linkMetaBytes = 0
      try {
        linkMetaBytes = new TextEncoder().encode(JSON.stringify(editItem)).length
      } catch {}

      body = (
        <>
          <div className="modal-label">Name</div>
          <input autoFocus className="modal-input" placeholder="Name" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="modal-label">{isFile ? "File Location / Path" : "URL"}</div>
          <input
            className="modal-input"
            placeholder={isFile ? "C:\\path\\to\\file or tabs/viewer.html?id=..." : "https://..."}
            value={url}
            onChange={(e) => {
              const newUrl = e.target.value
              setUrl(newUrl)
              setLinkIcon("")
              setUserSelectedIcon(false)
              setCustomIcon("")
            }}
          />
          {!isFile && (
            <>
              <div className="modal-label">Icon</div>
              <select
                className="modal-input"
                value={linkIcon}
                onChange={(e) => {
                  setLinkIcon(e.target.value)
                  setUserSelectedIcon(true)
                }}
              >
                {LINK_ICON_OPTIONS.map((option) => <option key={option.label} value={option.value}>{option.label}</option>)}
              </select>
              <input className="modal-input" placeholder="Custom icon URL" value={customIcon} onChange={(e) => setCustomIcon(e.target.value)} />
              {(customIcon || (userSelectedIcon && linkIcon) || autoIcon) && (
                <img
                  key={customIcon || (userSelectedIcon && linkIcon ? resolveIconUrl(linkIcon, url) : autoIcon)}
                  className="icon-preview"
                  src={customIcon || (userSelectedIcon && linkIcon ? resolveIconUrl(linkIcon, url) : autoIcon)}
                  onError={(e) => {
                    const domain = getDomainFromUrl(url)
                    if (domain && e.target.src !== faviconUrl(domain)) {
                      e.target.src = faviconUrl(domain)
                    }
                  }}
                  alt=""
                />
              )}
            </>
          )}
          <div className="property-list">
            <div>
              <span>Type</span>
              <b>{isFile ? (editItem.fileType || (fileRecord && fileRecord.type) || "Local File") : "Link"}</b>
            </div>
            {isFile ? (
              <>
                <div>
                  <span>File Size</span>
                  <b className="prop-storage-value">
                    <HardDrive size={12} className="storage-icon-inline" />
                    {fileStoredSize > 0 ? formatBytes(fileStoredSize) : (editItem.originalPath ? "Pending backup" : "0 B")}
                  </b>
                </div>
                <div>
                  <span>Storage</span>
                  <b>
                    {fileStoredSize > 0
                      ? `${formatBytes(fileStoredSize + linkMetaBytes)} (Stored in extension)`
                      : `${formatBytes(linkMetaBytes)} (Metadata only)`}
                  </b>
                </div>
                {editItem.originalPath && (
                  <div>
                    <span>Original Path</span>
                    <b className="prop-url" title={editItem.originalPath}>{editItem.originalPath}</b>
                  </div>
                )}
              </>
            ) : (
              <div>
                <span>Storage</span>
                <b className="prop-storage-value">
                  <HardDrive size={12} className="storage-icon-inline" />
                  {formatBytes(linkMetaBytes)} (Saved in extension)
                </b>
              </div>
            )}
            <div><span>Created</span><b>{formatDate(editItem.createdAt)}</b></div>
            <div><span>Updated</span><b>{formatDate(editItem.updatedAt)}</b></div>
          </div>
        </>
      )
      disabled = !url.trim()
    }
  }

  return (
    <div className="modal-overlay" onClick={closeFromOverlay}>
      <form className="modal-box" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">{title}</div>
        {body}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={disabled}>{primary}</button>
        </div>
      </form>
    </div>
  )
}

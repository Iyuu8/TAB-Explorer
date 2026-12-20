import React, { useLayoutEffect, useRef, useState } from "react"

export default function ContextMenu({
  menu, onClose, selection, clipboard,
  onOpen, onRename, onDelete, onCut, onCopy, onPaste, onExportSelection, onNewFolder, onNewLink, onEdit,
  onSaveBrowserTabs, browserTabsCount
}) {
  const { x, y, target } = menu
  const menuRef = useRef(null)
  const [position, setPosition] = useState({ top: y, left: x })
  const isFolder = target && target.type === "folder"
  const isLink = target && target.type === "link"
  const isWorkspace = target && target.type === "workspace"
  const multi = selection.length > 1

  useLayoutEffect(() => {
    const node = menuRef.current
    if (!node) return
    const pad = 8
    const rect = node.getBoundingClientRect()
    const maxLeft = window.innerWidth - rect.width - pad
    const maxTop = window.innerHeight - rect.height - pad
    setPosition({
      left: Math.max(pad, Math.min(x, maxLeft)),
      top: Math.max(pad, Math.min(y, maxTop))
    })
  }, [x, y])

  function item(label, onClick, disabled, shortcut = "") {
    return (
      <div
        className={`ctx-item${disabled ? " ctx-disabled" : ""}`}
        onClick={(e) => {
          e.stopPropagation()
          if (disabled) return
          onClick()
          onClose()
        }}
      >
        <span>{label}</span>
        {shortcut && <span className="ctx-shortcut">{shortcut}</span>}
      </div>
    )
  }

  return (
    <div ref={menuRef} className="ctx-menu" style={position} onClick={(e) => e.stopPropagation()}>
      {(isFolder || isWorkspace || isLink) && item("Open", () => onOpen(target), false, "Enter")}
      {!multi && (isFolder || isLink || isWorkspace) && item("Rename", () => onRename(target), false, "F2")}
      {item("Cut", onCut, !target, "Ctrl+X")}
      {item("Copy", onCopy, !target, "Ctrl+C")}
      {item("Paste", () => onPaste(isFolder ? target.id : null), false, "Ctrl+V")}
      {target && onExportSelection && item(
        multi && selection.some((s) => s.type === target.type && s.id === target.id)
          ? `Export Selection (${selection.length})`
          : target.type === "workspace"
            ? "Export Workspace"
            : target.type === "folder"
              ? "Export Folder"
              : "Export Link",
        () => onExportSelection(
          multi && selection.some((s) => s.type === target.type && s.id === target.id)
            ? selection
            : [target]
        ),
        false,
        "Ctrl+E"
      )}
      {(isFolder || isWorkspace) && item("New Folder", () => onNewFolder(isFolder ? target.id : null))}
      {(isFolder || isWorkspace) && item("New Link / File", () => onNewLink(isFolder ? target.id : null))}
      {(isFolder || isWorkspace) && onSaveBrowserTabs && item(
        (browserTabsCount || 1) > 1
          ? `Save Selected Browser Tabs (${browserTabsCount})`
          : "Save Current Browser Tab",
        () => onSaveBrowserTabs(isFolder ? target.id : null, isWorkspace ? target.id : null)
      )}
      {target && item("Delete", () => onDelete(target), false, "Del")}
      {target && item(isWorkspace ? "Edit" : "Edit / Details", () => onEdit(target))}
    </div>
  )
}

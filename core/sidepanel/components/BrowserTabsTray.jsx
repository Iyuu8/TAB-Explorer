import React, { useEffect, useState } from "react"
import { Compass, ChevronRight, CheckSquare, Square, Download, ExternalLink } from "lucide-react"
import { getDomainFromUrl, faviconUrl } from "../lib/utils"

export default function BrowserTabsTray({ engine, onSaveTabsToFolder }) {
  const [tabs, setTabs] = useState([])
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [isExpanded, setIsExpanded] = useState(false)
  const activeWorkspaceId = engine?.activeWorkspaceId
  const selectedFolderId = engine?.selectedFolderId

  useEffect(() => {
    let mounted = true

    function processTabs(allTabs) {
      if (!mounted || !allTabs) return
      const valid = allTabs.filter(
        (t) => t && t.url && !t.url.startsWith("chrome-extension://")
      )
      setTabs(valid)

      const highlighted = valid.filter((t) => t.highlighted)
      if (highlighted.length > 0) {
        setSelectedIds(new Set(highlighted.map((t) => t.id)))
      }
    }

    function updateTabs() {
      if (typeof chrome === "undefined" || !chrome.tabs || !chrome.tabs.query) return
      chrome.tabs.query({ currentWindow: true }, (tabs1) => {
        if (!mounted) return
        if (tabs1 && tabs1.length > 0) {
          processTabs(tabs1)
          return
        }
        chrome.tabs.query({ lastFocusedWindow: true }, (tabs2) => {
          if (!mounted) return
          if (tabs2 && tabs2.length > 0) {
            processTabs(tabs2)
            return
          }
          chrome.tabs.query({}, (tabs3) => {
            if (mounted && tabs3) processTabs(tabs3)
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

  if (!tabs.length) return null

  const selectedCount = selectedIds.size
  const targetTabs = selectedCount > 0 ? tabs.filter((t) => selectedIds.has(t.id)) : tabs

  function toggleTab(tabId, e) {
    e.stopPropagation()
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(tabId)) next.delete(tabId)
      else next.add(tabId)
      return next
    })
  }

  function toggleAll(e) {
    e.stopPropagation()
    if (selectedIds.size === tabs.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(tabs.map((t) => t.id)))
    }
  }

  function handleDragStart(e, tab) {
    const tabsToDrag = selectedIds.has(tab.id) && selectedIds.size > 1
      ? tabs.filter((t) => selectedIds.has(t.id))
      : [tab]

    applyDragData(e, tabsToDrag)
  }

  function handleHeaderDragStart(e) {
    if (e.target.closest("button")) return
    const tabsToDrag = targetTabs.length > 0 ? targetTabs : tabs
    if (!tabsToDrag.length) return
    applyDragData(e, tabsToDrag)
  }

  function applyDragData(e, tabsToDrag) {
    e.dataTransfer.effectAllowed = "copyMove"
    e.dataTransfer.setData("application/x-tabexplorer-browser-tabs", JSON.stringify(tabsToDrag))
    e.dataTransfer.setData("text/uri-list", tabsToDrag.map((t) => t.url).join("\r\n"))
    e.dataTransfer.setData("text/plain", tabsToDrag.map((t) => t.title || t.url).join("\n"))

    try {
      const badge = document.createElement("div")
      badge.innerText = `${tabsToDrag.length} tab${tabsToDrag.length > 1 ? "s" : ""}`
      badge.style.position = "absolute"
      badge.style.top = "-9999px"
      badge.style.left = "-9999px"
      badge.style.padding = "4px 8px"
      badge.style.background = "#2563eb"
      badge.style.color = "#ffffff"
      badge.style.fontWeight = "600"
      badge.style.fontSize = "11px"
      badge.style.borderRadius = "4px"
      badge.style.zIndex = "99999"
      document.body.appendChild(badge)
      e.dataTransfer.setDragImage(badge, badge.offsetWidth / 2, badge.offsetHeight / 2)
      setTimeout(() => {
        if (badge.parentNode) badge.parentNode.removeChild(badge)
      }, 0)
    } catch {}
  }

  function handleSaveClick(e) {
    e.stopPropagation()
    if (onSaveTabsToFolder) {
      onSaveTabsToFolder(targetTabs, selectedFolderId || null)
    }
  }

  return (
    <div className="browser-tabs-tray">
      <div
        className="browser-tabs-header"
        draggable={true}
        onDragStart={handleHeaderDragStart}
        onClick={() => setIsExpanded(!isExpanded)}
        title="Click to toggle list · Drag to save tabs into any folder"
      >
        <div className="browser-tabs-header-left">
          <button
            className="chevron-btn"
            onClick={(e) => {
              e.stopPropagation()
              setIsExpanded(!isExpanded)
            }}
          >
            <ChevronRight
              size={13}
              style={{
                transform: isExpanded ? "rotate(90deg)" : "rotate(0deg)",
                transition: "transform .12s ease"
              }}
            />
          </button>
          <Compass size={13} className="browser-tabs-icon" />
          <span className="browser-tabs-title">
            Browser Tabs ({tabs.length})
          </span>
          {selectedCount > 0 && (
            <span className="browser-tabs-selected-badge">{selectedCount} selected</span>
          )}
        </div>
        <div className="browser-tabs-header-right">
          <button
            className="browser-tabs-action-btn"
            title={`Save ${targetTabs.length} tab(s) to ${selectedFolderId ? "selected folder" : "workspace"}`}
            onClick={handleSaveClick}
          >
            <Download size={12} />
            <span>Save {targetTabs.length}</span>
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="browser-tabs-content">
          <div className="browser-tabs-tools">
            <button className="browser-tabs-select-all" onClick={toggleAll}>
              {selectedIds.size === tabs.length ? <CheckSquare size={12} /> : <Square size={12} />}
              <span>{selectedIds.size === tabs.length ? "Deselect all" : "Select all"}</span>
            </button>
            <span className="browser-tabs-hint">Drag tabs into any folder below</span>
          </div>
          <div className="browser-tabs-list">
            {tabs.map((tab) => {
              const isSelected = selectedIds.has(tab.id)
              return (
                <div
                  key={tab.id}
                  className={`browser-tab-item${isSelected ? " browser-tab-item-selected" : ""}`}
                  draggable={true}
                  onDragStart={(e) => handleDragStart(e, tab)}
                  onClick={(e) => toggleTab(tab.id, e)}
                  title={tab.title || tab.url}
                >
                  <button
                    className="browser-tab-checkbox"
                    onClick={(e) => toggleTab(tab.id, e)}
                  >
                    {isSelected ? <CheckSquare size={11} /> : <Square size={11} />}
                  </button>
                  {tab.favIconUrl ? (
                    <img
                      src={tab.favIconUrl}
                      className="browser-tab-favicon"
                      alt=""
                      onError={(e) => {
                        const domain = getDomainFromUrl(tab.url)
                        if (domain && e.target.src !== faviconUrl(domain)) {
                          e.target.src = faviconUrl(domain)
                        } else {
                          e.target.style.display = "none"
                        }
                      }}
                    />
                  ) : (
                    <ExternalLink size={11} className="browser-tab-favicon-fallback" />
                  )}
                  <span className="browser-tab-name">{tab.title || tab.url}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

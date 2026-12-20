import React, { useEffect, useState, useRef } from "react"
import {
  FileText,
  Image as ImageIcon,
  Film,
  Music,
  File,
  Download,
  ExternalLink,
  Copy,
  Check,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  AlertCircle
} from "lucide-react"
import { getFileRecord, findFileRecordByPath } from "../core/sidepanel/lib/fileStorage"
import { getFileExtension, getFileTypeConfig, updateTabFavicon } from "../core/sidepanel/lib/fileIcons"

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 Bytes"
  const k = 1024
  const sizes = ["Bytes", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
}

function getFileCategory(name = "", type = "") {
  const mime = type.toLowerCase()
  const ext = (name.split(".").pop() || "").toLowerCase()

  if (mime === "application/pdf" || ext === "pdf") return "pdf"
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif", "ico"].includes(ext)) {
    return "image"
  }
  if (mime.startsWith("video/") || ["mp4", "webm", "ogv", "mov", "mkv"].includes(ext)) {
    return "video"
  }
  if (mime.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a", "aac", "flac"].includes(ext)) {
    return "audio"
  }
  if (
    mime.startsWith("text/") ||
    mime.includes("json") ||
    mime.includes("xml") ||
    mime.includes("javascript") ||
    [
      "txt", "md", "json", "js", "jsx", "ts", "tsx", "py", "html", "css",
      "scss", "xml", "yaml", "yml", "csv", "log", "c", "cpp", "h", "java",
      "rs", "go", "sh", "bat", "sql", "env"
    ].includes(ext)
  ) {
    return "text"
  }
  return "binary"
}

const GLOBAL_STYLE = `
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    width: 100% !important;
    height: 100% !important;
    overflow: hidden !important;
    background-color: #09090b !important;
    box-sizing: border-box !important;
  }
  *, *::before, *::after {
    box-sizing: border-box;
  }
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
`

export default function ViewerPage() {
  const [fileRecord, setFileRecord] = useState(null)
  const [blobUrl, setBlobUrl] = useState(null)
  const [textContent, setTextContent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [copiedName, setCopiedName] = useState(false)
  const [copiedText, setCopiedText] = useState(false)

  // Image zoom state
  const [zoomLevel, setZoomLevel] = useState(1)

  useEffect(() => {
    try {
      document.documentElement.style.margin = "0"
      document.documentElement.style.padding = "0"
      document.documentElement.style.overflow = "hidden"
      document.documentElement.style.backgroundColor = "#09090b"
      document.body.style.margin = "0"
      document.body.style.padding = "0"
      document.body.style.overflow = "hidden"
      document.body.style.backgroundColor = "#09090b"
    } catch {}
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const fileId = params.get("id")
    const filePath = params.get("path")

    if (!fileId && !filePath) {
      setError("No file specified. URL must include ?id=<fileId> or ?path=<path>")
      setLoading(false)
      return
    }

    let activeUrl = null
    let isCancelled = false

    async function loadRecord() {
      try {
        let record = null
        if (fileId) {
          record = await getFileRecord(fileId)
        }
        if ((!record || !record.blob) && (filePath || fileId)) {
          record = await findFileRecordByPath(filePath || fileId)
        }

        if (isCancelled) return

        if (!record || !record.blob) {
          setError("File not found or was removed from extension storage.")
          setLoading(false)
          return
        }

        setFileRecord(record)
        document.title = `${record.name || "File"} - Tab Explorer`
        const ext = getFileExtension(record.name || record.originalPath)
        updateTabFavicon(ext)

        const url = URL.createObjectURL(record.blob)
        activeUrl = url
        setBlobUrl(url)

        const category = getFileCategory(record.name, record.type)
        if (category === "text") {
          try {
            const text = await record.blob.text()
            if (!isCancelled) setTextContent(text)
          } catch (e) {
            console.warn("Failed to read text:", e)
          }
        }

        setLoading(false)
      } catch (err) {
        if (isCancelled) return
        console.error("Failed to load file record:", err)
        setError("Error opening file from storage: " + (err.message || err))
        setLoading(false)
      }
    }

    loadRecord()

    return () => {
      isCancelled = true
      if (activeUrl) URL.revokeObjectURL(activeUrl)
    }
  }, [])

  function handleDownload() {
    if (!fileRecord || !blobUrl) return
    const a = document.createElement("a")
    a.href = blobUrl
    a.download = fileRecord.name || "downloaded-file"
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  function handleCopyName() {
    if (!fileRecord) return
    navigator.clipboard.writeText(fileRecord.name || "").then(() => {
      setCopiedName(true)
      setTimeout(() => setCopiedName(false), 2000)
    })
  }

  function handleCopyContent() {
    if (!textContent) return
    navigator.clipboard.writeText(textContent).then(() => {
      setCopiedText(true)
      setTimeout(() => setCopiedText(false), 2000)
    })
  }

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <style>{GLOBAL_STYLE}</style>
        <div style={styles.spinner} />
        <p style={{ marginTop: 16, color: "#a1a1aa", fontSize: 14 }}>Loading file from extension storage...</p>
      </div>
    )
  }

  if (error || !fileRecord) {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null
    const fallbackPath = (fileRecord && fileRecord.originalPath) || (params ? params.get("path") : null)

    return (
      <div style={styles.errorContainer}>
        <style>{GLOBAL_STYLE}</style>
        <div style={styles.errorCard}>
          <AlertCircle size={44} color="#f43f5e" style={{ marginBottom: 16 }} />
          <h2 style={{ margin: "0 0 8px 0", fontSize: 18, color: "#f4f4f5" }}>Unable to Open File</h2>
          <p style={{ margin: "0 0 20px 0", fontSize: 14, color: "#a1a1aa", lineHeight: 1.5 }}>
            {error || "The file could not be found."}
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            {fallbackPath && (
              <button
                style={styles.btnPrimary}
                onClick={() => {
                  try {
                    if (typeof chrome !== "undefined" && chrome.tabs) {
                      chrome.tabs.create({ url: fallbackPath })
                    } else {
                      window.location.href = fallbackPath
                    }
                  } catch {
                    window.location.href = fallbackPath
                  }
                }}
              >
                <ExternalLink size={15} />
                <span>Open from Disk</span>
              </button>
            )}
            <button
              style={styles.btnSecondary}
              onClick={() => window.close()}
            >
              Close Tab
            </button>
          </div>
        </div>
      </div>
    )
  }

  const category = getFileCategory(fileRecord.name, fileRecord.type)
  const ext = getFileExtension(fileRecord.name || fileRecord.originalPath)
  const fileConfig = getFileTypeConfig(ext)
  const HeaderBadgeIcon = fileConfig.LucideIcon

  return (
    <div style={styles.page}>
      <style>{GLOBAL_STYLE}</style>
      {/* Top Header Bar */}
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <div style={styles.iconBadge}>
            <HeaderBadgeIcon size={18} color={fileConfig.color} />
          </div>
          <div style={styles.headerMeta}>
            <div style={styles.titleRow}>
              <span style={styles.fileName} title={fileRecord.name}>
                {fileRecord.name}
              </span>
              <span style={styles.sourceTag}>Extension Storage</span>
            </div>
            <div style={styles.fileDetails}>
              <span>{formatBytes(fileRecord.size)}</span>
              <span style={{ margin: "0 6px" }}>•</span>
              <span>{fileRecord.type || "binary"}</span>
              {fileRecord.originalPath && (
                <>
                  <span style={{ margin: "0 6px" }}>•</span>
                  <span style={{ color: "#71717a", maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={fileRecord.originalPath}>
                    {fileRecord.originalPath}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div style={styles.headerRight}>
          {category === "image" && (
            <div style={styles.zoomControls}>
              <button
                style={styles.iconBtn}
                title="Zoom Out"
                onClick={() => setZoomLevel((z) => Math.max(0.25, z - 0.25))}
              >
                <ZoomOut size={16} />
              </button>
              <span style={styles.zoomText}>{Math.round(zoomLevel * 100)}%</span>
              <button
                style={styles.iconBtn}
                title="Zoom In"
                onClick={() => setZoomLevel((z) => Math.min(4, z + 0.25))}
              >
                <ZoomIn size={16} />
              </button>
              <button
                style={styles.iconBtn}
                title="Reset Zoom"
                onClick={() => setZoomLevel(1)}
              >
                <RotateCcw size={15} />
              </button>
            </div>
          )}

          {category === "text" && textContent && (
            <button
              style={styles.btnSecondary}
              onClick={handleCopyContent}
              title="Copy all file text"
            >
              {copiedText ? <Check size={14} color="#34d399" /> : <Copy size={14} />}
              <span>{copiedText ? "Copied Text" : "Copy Text"}</span>
            </button>
          )}

          <button
            style={styles.btnSecondary}
            onClick={handleCopyName}
            title="Copy file name"
          >
            {copiedName ? <Check size={14} color="#34d399" /> : <Copy size={14} />}
            <span>{copiedName ? "Copied" : "Copy Name"}</span>
          </button>

          {fileRecord.originalPath && (
            <button
              style={styles.btnSecondary}
              onClick={() => {
                try {
                  if (typeof chrome !== "undefined" && chrome.tabs) {
                    chrome.tabs.create({ url: fileRecord.originalPath })
                  } else {
                    window.open(fileRecord.originalPath, "_blank")
                  }
                } catch {
                  window.open(fileRecord.originalPath, "_blank")
                }
              }}
              title="Open file directly from original disk path"
            >
              <ExternalLink size={15} />
              <span>Open from Disk</span>
            </button>
          )}

          <button
            style={styles.btnPrimary}
            onClick={handleDownload}
            title="Download file to computer"
          >
            <Download size={15} />
            <span>Download</span>
          </button>
        </div>
      </header>

      {/* Main Body Preview */}
      <main style={styles.main}>
        {category === "pdf" && (
          <div style={styles.pdfContainer}>
            <embed
              src={blobUrl}
              type="application/pdf"
              style={styles.pdfEmbed}
            />
          </div>
        )}

        {category === "image" && (
          <div style={styles.imageContainer}>
            <img
              src={blobUrl}
              alt={fileRecord.name}
              style={{
                ...styles.imagePreview,
                transform: `scale(${zoomLevel})`
              }}
            />
          </div>
        )}

        {category === "video" && (
          <div style={styles.mediaContainer}>
            <video
              src={blobUrl}
              controls
              style={styles.videoPlayer}
            />
          </div>
        )}

        {category === "audio" && (
          <div style={styles.audioContainer}>
            <div style={styles.audioCard}>
              <div style={styles.audioIconCircle}>
                <Music size={36} color="#34d399" />
              </div>
              <h3 style={{ margin: "16px 0 4px 0", color: "#f4f4f5", fontSize: 16 }}>{fileRecord.name}</h3>
              <p style={{ margin: "0 0 20px 0", color: "#a1a1aa", fontSize: 13 }}>{formatBytes(fileRecord.size)}</p>
              <audio
                src={blobUrl}
                controls
                style={{ width: "100%", outline: "none" }}
              />
            </div>
          </div>
        )}

        {category === "text" && (
          <div style={styles.textContainer}>
            {textContent != null ? (
              <pre style={styles.textPre}>
                <code>{textContent}</code>
              </pre>
            ) : (
              <div style={styles.loadingContainer}>
                <p style={{ color: "#a1a1aa" }}>Loading text content...</p>
              </div>
            )}
          </div>
        )}

        {category === "binary" && (
          <div style={styles.binaryContainer}>
            <div style={styles.binaryCard}>
              <div style={styles.binaryIconCircle}>
                <File size={42} color="#94a3b8" />
              </div>
              <h3 style={{ margin: "16px 0 6px 0", color: "#f4f4f5", fontSize: 18 }}>{fileRecord.name}</h3>
              <p style={{ margin: "0 0 4px 0", color: "#a1a1aa", fontSize: 14 }}>
                Size: {formatBytes(fileRecord.size)}
              </p>
              <p style={{ margin: "0 0 24px 0", color: "#71717a", fontSize: 13 }}>
                Type: {fileRecord.type || "application/octet-stream"}
              </p>
              <p style={{ margin: "0 0 24px 0", color: "#a1a1aa", fontSize: 13, lineHeight: 1.5, maxWidth: 360 }}>
                This file type cannot be previewed in the browser directly. You can download and open it with your computer's default app.
              </p>
              <button
                style={{ ...styles.btnPrimary, padding: "10px 20px", fontSize: 14 }}
                onClick={handleDownload}
              >
                <Download size={16} />
                <span>Download File</span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

const styles = {
  page: {
    display: "flex",
    flexDirection: "column",
    height: "100vh",
    width: "100%",
    maxWidth: "100%",
    margin: 0,
    padding: 0,
    backgroundColor: "#09090b",
    color: "#f4f4f5",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    overflow: "hidden",
    boxSizing: "border-box"
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    height: 56,
    width: "100%",
    maxWidth: "100%",
    padding: "0 18px",
    backgroundColor: "#18181b",
    borderBottom: "1px solid #27272a",
    zIndex: 10,
    flexShrink: 0,
    boxSizing: "border-box"
  },
  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    minWidth: 0
  },
  iconBadge: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: "#27272a",
    flexShrink: 0
  },
  headerMeta: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0
  },
  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    minWidth: 0
  },
  fileName: {
    fontSize: 14,
    fontWeight: 600,
    color: "#f4f4f5",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    maxWidth: 400
  },
  sourceTag: {
    fontSize: 11,
    fontWeight: 500,
    color: "#a1a1aa",
    backgroundColor: "#27272a",
    padding: "2px 6px",
    borderRadius: 4,
    whiteSpace: "nowrap"
  },
  fileDetails: {
    display: "flex",
    alignItems: "center",
    fontSize: 11,
    color: "#a1a1aa",
    marginTop: 2
  },
  headerRight: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexShrink: 0
  },
  zoomControls: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#27272a",
    borderRadius: 6,
    padding: "2px 4px",
    marginRight: 6
  },
  zoomText: {
    fontSize: 12,
    color: "#d4d4d8",
    padding: "0 6px",
    userSelect: "none"
  },
  iconBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 26,
    height: 26,
    border: "none",
    background: "transparent",
    color: "#a1a1aa",
    cursor: "pointer",
    borderRadius: 4
  },
  btnSecondary: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    height: 30,
    padding: "0 10px",
    backgroundColor: "#27272a",
    border: "1px solid #3f3f46",
    borderRadius: 6,
    color: "#e4e4e7",
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer"
  },
  btnPrimary: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    height: 30,
    padding: "0 12px",
    backgroundColor: "#3b82f6",
    border: "none",
    borderRadius: 6,
    color: "#ffffff",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer"
  },
  main: {
    flex: 1,
    display: "flex",
    overflow: "hidden",
    position: "relative",
    width: "100%",
    maxWidth: "100%",
    height: "calc(100vh - 56px)",
    boxSizing: "border-box"
  },
  pdfContainer: {
    width: "100%",
    height: "100%",
    backgroundColor: "#525659",
    overflow: "hidden",
    display: "flex",
    margin: 0,
    padding: 0
  },
  pdfEmbed: {
    width: "100%",
    height: "100%",
    border: "none",
    outline: "none",
    display: "block",
    margin: 0,
    padding: 0
  },
  imageContainer: {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "auto",
    backgroundColor: "#121214",
    backgroundImage: "radial-gradient(#27272a 1px, transparent 1px)",
    backgroundSize: "16px 16px"
  },
  imagePreview: {
    maxWidth: "92%",
    maxHeight: "92%",
    objectFit: "contain",
    borderRadius: 4,
    boxShadow: "0 8px 30px rgba(0,0,0,0.5)",
    transition: "transform 0.15s ease-out"
  },
  mediaContainer: {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#000000"
  },
  videoPlayer: {
    maxWidth: "90%",
    maxHeight: "90%",
    borderRadius: 8,
    outline: "none",
    boxShadow: "0 8px 30px rgba(0,0,0,0.6)"
  },
  audioContainer: {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#121214"
  },
  audioCard: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    width: 420,
    padding: 32,
    backgroundColor: "#18181b",
    border: "1px solid #27272a",
    borderRadius: 12,
    boxShadow: "0 10px 40px rgba(0,0,0,0.4)"
  },
  audioIconCircle: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 72,
    height: 72,
    borderRadius: "50%",
    backgroundColor: "#27272a"
  },
  textContainer: {
    width: "100%",
    height: "100%",
    overflow: "auto",
    backgroundColor: "#0d0d0e",
    padding: "24px 32px"
  },
  textPre: {
    margin: 0,
    fontFamily: "'Fira Code', 'Cascadia Code', Consolas, Monaco, monospace",
    fontSize: 13,
    lineHeight: 1.6,
    color: "#e4e4e7",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word"
  },
  binaryContainer: {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#121214"
  },
  binaryCard: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    width: 440,
    padding: 36,
    backgroundColor: "#18181b",
    border: "1px solid #27272a",
    borderRadius: 12,
    boxShadow: "0 10px 40px rgba(0,0,0,0.4)"
  },
  binaryIconCircle: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 80,
    height: 80,
    borderRadius: "50%",
    backgroundColor: "#27272a"
  },
  loadingContainer: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    height: "100vh",
    width: "100%",
    backgroundColor: "#09090b",
    overflow: "hidden"
  },
  errorContainer: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "100vh",
    width: "100%",
    backgroundColor: "#09090b",
    overflow: "hidden"
  },
  errorCard: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    width: 380,
    padding: 32,
    backgroundColor: "#18181b",
    border: "1px solid #27272a",
    borderRadius: 12
  },
  spinner: {
    width: 36,
    height: 36,
    border: "3px solid #27272a",
    borderTopColor: "#3b82f6",
    borderRadius: "50%",
    animation: "spin 1s linear infinite"
  }
}

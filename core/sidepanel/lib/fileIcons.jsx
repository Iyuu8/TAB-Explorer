import React from "react"
import {
  File,
  FileText,
  FileImage,
  FileVideo,
  FileAudio,
  FileSpreadsheet,
  FileArchive,
  FileCode,
  FileCode2,
  FileJson,
  FileTerminal
} from "lucide-react"

export function getFileExtension(linkOrUrl, title = "") {
  const candidates = []
  if (typeof linkOrUrl === "string") {
    if (!linkOrUrl.includes("tabs/viewer.html")) candidates.push(linkOrUrl)
  } else if (linkOrUrl && typeof linkOrUrl === "object") {
    if (linkOrUrl.originalPath && !linkOrUrl.originalPath.includes("tabs/viewer.html")) {
      candidates.push(linkOrUrl.originalPath)
    }
    if (linkOrUrl.url && !linkOrUrl.url.includes("tabs/viewer.html")) {
      candidates.push(linkOrUrl.url)
    }
    if (linkOrUrl.name) candidates.push(linkOrUrl.name)
    if (linkOrUrl.title) candidates.push(linkOrUrl.title)
  }
  if (title && !title.includes("tabs/viewer.html")) candidates.push(title)

  for (const cand of candidates) {
    if (!cand || typeof cand !== "string") continue
    let clean = cand.split("?")[0].split("#")[0].trim().replace(/^["']|["']$/g, "")
    try {
      clean = decodeURIComponent(clean)
    } catch {}
    // Extract filename portion
    const filename = clean.split(/[/\\]/).pop() || ""
    const match = filename.match(/\.([a-zA-Z0-9_-]{1,10})$/)
    if (match) {
      return match[1].toLowerCase()
    }
  }

  // Fallback to MIME type if available
  if (linkOrUrl && typeof linkOrUrl === "object") {
    const mime = (linkOrUrl.fileType || linkOrUrl.type || "").toLowerCase()
    if (mime.includes("pdf")) return "pdf"
    if (mime.includes("png")) return "png"
    if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg"
    if (mime.includes("gif")) return "gif"
    if (mime.includes("webp")) return "webp"
    if (mime.includes("svg")) return "svg"
    if (mime.includes("mp4")) return "mp4"
    if (mime.includes("webm")) return "webm"
    if (mime.includes("audio") || mime.includes("mp3")) return "mp3"
    if (mime.includes("wav")) return "wav"
    if (mime.includes("zip")) return "zip"
    if (mime.includes("json")) return "json"
    if (mime.includes("csv")) return "csv"
    if (mime.includes("text/plain")) return "txt"
  }

  return ""
}

export function getFileTypeConfig(ext = "") {
  const e = (ext || "").toLowerCase().trim()

  // 1. PDF
  if (e === "pdf") {
    return {
      category: "pdf",
      label: "PDF Document",
      color: "#ef4444",
      foldColor: "#b91c1c",
      LucideIcon: FileText,
      badgeText: "PDF"
    }
  }

  // 2. Images
  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "avif", "tiff", "psd"].includes(e)) {
    return {
      category: "image",
      label: `${e.toUpperCase()} Image`,
      color: "#0ea5e9",
      foldColor: "#0369a1",
      LucideIcon: FileImage,
      badgeText: e.toUpperCase().slice(0, 4)
    }
  }

  // 3. Videos
  if (["mp4", "webm", "mkv", "mov", "avi", "wmv", "flv", "m4v", "3gp"].includes(e)) {
    return {
      category: "video",
      label: `${e.toUpperCase()} Video`,
      color: "#a855f7",
      foldColor: "#7e22ce",
      LucideIcon: FileVideo,
      badgeText: e.toUpperCase().slice(0, 4)
    }
  }

  // 4. Audio
  if (["mp3", "wav", "ogg", "m4a", "flac", "aac", "wma", "opus"].includes(e)) {
    return {
      category: "audio",
      label: `${e.toUpperCase()} Audio`,
      color: "#10b981",
      foldColor: "#047857",
      LucideIcon: FileAudio,
      badgeText: e.toUpperCase().slice(0, 4)
    }
  }

  // 5. Spreadsheets / Tables
  if (["csv", "tsv", "xlsx", "xls", "ods"].includes(e)) {
    return {
      category: "spreadsheet",
      label: `${e.toUpperCase()} Sheet`,
      color: "#16a34a",
      foldColor: "#15803d",
      LucideIcon: FileSpreadsheet,
      badgeText: e.toUpperCase().slice(0, 4)
    }
  }

  // 6. Archives / Compressed
  if (["zip", "rar", "7z", "tar", "gz", "bz2", "xz", "iso", "tgz"].includes(e)) {
    return {
      category: "archive",
      label: `${e.toUpperCase()} Archive`,
      color: "#eab308",
      foldColor: "#a16207",
      LucideIcon: FileArchive,
      badgeText: e.toUpperCase().slice(0, 4)
    }
  }

  // 7. JSON & Structured Data
  if (["json", "yaml", "yml", "toml", "xml"].includes(e)) {
    return {
      category: "json",
      label: `${e.toUpperCase()} Data`,
      color: "#f97316",
      foldColor: "#c2410c",
      LucideIcon: FileJson,
      badgeText: e.toUpperCase().slice(0, 4)
    }
  }

  // 8. Shell & Scripts
  if (["sh", "bash", "zsh", "bat", "cmd", "ps1"].includes(e)) {
    return {
      category: "terminal",
      label: `${e.toUpperCase()} Script`,
      color: "#6366f1",
      foldColor: "#4338ca",
      LucideIcon: FileTerminal,
      badgeText: e.toUpperCase().slice(0, 4)
    }
  }

  // 9. Web Markup & Styles
  if (["html", "htm", "css", "scss", "sass", "less"].includes(e)) {
    return {
      category: "web",
      label: `${e.toUpperCase()} Code`,
      color: "#f43f5e",
      foldColor: "#be123c",
      LucideIcon: FileCode,
      badgeText: e.toUpperCase().slice(0, 4)
    }
  }

  // 10. Source Code
  if ([
    "js", "jsx", "ts", "tsx", "py", "java", "c", "cpp", "cc", "h", "hpp",
    "cs", "go", "rs", "php", "rb", "swift", "kt", "sql", "vue", "svelte", "lua"
  ].includes(e)) {
    return {
      category: "code",
      label: `${e.toUpperCase()} Code`,
      color: "#f59e0b",
      foldColor: "#b45309",
      LucideIcon: FileCode2,
      badgeText: e.toUpperCase().slice(0, 4)
    }
  }

  // 11. Documents & Notes
  if (["txt", "md", "markdown", "doc", "docx", "rtf", "odt", "log"].includes(e)) {
    return {
      category: "text",
      label: `${e.toUpperCase()} Document`,
      color: "#64748b",
      foldColor: "#475569",
      LucideIcon: FileText,
      badgeText: e.toUpperCase().slice(0, 4)
    }
  }

  // 12. Generic / Fallback
  return {
    category: "binary",
    label: e ? `${e.toUpperCase()} File` : "File",
    color: "#94a3b8",
    foldColor: "#64748b",
    LucideIcon: File,
    badgeText: e ? e.toUpperCase().slice(0, 4) : "FILE"
  }
}

export function getFileFaviconDataUrl(ext = "") {
  const config = getFileTypeConfig(ext)
  const badge = (ext || config.badgeText || "FILE").toUpperCase().slice(0, 4)
  const fontSize = badge.length > 3 ? "7.5" : "9"

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect x="3" y="2" width="26" height="28" rx="4" fill="${config.color}"/>
  <path d="M21 2 L29 10 L21 10 Z" fill="${config.foldColor}" opacity="0.65"/>
  <text x="16" y="22" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="${fontSize}" font-weight="bold" fill="#ffffff" text-anchor="middle">${badge}</text>
</svg>`

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function updateTabFavicon(ext = "") {
  if (typeof document === "undefined") return
  const dataUrl = getFileFaviconDataUrl(ext)
  const existingLinks = document.querySelectorAll("link[rel*='icon']")
  existingLinks.forEach((el) => el.remove())

  const link = document.createElement("link")
  link.rel = "icon"
  link.type = "image/svg+xml"
  link.href = dataUrl
  document.head.appendChild(link)
}

export function FileIconGlyph({ link, size = 12, className = "", style = {} }) {
  const ext = getFileExtension(link)
  const config = getFileTypeConfig(ext)
  const IconComp = config.LucideIcon

  return (
    <IconComp
      size={size}
      color={config.color}
      className={`link-file-glyph ${className}`.trim()}
      style={{ flexShrink: 0, opacity: 0.95, ...style }}
      title={config.label}
    />
  )
}

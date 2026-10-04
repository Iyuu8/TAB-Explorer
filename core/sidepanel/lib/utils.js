// Shared constants & small helpers used across the TabExplorer side panel.

export const BATCH_SIZE = 20
export const BATCH_DELAY_MS = 300
export const MAX_HISTORY = 50

export const FOLDER_PALETTE = ["#2B2B2B", "#1f3a63", "#2f6b3a", "#7a3b2e", "#5a3b7a", "#2e6b6b"]
export const LINK_ICON_OPTIONS = [
  { label: "Auto", value: "" },
  { label: "ChatGPT", value: faviconUrl("chatgpt.com") },
  { label: "Claude", value: faviconUrl("claude.ai") },
  { label: "Gemini", value: faviconUrl("gemini.google.com") },
  { label: "DeepSeek", value: faviconUrl("deepseek.com") },
  { label: "Kimi", value: faviconUrl("kimi.moonshot.cn") },
  { label: "YouTube", value: faviconUrl("youtube.com") },
  { label: "Google Drive", value: faviconUrl("drive.google.com") },
  { label: "Gmail", value: faviconUrl("mail.google.com") },
  { label: "Google", value: faviconUrl("google.com") },
  { label: "Facebook", value: faviconUrl("facebook.com") },
  { label: "Instagram", value: faviconUrl("instagram.com") },
  { label: "LinkedIn", value: faviconUrl("linkedin.com") },
  { label: "GitHub", value: faviconUrl("github.com") },
  { label: "Notion", value: faviconUrl("notion.so") }
]

export function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID()
  return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export function faviconUrl(domain) {
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`
}

export function isFileUrl(url = "") {
  if (!url || typeof url !== "string") return false
  const trimmed = url.trim().replace(/^["']|["']$/g, "")
  return (
    trimmed.startsWith("file://") ||
    /^[a-zA-Z]:[/\\]/.test(trimmed) ||
    trimmed.startsWith("\\\\") ||
    trimmed.startsWith("/")
  )
}

export function normalizeLinkUrl(raw = "") {
  if (!raw || typeof raw !== "string") return ""
  let str = raw.trim()
  // Strip surrounding quotes (from Windows "Copy as path")
  str = str.replace(/^["']|["']$/g, "").trim()
  if (!str) return ""

  // Keep explicit web or extension protocols
  if (/^(https?|chrome|chrome-extension|edge):\/\//i.test(str)) {
    return str
  }

  // Windows drive letter: e.g. C:\path\to\file.ext or C:/path/to/file.ext
  if (/^[a-zA-Z]:[/\\]/.test(str)) {
    const forward = str.replace(/\\/g, "/")
    return `file:///${forward}`
  }

  // Windows UNC path: e.g. \\server\share\file.ext
  if (/^\\\\[^\\]/.test(str)) {
    const forward = str.replace(/\\/g, "/").replace(/^\/+/, "")
    return `file://${forward}`
  }

  // Starts with file: scheme
  if (/^file:/i.test(str)) {
    const withoutScheme = str.replace(/^file:\/*/i, "").replace(/\\/g, "/")
    if (/^[a-zA-Z]:/.test(withoutScheme)) {
      return `file:///${withoutScheme}`
    }
    return `file:///${withoutScheme.replace(/^\/+/, "")}`
  }

  // Absolute Unix / macOS path
  if (str.startsWith("/")) {
    return `file://${str}`
  }

  // Web address without scheme: e.g. domain.com or localhost:3000
  if (/^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}(:\d+)?(\/.*)?$/i.test(str) || /^localhost(:\d+)?(\/.*)?$/i.test(str)) {
    return `https://${str}`
  }

  return str
}

export function inferDefaultTitle(rawUrl = "", rawTitle = "") {
  const cleanTitle = (rawTitle || "").trim()
  if (cleanTitle) return cleanTitle
  const normalized = normalizeLinkUrl(rawUrl)
  if (!normalized) return (rawUrl || "").trim()

  if (normalized.startsWith("file://")) {
    try {
      const decoded = decodeURIComponent(normalized)
      const parts = decoded.split("/").filter(Boolean)
      if (parts.length > 0) {
        return parts[parts.length - 1]
      }
    } catch {
      const parts = normalized.split("/").filter(Boolean)
      if (parts.length > 0) {
        return parts[parts.length - 1]
      }
    }
  }

  return normalized
}

export function inferLinkIcon(url = "", title = "") {
  if (isFileUrl(url)) {
    return ""
  }

  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id && url) {
    return `chrome-extension://${chrome.runtime.id}/_favicon/?pageUrl=${encodeURIComponent(url)}&size=64`
  }

  const text = `${url} ${title}`.toLowerCase()
  const pairs = [
    ["chatgpt", "chatgpt.com"],
    ["openai", "chatgpt.com"],
    ["claude", "claude.ai"],
    ["gemini", "gemini.google.com"],
    ["bard", "gemini.google.com"],
    ["deepseek", "deepseek.com"],
    ["kimi", "kimi.moonshot.cn"],
    ["youtube", "youtube.com"],
    ["youtu.be", "youtube.com"],
    ["drive.google", "drive.google.com"],
    ["docs.google", "docs.google.com"],
    ["sheets.google", "sheets.google.com"],
    ["slides.google", "slides.google.com"],
    ["mail.google", "mail.google.com"],
    ["gmail", "mail.google.com"],
    ["calendar.google", "calendar.google.com"],
    ["meet.google", "meet.google.com"],
    ["google", "google.com"],
    ["facebook", "facebook.com"],
    ["instagram", "instagram.com"],
    ["linkedin", "linkedin.com"],
    ["github", "github.com"],
    ["notion", "notion.so"],
    ["x.com", "x.com"],
    ["twitter", "x.com"],
    ["reddit", "reddit.com"],
    ["whatsapp", "whatsapp.com"],
    ["slack", "slack.com"],
    ["figma", "figma.com"]
  ]
  const match = pairs.find(([needle]) => text.includes(needle))
  if (match) return faviconUrl(match[1])
  try {
    const hostname = new URL(url).hostname.replace(/^www\./, "")
    return hostname ? faviconUrl(hostname) : ""
  } catch {
    return ""
  }
}

// Fresh-install state: a single empty "Personal" workspace, nothing else.
// No demo folders/links are seeded per the product spec.
export function emptyState() {
  const now = Date.now()
  const personal = { id: makeId(), name: "Personal", color: "#2f6690", createdAt: now, updatedAt: now }
  return {
    workspaces: [personal],
    folders: [],
    links: [],
    activeWorkspaceId: personal.id,
    expanded: {}
  }
}

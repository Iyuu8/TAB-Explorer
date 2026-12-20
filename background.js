import { captureSaveTabs } from "./core/sidepanel/lib/saveTabs"

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error)

// Serialize snapshots and prompt claims across panels and tab events. The queue
// only orders in-flight work. The startup decision survives worker suspension.
let sessionQueue = Promise.resolve()
function enqueue(operation) {
  const result = sessionQueue.then(operation)
  sessionQueue = result.catch(error => console.error("[TabExplorer] Session operation failed", error))
  return result
}

function sessionKey(raw) {
  if (typeof raw !== "string") return null
  try {
    const url = new URL(raw)
    if (!["http:", "https:", "file:"].includes(url.protocol)) return null
    url.hash = ""
    return url.href
  } catch {
    return null
  }
}

function missingTabs(saved, current) {
  const seen = new Set(current.flatMap(tab => [sessionKey(tab.url), sessionKey(tab.pendingUrl)]))
  return saved.filter(tab => {
    const key = sessionKey(tab?.url)
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

async function startupCandidate() {
  const { startupRestore } = await chrome.storage.session.get("startupRestore")
  if (startupRestore !== undefined) return startupRestore
  // Freeze the previous run before the first snapshot of this run overwrites it.
  const { lastKnownSession } = await chrome.storage.local.get("lastKnownSession")
  const candidate = Array.isArray(lastKnownSession) ? lastKnownSession : []
  await chrome.storage.session.set({ startupRestore: candidate })
  return candidate
}

function currentTabs() {
  return chrome.tabs.query({ windowType: "normal" }).then(tabs => tabs.filter(tab => !tab.incognito))
}

async function saveSnapshot() {
  const candidate = await startupCandidate()
  const tabs = await currentTabs()
  if (!tabs.length) return // Closing the final window must preserve its snapshot.
  const snapshot = tabs.map(tab => ({
    url: tab.pendingUrl || tab.url, active: tab.active, pinned: tab.pinned
  })).filter(tab => sessionKey(tab.url))
  if (candidate?.length) {
    // A tab seen during startup may be closed intentionally before the panel opens.
    const remaining = missingTabs(candidate, tabs)
    if (remaining.length !== candidate.length) {
      await chrome.storage.session.set({ startupRestore: remaining })
    }
  }
  await chrome.storage.local.set({ lastKnownSession: snapshot })
}

let saveTimer
function scheduleSnapshot() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => enqueue(saveSnapshot), 250)
}

chrome.runtime.onInstalled.addListener(() => enqueue(async () => {
  // Installing or updating during a running browser is not a new browser session.
  await chrome.storage.session.set({ startupRestore: null })
  await saveSnapshot()
}))
chrome.runtime.onStartup.addListener(() => enqueue(startupCandidate))
chrome.tabs.onCreated.addListener(scheduleSnapshot)
chrome.tabs.onUpdated.addListener((_id, change) => {
  if (change.url || change.pinned !== undefined || change.status === "complete") scheduleSnapshot()
})
chrome.tabs.onActivated.addListener(scheduleSnapshot)
chrome.tabs.onRemoved.addListener((_id, info) => {
  if (!info.isWindowClosing) scheduleSnapshot()
})
chrome.windows.onRemoved.addListener(scheduleSnapshot)

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.url !== chrome.runtime.getURL("sidepanel.html")) return
  if (message?.type !== "checkStartupRestore" && message?.type !== "restoreMissingTabs") return

  enqueue(async () => {
    if (message.type === "checkStartupRestore") {
      const candidate = await startupCandidate()
      if (candidate === null) return []
      const missing = missingTabs(candidate, await currentTabs())
      await chrome.storage.session.set({ startupRestore: null })
      scheduleSnapshot()
      return missing
    }

    // Tabs may have appeared while the user was reading the prompt.
    const missing = missingTabs(message.tabs, await currentTabs())
    for (const tab of missing) {
      await chrome.tabs.create({ url: tab.url, active: !!tab.active, pinned: !!tab.pinned })
    }
    return []
  }).then(reply, () => reply([]))
  return true
})

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== "save-tabs" || tab?.windowId == null) return
  const windowId = tab.windowId
  // Open synchronously within the keyboard gesture. The panel may still be mounting.
  Promise.all([chrome.sidePanel.open({ windowId }), chrome.tabs.query({ windowId })])
    .then(([, tabs]) => chrome.storage.session.set({
      [`saveTabsRequest:${windowId}`]: { id: crypto.randomUUID(), ...captureSaveTabs(tabs) }
    })).catch(error => console.error("[TabExplorer] Save shortcut failed", error))
})

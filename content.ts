import type { PlasmoCSConfig } from "plasmo"

export const config: PlasmoCSConfig = {
  matches: ["<all_urls>"],
  all_frames: false
}

// Guard against multiple executions in the same frame
if (!(window as any).__tabExplorerContentInitialized) {
  ;(window as any).__tabExplorerContentInitialized = true

  let activeDragPayload: {
    files: Array<{ name: string; type: string; size: number; base64: string }>
    dragId: string
    timestamp: number
  } | null = null

  function refreshFromStorage() {
    try {
      if (!chrome?.runtime?.id || !chrome?.storage?.local) return
      chrome.storage.local.get("__tabExplorerActiveDrag", (res) => {
        try {
          if (!chrome?.runtime?.id) return
          if (chrome.runtime.lastError) return
          activeDragPayload = res?.__tabExplorerActiveDrag || null
        } catch {}
      })
    } catch {}
  }

  function base64ToBlob(base64Data: string, defaultType = "application/octet-stream"): Blob {
    let mimeType = defaultType
    let b64 = base64Data

    if (base64Data.startsWith("data:")) {
      const commaIdx = base64Data.indexOf(",")
      if (commaIdx !== -1) {
        const header = base64Data.substring(5, commaIdx)
        const semicolonIdx = header.indexOf(";")
        mimeType = (semicolonIdx !== -1 ? header.substring(0, semicolonIdx) : header) || defaultType
        b64 = base64Data.substring(commaIdx + 1)
      }
    }

    b64 = b64.replace(/\s/g, "")

    try {
      const sliceSize = 1024 * 512
      const byteCharacters = atob(b64)
      const byteArrays: Uint8Array[] = []

      for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
        const slice = byteCharacters.slice(offset, offset + sliceSize)
        const byteNumbers = new Uint8Array(slice.length)
        for (let i = 0; i < slice.length; i++) {
          byteNumbers[i] = slice.charCodeAt(i)
        }
        byteArrays.push(byteNumbers)
      }

      return new Blob(byteArrays, { type: mimeType })
    } catch (err) {
      console.warn("[TabExplorer Content] base64ToBlob error:", err)
      return new Blob([], { type: mimeType })
    }
  }

  function isTabExplorerDrag(e: DragEvent): boolean {
    const types = Array.from(e.dataTransfer?.types || [])
    return types.includes("text/x-tabexplorer-file") || types.includes("application/x-tabexplorer-file-drag")
  }

  window.addEventListener(
    "dragenter",
    (e) => {
      if (isTabExplorerDrag(e)) {
        refreshFromStorage()
        e.preventDefault()
        if (e.dataTransfer) e.dataTransfer.dropEffect = "copy"
      }
    },
    true
  )

  window.addEventListener(
    "dragover",
    (e) => {
      if (isTabExplorerDrag(e)) {
        e.preventDefault()
        if (e.dataTransfer) e.dataTransfer.dropEffect = "copy"
      }
    },
    true
  )

  // Global drop listener
  window.addEventListener(
    "drop",
    (e) => {
      const transfer = e.dataTransfer
      if (!transfer || !isTabExplorerDrag(e)) return

      let marker: { dragId?: string; count?: number } = {}
      try { marker = JSON.parse(transfer.getData("text/x-tabexplorer-file")) || {} } catch {}
      const nativeFiles = Array.from(transfer.files)
      // Let the browser and the site's own drop handler complete a native file drop.
      if (nativeFiles.length && nativeFiles.length >= (marker.count || 1)) return

      e.preventDefault()
      e.stopImmediatePropagation()
      const target = e.composedPath().find(node => node instanceof Element) as Element | undefined
      if (!target || !marker.dragId) return
      const cached = activeDragPayload
      activeDragPayload = null

      const deliver = (payload: typeof cached) => {
        if (payload?.dragId === marker.dragId && payload.files.length >= nativeFiles.length && payload.files.length) {
          deliverFiles(payload.files, target, e)
        } else if (nativeFiles.length) {
          routeFiles(nativeFiles, target, e)
        }
      }

      if (cached?.dragId === marker.dragId && cached.files.length === marker.count) {
        deliver(cached)
      } else {
        // Read before the source clears this drag at dragend.
        chrome.storage.local.get("__tabExplorerActiveDrag").then(result => {
          const latest = result.__tabExplorerActiveDrag
          deliver(latest?.dragId === marker.dragId ? latest : cached)
        }, () => deliver(cached))
      }
    },
    true
  )

  function deliverFiles(
    fileRecords: Array<{ name: string; type: string; size: number; base64: string }>,
    target: Element,
    e: DragEvent
  ) {
    const files: File[] = []
    for (const item of fileRecords) {
      if (!item.base64) continue
      const blob = base64ToBlob(item.base64, item.type || "application/octet-stream")
      const file = new File([blob], item.name || "file", {
        type: item.type || blob.type || "application/octet-stream",
        lastModified: Date.now()
      })
      files.push(file)
    }

    if (files.length) routeFiles(files, target, e)
  }

  function routeFiles(files: File[], target: Element, event: DragEvent) {
    const dt = new DataTransfer()
    for (const file of files) dt.items.add(file)

    // Choose one recipient before dispatch. A site may process an event
    // without canceling it, so defaultPrevented cannot signal upload success.
    const control = target.closest("label")?.control
    const input = target instanceof HTMLInputElement && target.type === "file" ? target
      : control instanceof HTMLInputElement && control.type === "file" ? control
      : target.querySelector<HTMLInputElement>("input[type=file]:enabled")
    if (input) {
      if (input.disabled) return
      input.files = dt.files
      input.dispatchEvent(new Event("input", { bubbles: true, composed: true }))
      input.dispatchEvent(new Event("change", { bubbles: true }))
      return
    }

    const editor = target.closest("textarea, [contenteditable]:not([contenteditable=false])")
    if (editor) {
      editor.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, composed: true, clipboardData: dt }))
      return
    }

    target.dispatchEvent(new DragEvent("drop", {
      bubbles: true, cancelable: true, composed: true, dataTransfer: dt,
      clientX: event.clientX, clientY: event.clientY, screenX: event.screenX, screenY: event.screenY
    }))
  }
}

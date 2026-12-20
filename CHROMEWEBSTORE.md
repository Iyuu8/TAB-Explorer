# Chrome Web Store Listing — TAB Explorer

> Single Source of Truth for Chrome Web Store Developer Dashboard Metadata & Submission.
> Last Updated: 2026-09-25

---

## 1. Store Listing Information

### Extension Name [REQUIRED]
```text
TAB Explorer
```
*(Max 75 characters — matches package.json and manifest.json)*

### Short Description [REQUIRED]
```text
Organize tabs into workspaces, folders, and links in Chrome's side panel with fast search and session restore.
```
*(Max 132 characters — 112 characters used)*

### Detailed Description [REQUIRED]
```text
TAB Explorer turns your browser tabs into a structured, file-explorer-style workspace right inside Chrome's side panel.

Instead of a flat pile of bookmarks or overwhelming tab overload, TAB Explorer lets you organize your browsing into Workspaces, Folders, Subfolders, and Quick Links — using the exact same intuitive mental model as your operating system's file manager.

KEY FEATURES
- Workspaces: Separate projects, courses, work environments, and research topics into isolated workspaces.
- Nested Folder Trees: Create deep folder hierarchies with subfolders and customized colors.
- 1-Click Tab Saving: Save all currently open tabs into any folder instantly in Append or Replace mode.
- Fast Batch Tab Reopening: Reopen single links, whole folders, or entire workspaces in throttled batches to prevent browser freezing.
- Smart Session Restore: Automatically keeps track of your open tabs locally. If Chrome restarts or closes unexpectedly, restore your session in one click.
- Cross-Workspace Instant Search: Search across all folders and links simultaneously.
- Familiar File-Explorer Actions: Multi-select with Shift/Ctrl, native drag-and-drop reordering, right-click context menu, inline renaming, cut, copy, and paste.
- Starred Folders: Pin frequently used folders to the top of their level for rapid access.
- Smart Favicons: Auto-detects icons for major services (ChatGPT, Claude, Gemini, YouTube, Google Drive, Gmail, GitHub, Notion, etc.) with automatic Chrome favicon fallback.
- 50-Step Persistent Undo: Every folder deletion, rename, or organization step can be undone at any time.
- Backup & Migration: Export and import your entire workspace hierarchy as portable JSON files.

HOW TO USE IT
1. Click the TAB Explorer icon in your Chrome toolbar to open the side panel.
2. Click "Save Tabs" to bookmark your current browsing tabs into a folder.
3. Drag and drop folders or links to organize your workspace.
4. Click any folder or link to open it, or right-click to access rename, recolor, star, and delete tools.

PRIVACY & DATA SAFETY
TAB Explorer is built with a local-first, privacy-by-design architecture:
- 100% Local: All workspaces, links, and preferences are stored exclusively on your device in chrome.storage.local.
- No Cloud: No accounts, no servers, no analytics, no cookies, and no tracking telemetry.
- File drops: A content script inspects the drop target and delivers the files you drag to that website. Stored file contents live in the extension’s IndexedDB. Website icon requests may disclose a site domain to the icon provider.

SUPPORT & FEEDBACK
Open source under the MIT License. Report issues or request features at:
https://github.com/Iyuu8/TAB-Explorer/issues
```

### Category [REQUIRED]
```text
Productivity
```

### Single Purpose [REQUIRED]
```text
Organize browser tabs into structured workspaces, nested folders, and links docked within Chrome's side panel.
```

### Primary Language [REQUIRED]
```text
English
```

---

## 2. Store Graphics & Assets

All assets are generated at standard Chrome Web Store specifications and stored in `store-assets/`:

| Asset | Dimensions | Status | File Location | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Store Icon** [REQUIRED] | 128×128 PNG | ✅ Ready | `store-assets/icon-128.png` | CWS listing icon upload |
| **Screenshot 1** [REQUIRED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-1-overview.png` | Chrome browser overview & side panel in action |
| **Screenshot 2** [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-2-organization.png` | Workspaces, folder tree, and smart favicons |
| **Screenshot 3** [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-3-session-restore.png` | 1-Click tab saving & session restore modal |
| **Screenshot 4** [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-4-customization.png` | Cross-workspace search & local-first privacy |
| **Small Promo Tile** [RECOMMENDED] | 440×280 PNG | ✅ Ready | `store-assets/small-promo-tile-440x280.png` | Search results promo tile |
| **Marquee Promo Tile** [OPTIONAL] | 1400×560 PNG | ✅ Ready | `store-assets/marquee-promo-tile-1400x560.png` | Featured store banner |

---

## 3. Permissions Justifications

> **For submission form copy-paste:** The Chrome Web Store review team requires specific, plain-English reasons for every permission.

| Permission | Type | Justification for Chrome Web Store Reviewer |
| :--- | :--- | :--- |
| `tabs` | `permissions` | Required to query currently open tabs (URLs and titles) for the browser-tabs tray, save actions, and local session snapshots, and to open URLs when the user opens saved bookmarks or restores a previous browsing session. |
| `storage` | `permissions` | Required to persist user-created workspaces, folder structures, links, custom colors, undo/redo history, and local session snapshots locally on the user's computer via chrome.storage.local. |
| `sidePanel` | `permissions` | Required to display the TAB Explorer user interface docked inside Chrome's native side panel. |
| `favicon` | `permissions` | Required to display website favicon icons for saved tab links using Chrome's native internal `_favicon` cache API. |
| `<all_urls>` | `host_permissions` | Enables the file-drop content script on supported websites. The receiving website can read or upload the files the user drops. |
| `downloads` | `permissions` | Helps resolve local paths for downloaded files. |
| `unlimitedStorage` | `permissions` | Supports larger locally stored file collections. |
| `file:///*` | `host_permissions` | Required to open and access local files (such as local PDFs, HTML docs, or text files) saved by the user via their file path when 'Allow access to file URLs' is enabled. |

---

## 4. Privacy & Data Use Disclosures

In the Chrome Developer Dashboard under the **Privacy** tab:

### Data Collection Checklist
- **Does the extension collect user data?** `No`
- **Personally identifiable info:** Not collected
- **Health / Financial info:** Not collected
- **Authentication info:** Not collected
- **Personal communications:** Not collected
- **Location:** Not collected
- **Web history:** Not collected *(the tray and session restore use tab URLs locally; external favicon requests can include site domains)*
- **User activity:** Not collected
- **Website content:** Not collected

### Data Use Certification
- [x] We certify that data is **NOT** sold to third parties.
- [x] We certify that data is **NOT** used for purposes unrelated to the extension's core functionality.
- [x] We certify that data is **NOT** used for creditworthiness or lending purposes.

### Privacy Policy URL [REQUIRED]
```text
https://github.com/Iyuu8/TAB-Explorer/blob/master/PRIVACY.md
```
*(Or the raw link: `https://raw.githubusercontent.com/Iyuu8/TAB-Explorer/master/PRIVACY.md`)*

---

## 5. Developer & Distribution Settings

- **Publisher Name:** Benaziza Ayoub
- **Developer Contact Email:** `anesbenaziza19@gmail.com`
- **Support URL:** `https://github.com/Iyuu8/TAB-Explorer/issues`
- **Homepage URL:** `https://github.com/Iyuu8/TAB-Explorer`
- **Visibility:** Public
- **Pricing:** Free



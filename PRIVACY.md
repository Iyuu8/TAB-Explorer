# Privacy Policy for TAB Explorer

**Last Updated:** December 20, 2026

## 1. Overview and Core Philosophy

**TAB Explorer** ("we", "our", or "the extension") is developed by Benaziza Ayoub. TAB Explorer is designed with a strict **local-first, privacy-by-design** architecture. 

Your library lives in your browser profile. TAB Explorer has no account, cloud sync, or analytics service. The sections below explain when a website or icon provider receives data.

---

## 2. What Data We Handle and Why

TAB Explorer only interacts with data that is strictly necessary to provide its tab-organization and workspace-management features:

| Data Type | Purpose | How It Is Handled |
| :--- | :--- | :--- |
| **Tabs and workspaces** | Show open tabs and organize saved links, folders, and preferences. | Saved library metadata lives in `chrome.storage.local`. |
| **Files** | Preview, reopen, export, and drag files into websites. | Stored files and available local-file backups are blobs in the extension’s IndexedDB. Entries may include file names, types, sizes, and original paths. A path-only link may still depend on the original file. |
| **Undo history** | Restore recent changes to the library. | Snapshots of workspace metadata live in `chrome.storage.local`. A deleted file may remain available for undo. |
| **Session snapshots** | Offer to reopen missing tabs after browser startup. | The extension updates a local snapshot as tabs change. Session storage holds the startup comparison and whether it has been checked. |

---

## 3. Storage and Data Transmission

Files stay in extension storage until you use them. During an outgoing drag, the panel can prepare files in memory and temporarily stage a copy in local extension storage. The panel clears the staged payload when the drag ends normally.

## 4. File drops and network requests

- **File drops.** A content script runs in the top-level page on sites where Chrome permits the extension to run. It listens for a TAB Explorer file drag. When you drop, the browser can deliver the files directly. If needed, the script reads the matching drag payload, inspects the drop target, and delivers the files to a file input, editor, or drop zone. The receiving site can read the file names and contents and may upload them immediately under its own privacy policy.
- **Site icons.** The panel uses browser-provided icons, website icon URLs, and Google’s public favicon service. A Google favicon request includes the site domain. The icon provider receives the network request, including the requesting IP address.
- **Accounts and telemetry.** TAB Explorer does not operate a cloud library or send usage analytics to the developer.

## 5. Chrome permissions

| Permission | What it enables |
|---|---|
| `tabs` and `sidePanel` | Display, save, reopen, and restore tabs from the side panel. |
| `storage` and `unlimitedStorage` | Persist workspaces, undo history, session information, and larger local file collections. |
| `downloads` | Support local-file workflows, including looking up a downloaded file’s path. |
| `favicon` | Look up browser-provided website icons. |
| Host access to `<all_urls>` | Support file drops on the websites you choose. This accounts for Chrome’s broad site-access prompt. |
| Host access to `file:///*` | Access linked local files when you enable file URL access in the browser’s extension settings. |

---

## 6. User Control, Export, and Data Deletion

You maintain complete control over all data handled by TAB Explorer:

- **Edit and Delete:** You can delete or edit individual workspaces, folders, and links at any time within the side panel.
- **Backup and Export:** Export creates a JSON backup that can include stored file contents. Anyone you share that backup with can read the included files.
- **Import:** You can import previously exported JSON backups.
- **Reset All Data:** Reset clears the current workspace collection. Undo history and browser-session data are handled separately.
- **Extension Removal:** Uninstalling TAB Explorer from Chrome permanently removes all locally stored data from `chrome.storage.local`.

---

## 7. Compliance and Data Safety Disclosures

In accordance with the Google Chrome Web Store Developer Program Policies:
- We certify that user data is **never sold** to third parties.
- We certify that user data is **never used or transferred** for purposes unrelated to the extension's core functionality.
- We certify that user data is **never used or transferred** to determine creditworthiness or for lending purposes.

---

## 8. Changes to This Privacy Policy

If we ever make changes to this Privacy Policy (for example, if new features are added in future versions), we will update the "Last Updated" date at the top of this document and publish the revision in this repository.

---

## 9. Contact Us

If you have any questions, feedback, or concerns regarding this Privacy Policy or TAB Explorer's data practices, please contact:

- **Developer:** Benaziza Ayoub
- **Email:** [anesbenaziza19@gmail.com](mailto:anesbenaziza19@gmail.com)
- **GitHub Repository:** [https://github.com/Iyuu8/TAB-Explorer](https://github.com/Iyuu8/TAB-Explorer)
- **Issue Tracker:** [https://github.com/Iyuu8/TAB-Explorer/issues](https://github.com/Iyuu8/TAB-Explorer/issues)

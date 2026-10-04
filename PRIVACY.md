# Privacy Policy for TAB Explorer

**Last Updated:** September 24, 2026

## 1. Overview and Core Philosophy

**TAB Explorer** ("we", "our", or "the extension") is developed by Benaziza Ayoub. TAB Explorer is designed with a strict **local-first, privacy-by-design** architecture. 

Our fundamental principle is simple: **your browsing data belongs to you.** TAB Explorer does not collect, track, monetize, sell, or transmit your personal information or browsing history. Everything you organize inside TAB Explorer stays on your local machine.

---

## 2. What Data We Handle and Why

TAB Explorer only interacts with data that is strictly necessary to provide its tab-organization and workspace-management features:

| Data Type | Purpose | How It Is Handled |
| :--- | :--- | :--- |
| **Tab URLs and Titles** | Captured only when you explicitly click "Save Tabs" to bookmark your current browsing tabs into folders, or when taking automatic local snapshots for the session restoration feature. | Stored strictly locally in your browser's `chrome.storage.local`. Never transmitted to any external server. |
| **Workspaces, Folders, and Links** | User-created organization structures, folder names, custom folder colors, starred folder statuses, and custom link icons. | Stored strictly locally in `chrome.storage.local`. |
| **Undo / Redo History** | Stores recent user actions (up to 50 operations) so you can undo accidental deletions or renames. | Stored strictly locally in `chrome.storage.local`. |
| **Session Snapshots** | A list of open tab URLs kept locally so that if Chrome restarts unexpectedly, you can choose to restore your previous session. | Stored strictly locally in `chrome.storage.local`. Overwritten automatically as tabs change; deleted upon session restore or dismissal. |

---

## 3. Storage and Data Transmission

- **100% Local Storage:** All workspace data, tab links, folders, settings, and snapshots are stored locally on your device via Chrome's `chrome.storage.local` API.
- **No Cloud Servers:** We do not maintain any cloud databases, synchronization servers, or backend APIs.
- **No Analytics or Telemetry:** TAB Explorer does not contain Google Analytics, Mixpanel, Sentry, telemetry beacons, or tracking pixels.
- **No Account Required:** You do not need to register, log in, or provide an email address to use TAB Explorer.

---

## 4. Network Requests and Third-Party Services

TAB Explorer makes no background network requests, with one single exception for display icons:

- **Favicon Retrieval:** When displaying saved bookmarks in your side panel, TAB Explorer displays website icons (favicons).
  1. It first queries Chrome's internal cached icon API (`chrome-extension://[id]/_favicon/`).
  2. If an icon is not available locally, it loads a standard favicon image from Google's public favicon service (`https://www.google.com/s2/favicons?domain=...`).
  
  These favicon requests are standard `<img>` loads. They do **not** transmit any cookies, personal authentication tokens, or user-identifying data to Google or any other third party.

---

## 5. Chrome Permissions and Justifications

In compliance with Chrome Web Store developer policies, we only request the minimum permissions required for extension functionality:

- **`tabs`**: Used to read URLs and titles of open tabs when you click "Save Tabs", and to open URLs when you click on saved links or restore a session.
- **`storage`**: Used to save your workspaces, folders, links, and preferences locally in `chrome.storage.local`.
- **`sidePanel`**: Used to host the TAB Explorer interface inside Chrome's native side panel.
- **`favicon`**: Used to retrieve site icons from Chrome's internal browser cache.
- **`host_permissions` (`https://www.google.com/*`)**: Used solely to fetch public website favicon images from Google's S2 favicon service for saved links.
- **`host_permissions` (`file:///*`)**: Enables opening local files (such as PDFs, HTML docs, or text files) saved in your workspaces when "Allow access to file URLs" is granted in Chrome extension settings.

TAB Explorer does **not** inject content scripts into web pages, does **not** read page DOM or passwords, does **not** intercept network traffic, and does **not** request broad access to all websites.

---

## 6. User Control, Export, and Data Deletion

You maintain complete control over all data handled by TAB Explorer:

- **Edit and Delete:** You can delete or edit individual workspaces, folders, and links at any time within the side panel.
- **Backup and Export:** You can export all your workspaces, folders, and links into a portable JSON backup file at any time using the Export feature.
- **Import:** You can import previously exported JSON backups.
- **Reset All Data:** You can purge all stored extension data in one click via the Settings / Reset option.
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

# TAB Explorer

TAB Explorer is a Chrome extension that turns your browser tabs into a structured, file-explorer-style workspace. Instead of a flat pile of bookmarks, you organize saved tabs into Workspaces, Folders, and Links, using the same mental model as a file tree, then reopen any group with a single click.

TAB Explorer lives in Chrome's side panel, so it stays docked and accessible while you browse.

## Table of Contents

- Overview
- Features
- Getting Started
- Usage Guide
  - Workspaces
  - Folders and Links
  - Saving Current Tabs
  - Opening Tabs
  - Session Restore
  - Selecting Items
  - Drag and Drop
  - Context Menu
  - Editing Items
  - Starred Folders
  - Search
  - Cut, Copy and Paste
  - Undo
  - Full-Page View
  - Backup: Export, Import and Reset
- Keyboard Shortcuts
- Data and Privacy
- Permissions
- Limitations
- License

## Overview

Most tab managers think in terms of sessions: a temporary snapshot of what was open. TAB Explorer treats every saved tab as a permanent item with a title, a URL, a custom icon, and a place inside a folder. The mental model shifts from restoring a session to opening a project's folder.

If you have used a file explorer such as Windows Explorer or a code editor's file tree, you already know how to use TAB Explorer.

## Features

- Workspaces, folders, and nested folders for organizing tabs by project, course, or context
- Save current tabs into any folder in one click, in Append or Replace mode
- Reopen tabs individually, as a folder, as a multi-selection, or as an entire workspace, opened safely in batches so Chrome does not freeze
- Session restore that tracks open tabs in the background and offers to restore them if a browser restart leaves tabs missing
- Cross-workspace search that finds any folder or link regardless of which workspace it lives in
- File-explorer interactions: multi-select, drag and drop, right-click context menu, cut, copy, paste, and inline rename
- An edit modal for renaming items, recoloring folders, starring folders, and overriding link icons
- Starred folders that pin frequently used folders to the top of their level
- A scrollable workspace bar with mouse-wheel and scrollbar support
- Automatic icon detection for popular sites, including ChatGPT, Claude, Gemini, DeepSeek, Kimi, YouTube, the Google Workspace apps, Facebook, Instagram, LinkedIn, GitHub, Notion, X, Reddit, WhatsApp, Slack, and Figma, with a fallback to Chrome's favicon service or a domain-letter badge
- Undo for every action that changes data, with up to 50 steps kept in history
- Export, import, and reset for backing up and restoring data as a JSON file
- Full keyboard shortcut support
- Fully local storage: no account, no cloud sync, and no external server

## Getting Started

1. Click the TAB Explorer icon in the Chrome toolbar. The side panel opens and stays docked as you browse.
2. A default Personal workspace is created automatically.
3. Click Save Tabs in the toolbar to capture your currently open tabs into that workspace.
4. Create folders to organize tabs further.
5. Use New Workspace to separate unrelated contexts, such as a course, a client project, or personal browsing.

## Usage Guide

### Workspaces

Workspaces are the top-level containers, each with its own independent folder tree.

- The workspace switcher below the search bar shows all workspaces as a horizontally scrollable row of pills. Click a pill to switch to that workspace.
- The workspace header row shows the active workspace's name, plus New Link and New Folder buttons.
- Click the chevron on the workspace header to collapse or expand the current workspace's entire folder tree.
- Left-click the workspace header row to select it, so new items are created at the workspace root.
- Right-click a workspace pill or the header to open the context menu for renaming, editing, or deleting it.

### Folders and Links

- Folders can be nested arbitrarily deep, with nested content connected to its parent by a vertical guide line.
- Links represent saved tabs, each with a title, URL, and icon, either auto-detected or custom.
- Folder rows display a badge with the number of direct children.
- Click the chevron next to a folder to expand or collapse it.
- Long names are truncated with an ellipsis; hover over an item or open the edit modal to see the full value.

### Saving Current Tabs

Click Save Tabs in the toolbar, or press Ctrl or Cmd plus Shift plus S, to open the save modal:

1. Choose a target: the workspace root, an existing folder, or Create new folder.
2. Choose a mode:
   - Append adds the current tabs to the target, skipping any URLs already saved there.
   - Replace clears all existing links in the target first, then saves the current tabs.

Internal browser pages, such as chrome:// pages, are automatically ignored.

### Opening Tabs

Click Open Tabs in the toolbar, or use the Open action in the context menu:

- With nothing selected, all links in the active workspace are opened.
- With one item selected, that link is opened, or all links inside that folder if a folder is selected.
- With multiple items selected, exactly the selected items are opened, including folder contents.

Opening more than 20 tabs at once triggers a confirmation modal. Confirming opens them in batches of 20, spaced apart, to avoid freezing Chrome.

### Session Restore

TAB Explorer tracks your open tabs in the background. When you open the side panel, it checks whether any tabs from your last session are missing from the current browser window.

- If all previously open tabs are still open, no action is taken.
- If one or more tabs are missing, a modal asks whether to restore the previous session. Restoring reopens the saved tabs in new Chrome tabs. Dismissing clears the prompt without reopening anything.

### Selecting Items

TAB Explorer supports familiar file-explorer multi-selection:

| Action | Result |
|---|---|
| Left-click | Select a single item |
| Ctrl or Cmd plus click | Add or remove an item from the selection |
| Shift plus click | Select a contiguous range of visible items |
| Click empty space | Clear the selection |

Selection works across folders, links, and the workspace header row.

### Drag and Drop

Folders and links can be dragged onto any folder row or the workspace header row to move them there.

- Dragging an item that is part of the current multi-selection moves the whole selection.
- An indicator shows the number of items being moved during a multi-item drag.
- Dragging near the top or bottom edge of the list auto-scrolls the tree.
- A folder cannot be dropped into itself or into any of its own descendants.
- Drag and drop is available only within the active workspace's tree, not on cross-workspace search results.

### Context Menu

Right-click a workspace pill, workspace header, folder, or link to open the context menu:

| Action | Shortcut |
|---|---|
| Open | none |
| Rename | F2 |
| Edit (full modal) | none |
| Cut | Ctrl or Cmd plus X |
| Copy | Ctrl or Cmd plus C |
| Paste | Ctrl or Cmd plus V |
| New Folder | none |
| New Link | none |
| Delete | Delete or Backspace |

The menu repositions itself automatically so it is never cut off near the panel edges.

### Editing Items

The Edit action opens a modal tailored to the item type:

- Workspace: rename.
- Folder: rename, toggle starred, and change the folder's color from a palette or a hex value; the folder icon recolors to match.
- Link: rename, edit the URL, and set the icon by choosing a known-site preset, pasting a custom icon URL, or leaving it on Auto for automatic detection.

Press Enter to save; press Escape or click outside the modal to cancel.

### Starred Folders

Toggle a folder's star from the Edit modal. Starred folders display a filled star icon and sort above their unstarred siblings at the same nesting level. A starred nested folder stays inside its parent rather than moving to the top of the whole tree.

### Search

The search bar searches all workspaces at once, matching folder names, link titles, and link URLs. Results are shown as a flat list with a workspace and folder path shown beneath each item. Drag and drop is disabled on search results to prevent accidentally moving items across workspaces.

### Cut, Copy and Paste

- Cut marks the selection; the original items move to the paste target.
- Copy marks the selection; paste creates full duplicates, including all descendants of a copied folder.
- Paste places items into the selected folder, or the workspace root if nothing is selected.

Invalid moves, such as pasting a folder into itself or one of its own descendants, are skipped automatically.

### Undo

Every action that changes data, including create, rename, edit, delete, cut, paste, drag and drop, save tabs, import, and reset, can be undone with Ctrl or Cmd plus Z or the Undo button in the toolbar. Up to 50 steps are kept and persist across restarts of the side panel.

### Full-Page View

Click the expand button in the panel header to open TAB Explorer as a full browser tab for a more spacious view.

### Backup: Export, Import and Reset

Found in the footer status bar:

- Export downloads a JSON backup file containing all workspaces, folders, and links.
- Import restores data from a previously exported JSON file. Data is validated and normalized before being applied.
- Reset clears all current data and restores a fresh default workspace. This action can be undone unless the undo history is explicitly cleared afterward.

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| Ctrl or Cmd plus A | Select all visible items |
| Ctrl or Cmd plus C | Copy selected items |
| Ctrl or Cmd plus X | Cut selected items |
| Ctrl or Cmd plus V | Paste |
| Ctrl or Cmd plus Z | Undo |
| Ctrl or Cmd plus Shift plus S | Open the Save Tabs modal |
| F2 | Rename the selected item inline |
| Delete or Backspace | Delete selected items |
| Escape | Clear selection, or close a menu or modal |

Shortcuts are automatically ignored while typing inside a text input.

## Data and Privacy

TAB Explorer stores all data locally, using chrome.storage.local. There is no account, no cloud sync, and no external server.

| Data | Purpose |
|---|---|
| Workspace, folder, and link data | Your saved workspaces, folders, links, the active workspace, and expanded-folder state |
| Undo history | Up to 50 stored actions, kept separately so undo survives a panel restart |
| Last known session | A rolling snapshot of currently open tabs, used for session restore |

Stored data is versioned, so missing fields are safely filled in with defaults when the extension is updated, and existing data is never lost or corrupted by an update.

Your data never leaves your machine unless you explicitly use Export.

## Permissions

| Permission | Purpose |
|---|---|
| tabs | Read currently open tabs to save them, and open new tabs to restore or open saved links |
| storage | Persist workspaces, folders, links, undo history, and session snapshots locally |
| sidePanel | Render TAB Explorer's interface as a Chrome side panel |
| favicon | Access Chrome's internal favicon service for high-quality site icons |
| Host access to Google (`https://www.google.com/*`) | Fetch favicons and site icons via Google's favicon service for saved links |

TAB Explorer does not read page content, intercept network requests, track browsing history, or transmit any data anywhere.

## Limitations

- No cross-device sync. Data lives on the current machine; use Export and Import to move data between devices or profiles.
- Chrome (Manifest V3) only, with no dedicated Firefox build at this time.
- Session restore reopens tab URLs, not pinned, grouped, or window-layout state.

## License

This project is licensed under the MIT License.


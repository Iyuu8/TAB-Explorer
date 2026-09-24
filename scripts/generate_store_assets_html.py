import os
import subprocess
import base64

CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
OUTPUT_DIR = os.path.abspath("store-assets")
SCRIPTS_DIR = os.path.abspath("scripts")
os.makedirs(OUTPUT_DIR, exist_ok=True)

# Base64 logo
with open("assets/logo.png", "rb") as f:
    LOGO_B64 = "data:image/png;base64," + base64.b64encode(f.read()).decode("utf-8")

# Read actual CSS from core/sidepanel/sidepanel.css
with open("core/sidepanel/sidepanel.css", "r", encoding="utf-8") as f:
    BASE_SIDEPANEL_CSS = f.read()

# 2-Tone Folder SVG function exactly matching Tree.jsx
def folder_svg(color="#2B2B2B"):
    hex_clean = color.replace("#", "")
    if len(hex_clean) == 6:
        r = max(0, min(255, int(int(hex_clean[0:2], 16) * 0.837)))
        g = max(0, min(255, int(int(hex_clean[2:4], 16) * 0.837)))
        b = max(0, min(255, int(int(hex_clean[4:6], 16) * 0.837)))
        back = f"#{r:02x}{g:02x}{b:02x}"
    else:
        back = "#1e1e1e"
    
    return f'''<svg viewBox="0 0 16 13" class="folder-glyph" style="width:18px;height:15px;flex-shrink:0;">
      <path d="M0 2.4C0 1.4 0.8 0.6 1.8 0.6H6L7.4 2H14.2C15.2 2 16 2.8 16 3.8V10.6C16 11.6 15.2 12.4 14.2 12.4H1.8C0.8 12.4 0 11.6 0 10.6V2.4Z" fill="{back}"/>
      <path d="M0 4.2H16V10.6C16 11.6 15.2 12.4 14.2 12.4H1.8C0.8 12.4 0 11.6 0 10.6V4.2Z" fill="{color}"/>
    </svg>'''

# Real Vector Favicons
FAV_PYTORCH = '''<svg width="15" height="15" viewBox="0 0 24 24" style="flex-shrink:0;border-radius:2px;"><rect width="24" height="24" rx="4" fill="#EE4C2C"/><path d="M12 4.5a7.5 7.5 0 0 0-7.5 7.5c0 3.1 1.9 5.8 4.6 6.9l.9-1.9a5.5 5.5 0 0 1-3.5-5c0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5c0 2.2-1.3 4.1-3.2 4.9l.9 1.9c2.8-1.2 4.8-4 4.8-7.3a7.5 7.5 0 0 0-7.5-7.5zm1.5 2.5l-2 2h3l-1-2z" fill="#FFF"/></svg>'''
FAV_ARXIV = '''<svg width="15" height="15" viewBox="0 0 24 24" style="flex-shrink:0;border-radius:2px;"><rect width="24" height="24" rx="4" fill="#B31B1B"/><text x="12" y="16.5" font-size="13" font-weight="900" fill="#FFF" text-anchor="middle" font-family="Georgia, serif">a</text></svg>'''
FAV_COURSERA = '''<svg width="15" height="15" viewBox="0 0 24 24" style="flex-shrink:0;border-radius:2px;"><rect width="24" height="24" rx="4" fill="#0056D2"/><path d="M16.5 12A4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 0 1 4.5 4.5zm-4.5 2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" fill="#FFF"/></svg>'''
FAV_DRIVE = '''<svg width="15" height="15" viewBox="0 0 24 24" style="flex-shrink:0;border-radius:2px;"><path d="M8.2 2.7L2.4 12.8l3.4 5.9 5.8-10.1z" fill="#0066DA"/><path d="M15.8 2.7H8.2l5.8 10.1h7.6z" fill="#00AC47"/><path d="M21.6 12.8H6.4l3.4 5.9h15.2z" fill="#FFBA00"/></svg>'''
FAV_GITHUB = '''<svg width="15" height="15" viewBox="0 0 24 24" fill="#24292F" style="flex-shrink:0;border-radius:2px;"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>'''
FAV_REACT = '''<svg width="15" height="15" viewBox="0 0 24 24" style="flex-shrink:0;border-radius:2px;"><rect width="24" height="24" rx="4" fill="#20232A"/><ellipse cx="12" cy="12" rx="3.5" ry="9" fill="none" stroke="#61DAFB" stroke-width="1.3" transform="rotate(30 12 12)"/><ellipse cx="12" cy="12" rx="3.5" ry="9" fill="none" stroke="#61DAFB" stroke-width="1.3" transform="rotate(90 12 12)"/><ellipse cx="12" cy="12" rx="3.5" ry="9" fill="none" stroke="#61DAFB" stroke-width="1.3" transform="rotate(150 12 12)"/><circle cx="12" cy="12" r="1.5" fill="#61DAFB"/></svg>'''
FAV_MDN = '''<svg width="15" height="15" viewBox="0 0 24 24" style="flex-shrink:0;border-radius:2px;"><rect width="24" height="24" rx="4" fill="#000000"/><text x="12" y="15.5" font-size="9" font-weight="900" fill="#FFF" text-anchor="middle" font-family="monospace">MDN</text></svg>'''
FAV_CLAUDE = '''<svg width="15" height="15" viewBox="0 0 24 24" style="flex-shrink:0;border-radius:2px;"><rect width="24" height="24" rx="4" fill="#D97706"/><circle cx="12" cy="12" r="6" fill="#FFF"/><circle cx="12" cy="12" r="3" fill="#D97706"/></svg>'''
FAV_FIGMA = '''<svg width="15" height="15" viewBox="0 0 24 24" style="flex-shrink:0;border-radius:2px;"><rect width="24" height="24" rx="4" fill="#1E1E1E"/><path d="M8 5a3 3 0 0 1 3 3v2H8a3 3 0 0 1 0-6z" fill="#F24E1E"/><path d="M13 5h3a3 3 0 0 1 0 6h-3V5z" fill="#FF7262"/><path d="M13 10h3a3 3 0 0 1 0 6h-3v-6z" fill="#1ABCFE"/><path d="M8 10h3v4a3 3 0 0 1-3 3 3 3 0 0 1-3-3 3 3 0 0 1 3-4z" fill="#0ACF83"/><path d="M8 16a3 3 0 0 0 3 3v-3H8z" fill="#A259FF"/></svg>'''

# Real Lucide Icons
ICON_SAVE = '''<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>'''
ICON_FOLDER_OPEN = '''<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 14 1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h3.93a2 2 0 0 1 1.66.9l.82 1.2a2 2 0 0 0 1.66.9H18a2 2 0 0 1 2 2v2"/></svg>'''
ICON_LAYERS = '''<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>'''
ICON_UNDO = '''<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>'''
ICON_LINK2 = '''<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><line x1="8" x2="16" y1="12" y2="12"/></svg>'''
ICON_FOLDER_PLUS = '''<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10v6"/><path d="M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>'''
ICON_CHEVRON_RIGHT = '''<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#2B2B2B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>'''
ICON_CHEVRON_DOWN = '''<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#2B2B2B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>'''
ICON_STAR = '''<svg viewBox="0 0 24 24" width="13" height="13" fill="#00054B" stroke="#00054B" stroke-width="1.8"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'''
ICON_STAR_OUTLINE = '''<svg viewBox="0 0 24 24" width="13" height="13" fill="transparent" stroke="#00054B" stroke-width="1.8"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'''
ICON_X = '''<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#a9384a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'''
ICON_SEARCH = '''<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#EAF4FA" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>'''

def build_sidepanel_html(active_folder_selected=False, search_query="", show_context_menu=False):
    guide_css = """
    .tree-guide-line {
      position: relative;
    }
    .tree-guide-line::before {
      content: "";
      position: absolute;
      top: 0;
      bottom: 6px;
      left: 20px;
      width: 1px;
      background: #7EBCE6;
    }
    """

    search_val = search_query if search_query else ""
    search_placeholder = "search for folders and links across workspaces" if not search_query else ""

    if search_query:
        tree_body = f"""
        <!-- Search Results (Flat list matching Tree.jsx) -->
        <div class="row" style="padding-left:12px;">
          <button class="chevron-btn">{ICON_CHEVRON_RIGHT}</button>
          <div class="row-content">
            {folder_svg("#7a3b2e")}
            <span class="row-label">Machine Learning <span class="search-path">Research</span></span>
          </div>
          <span class="folder-actions">
            <button class="star-btn">{ICON_STAR}</button>
            <span class="badge">4</span>
          </span>
        </div>

        <div class="row" style="padding-left:31px;">
          <div class="row-content">
            {FAV_PYTORCH}
            <span class="row-label link-label">PyTorch Documentation & Guides <span class="search-path">Machine Learning</span></span>
          </div>
        </div>

        <div class="row" style="padding-left:31px;">
          <div class="row-content">
            {FAV_ARXIV}
            <span class="row-label link-label">arXiv CS.LG Recent Research Papers <span class="search-path">Machine Learning</span></span>
          </div>
        </div>

        <div class="row" style="padding-left:31px;">
          <div class="row-content">
            {FAV_COURSERA}
            <span class="row-label link-label">Deep Learning Specialization <span class="search-path">Machine Learning</span></span>
          </div>
        </div>

        <div class="row" style="padding-left:31px;">
          <div class="row-content">
            {FAV_DRIVE}
            <span class="row-label link-label">Google Drive Datasets & Notebooks <span class="search-path">Machine Learning</span></span>
          </div>
        </div>
        """
    else:
        sel_class = " row-selected" if active_folder_selected else ""
        tree_body = f"""
        <!-- Folder 1: Neural Networks (Expanded) -->
        <div class="row{sel_class}" style="padding-left:12px;">
          <button class="chevron-btn">{ICON_CHEVRON_DOWN}</button>
          <div class="row-content">
            {folder_svg("#7a3b2e")}
            <span class="row-label">Neural Networks</span>
          </div>
          <span class="folder-actions">
            <button class="star-btn">{ICON_STAR}</button>
            <span class="badge">4</span>
          </span>
        </div>

        <!-- Indented Children with Guide Line -->
        <div class="tree-guide-line">
          <div class="row" style="padding-left:43px;">
            <div class="row-content">
              {FAV_PYTORCH}
              <span class="row-label link-label">PyTorch Documentation & Guides</span>
            </div>
            <button class="row-delete">{ICON_X}</button>
          </div>
          <div class="row" style="padding-left:43px;">
            <div class="row-content">
              {FAV_ARXIV}
              <span class="row-label link-label">arXiv:2305.18290 [cs.LG] - Research Paper</span>
            </div>
            <button class="row-delete">{ICON_X}</button>
          </div>
          <div class="row" style="padding-left:43px;">
            <div class="row-content">
              {FAV_COURSERA}
              <span class="row-label link-label">Deep Learning Specialization - Coursera</span>
            </div>
            <button class="row-delete">{ICON_X}</button>
          </div>
          <div class="row" style="padding-left:43px;">
            <div class="row-content">
              {FAV_DRIVE}
              <span class="row-label link-label">Google Colab - Transformer Training</span>
            </div>
            <button class="row-delete">{ICON_X}</button>
          </div>
        </div>

        <!-- Folder 2: Web Architecture (Collapsed) -->
        <div class="row" style="padding-left:12px;margin-top:2px;">
          <button class="chevron-btn">{ICON_CHEVRON_RIGHT}</button>
          <div class="row-content">
            {folder_svg("#1f3a63")}
            <span class="row-label">Web Architecture</span>
          </div>
          <span class="folder-actions">
            <button class="star-btn">{ICON_STAR_OUTLINE}</button>
            <span class="badge">3</span>
          </span>
        </div>

        <!-- Folder 3: Design System (Collapsed) -->
        <div class="row" style="padding-left:12px;margin-top:2px;">
          <button class="chevron-btn">{ICON_CHEVRON_RIGHT}</button>
          <div class="row-content">
            {folder_svg("#5a3b7a")}
            <span class="row-label">Design & UI Resources</span>
          </div>
          <span class="folder-actions">
            <button class="star-btn">{ICON_STAR_OUTLINE}</button>
            <span class="badge">5</span>
          </span>
        </div>
        """

    ctx_menu_html = ""
    if show_context_menu:
        ctx_menu_html = """
        <div class="ctx-menu" style="top:285px;left:130px;position:absolute;box-shadow:0 12px 28px rgba(0,30,60,0.24);border-radius:8px;background:#fff;border:1px solid #7EBCE6;padding:5px;width:190px;z-index:999;">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;font-size:12px;color:#2080FF;background:#E1F0FA;font-weight:600;border-radius:4px;">
            <span>Open in new tabs</span><span style="font-size:11px;color:#7EBCE6;">↵</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;font-size:12px;color:#3A3A3A;border-radius:4px;">
            <span>Rename</span><span style="font-size:11px;color:#8F9AA0;">F2</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;font-size:12px;color:#3A3A3A;border-radius:4px;">
            <span>Change Color</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;font-size:12px;color:#3A3A3A;border-radius:4px;">
            <span>Star Folder</span><span style="font-size:11px;color:#8F9AA0;">★</span>
          </div>
          <div style="height:1px;background:#E2E8F0;margin:4px 0;"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;font-size:12px;color:#3A3A3A;border-radius:4px;">
            <span>Cut</span><span style="font-size:11px;color:#8F9AA0;">Ctrl+X</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;font-size:12px;color:#3A3A3A;border-radius:4px;">
            <span>Copy</span><span style="font-size:11px;color:#8F9AA0;">Ctrl+C</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;font-size:12px;color:#DC2626;border-radius:4px;">
            <span>Delete</span><span style="font-size:11px;color:#F87171;">Del</span>
          </div>
        </div>
        """

    return f"""
    <style>
      {guide_css}
    </style>
    <div class="panel-root" style="height:100%;position:relative;">
      <!-- Header -->
      <header class="header">
        <div class="brand">
          <img src="{LOGO_B64}" alt="" class="brand-logo" />
          <span class="brand-title">TAB <b>Explorer</b></span>
        </div>
      </header>

      <!-- Toolbar matching Toolbar.jsx -->
      <div class="toolbar">
        <button class="tool-btn tool-primary">
          {ICON_SAVE}
          <span>save tabs</span>
        </button>
        <button class="tool-btn">
          {ICON_FOLDER_OPEN}
          <span>open tabs</span>
        </button>
        <button class="tool-btn">
          {ICON_LAYERS}
          <span>new workspace</span>
        </button>
        <button class="tool-btn">
          {ICON_UNDO}
          <span>undo</span>
        </button>
      </div>

      <!-- SearchBar matching SearchBar.jsx -->
      <div class="search-wrap">
        <button type="button" class="search-button">
          {ICON_SEARCH}
        </button>
        <input class="search-input" value="{search_val}" placeholder="{search_placeholder}" readonly />
      </div>

      <!-- WorkspaceSwitcher matching WorkspaceSwitcher.jsx -->
      <div class="section-label">Workspaces</div>
      <div class="ws-row">
        <button class="ws-pill ws-pill-active">
          <span class="ws-dot" style="background:#004165;"></span>
          Research & AI
        </button>
        <button class="ws-pill">
          <span class="ws-dot" style="background:#1f3a63;"></span>
          Web Architecture
        </button>
        <button class="ws-pill">
          <span class="ws-dot" style="background:#5a3b7a;"></span>
          Design System
        </button>
      </div>

      <!-- Workspace Header -->
      <div class="ws-header">
        <div class="ws-header-title">
          <button class="chevron-btn">{ICON_CHEVRON_DOWN}</button>
          <span>Research & AI Workspace</span>
        </div>
        <div class="ws-header-actions">
          <button title="New link">{ICON_LINK2}</button>
          <button title="New folder">{ICON_FOLDER_PLUS}</button>
        </div>
      </div>

      <!-- Tree Content -->
      <div class="tree">
        {tree_body}
      </div>

      <!-- Context Menu Overlay -->
      {ctx_menu_html}

      <!-- Status Bar -->
      <footer class="status-bar">
        <span>3 Active workspaces</span>
        <span class="backup-actions">
          <button>Export</button>
          <button>Import</button>
          <button>Reset</button>
        </span>
      </footer>
    </div>
    """

def render_html_to_png(html_content, output_png, width=1280, height=800):
    tmp_html = os.path.join(SCRIPTS_DIR, "temp_render.html")
    with open(tmp_html, "w", encoding="utf-8") as f:
        f.write(html_content)

    html_url = "file:///" + tmp_html.replace("\\", "/")
    cmd = [
        CHROME_PATH,
        "--headless=new",
        "--disable-gpu",
        f"--screenshot={output_png}",
        f"--window-size={width},{height}",
        "--hide-scrollbars",
        html_url
    ]
    subprocess.run(cmd, check=True)
    if os.path.exists(tmp_html):
        os.remove(tmp_html)
    print(f"Generated: {output_png} ({width}x{height})")


# ==============================================================================
# 1. SCREENSHOT 1: Browser Overview
# ==============================================================================
def make_screenshot_1():
    sidepanel = build_sidepanel_html()
    html = f"""<!DOCTYPE html>
    <html>
    <head>
    <meta charset="utf-8">
    <style>
      {BASE_SIDEPANEL_CSS}
      * {{ box-sizing: border-box; }}
      body {{
        margin: 0;
        padding: 24px 44px;
        width: 1280px;
        height: 800px;
        background: linear-gradient(135deg, #E6F0FA 0%, #D0E2F4 100%);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }}
      .hero-header {{
        margin-bottom: 16px;
      }}
      .hero-title {{
        font-size: 30px;
        font-weight: 800;
        color: #154D8A;
        letter-spacing: -0.5px;
        margin: 0 0 4px 0;
      }}
      .hero-sub {{
        font-size: 15px;
        color: #4A5568;
        margin: 0;
      }}
      /* Chrome Browser Window Container */
      .browser-window {{
        flex: 1;
        background: #FFFFFF;
        border-radius: 12px;
        box-shadow: 0 20px 48px rgba(10, 35, 65, 0.18);
        border: 1px solid #CBD5E1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }}
      /* Chrome Tab Bar */
      .chrome-tabbar {{
        height: 40px;
        background: #E2E8F0;
        display: flex;
        align-items: center;
        padding: 0 12px;
        border-bottom: 1px solid #CBD5E1;
      }}
      .dots {{ display: flex; gap: 7px; margin-right: 14px; }}
      .dot {{ width: 11px; height: 11px; border-radius: 50%; }}
      .dot-r {{ background: #EF4444; }}
      .dot-y {{ background: #F59E0B; }}
      .dot-g {{ background: #10B981; }}
      .tab-group {{ display: flex; align-items: flex-end; height: 100%; gap: 4px; }}
      .c-tab {{
        height: 33px;
        padding: 0 14px;
        border-radius: 8px 8px 0 0;
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        color: #64748B;
        background: transparent;
      }}
      .c-tab.active {{
        background: #FFFFFF;
        color: #1E293B;
        font-weight: 600;
        box-shadow: 0 -1px 4px rgba(0,0,0,0.05);
      }}
      .c-tab-close {{ font-size: 11px; color: #94A3B8; margin-left: 6px; }}
      /* Chrome Address Bar */
      .chrome-urlbar {{
        height: 40px;
        background: #FFFFFF;
        display: flex;
        align-items: center;
        padding: 0 16px;
        gap: 12px;
        border-bottom: 1px solid #E2E8F0;
      }}
      .nav-btn {{ color: #94A3B8; font-size: 15px; cursor: pointer; }}
      .url-input {{
        flex: 1;
        height: 28px;
        background: #F1F5F9;
        border-radius: 14px;
        display: flex;
        align-items: center;
        padding: 0 14px;
        font-size: 12px;
        color: #334155;
        gap: 8px;
      }}
      .panel-badge {{
        display: flex;
        align-items: center;
        gap: 6px;
        background: #2080FF;
        color: #FFFFFF;
        font-size: 11px;
        font-weight: 700;
        padding: 5px 12px;
        border-radius: 6px;
      }}
      /* Browser Main Body */
      .browser-body {{
        flex: 1;
        display: flex;
        overflow: hidden;
        min-height: 0;
      }}
      .webpage {{
        flex: 1;
        background: #FAFCFE;
        padding: 32px 40px;
        overflow: hidden;
      }}
      .course-badge {{
        display: inline-block;
        background: #E0E7FF;
        color: #3730A3;
        font-size: 11px;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 20px;
        margin-bottom: 12px;
      }}
      .page-title {{
        font-size: 26px;
        font-weight: 800;
        color: #0F172A;
        margin-bottom: 8px;
      }}
      .page-sub {{
        font-size: 14px;
        color: #475569;
        margin-bottom: 22px;
        line-height: 1.5;
      }}
      .doc-line {{
        height: 10px;
        background: #E2E8F0;
        border-radius: 4px;
        margin-bottom: 10px;
      }}
      .code-snippet {{
        background: #0F172A;
        color: #E2E8F0;
        border-radius: 8px;
        padding: 16px 20px;
        font-family: Consolas, Monaco, monospace;
        font-size: 12.5px;
        line-height: 1.6;
        margin-top: 20px;
      }}
      /* Docked Sidepanel */
      .sidepanel-dock {{
        width: 380px;
        height: 100%;
        border-left: 1px solid #CBD5E1;
        background: var(--panel-bg);
        overflow: hidden;
      }}
    </style>
    </head>
    <body>
      <div class="hero-header">
        <h1 class="hero-title">TAB Explorer</h1>
        <p class="hero-sub">Organize tabs into workspaces, folders, and links in Chrome's side panel</p>
      </div>

      <div class="browser-window">
        <!-- Chrome Tabbar -->
        <div class="chrome-tabbar">
          <div class="dots">
            <div class="dot dot-r"></div>
            <div class="dot dot-y"></div>
            <div class="dot dot-g"></div>
          </div>
          <div class="tab-group">
            <div class="c-tab active">
              {FAV_COURSERA}
              <span>Deep Learning Specialization</span>
              <span class="c-tab-close">×</span>
            </div>
            <div class="c-tab">
              {FAV_ARXIV}
              <span>arXiv:2305.18290 [cs.LG]</span>
            </div>
            <div class="c-tab">
              {FAV_GITHUB}
              <span>GitHub - TabExplorer</span>
            </div>
          </div>
        </div>

        <!-- Chrome Address Bar -->
        <div class="chrome-urlbar">
          <span class="nav-btn">←</span>
          <span class="nav-btn">→</span>
          <span class="nav-btn">↻</span>
          <div class="url-input">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            https://www.coursera.org/specializations/deep-learning
          </div>
          <div class="panel-badge">
            <img src="{LOGO_B64}" width="16" height="16" style="vertical-align:middle;filter:brightness(1.8);" />
            Side Panel Active
          </div>
        </div>

        <!-- Body: Left Webpage + Right Docked Panel -->
        <div class="browser-body">
          <div class="webpage">
            <div class="course-badge">DEEP LEARNING & NEURAL NETWORKS</div>
            <div class="page-title">Transformer Architectures & Attention</div>
            <div class="page-sub">Master Multi-Head Self-Attention, Positional Encoding, and Feed-Forward Neural Networks with PyTorch.</div>
            
            <div class="doc-line" style="width: 90%;"></div>
            <div class="doc-line" style="width: 96%;"></div>
            <div class="doc-line" style="width: 75%;"></div>
            <div class="doc-line" style="width: 85%;"></div>
            <div class="doc-line" style="width: 60%;"></div>

            <div class="code-snippet">
              <span style="color:#F472B6;">import</span> torch<br>
              <span style="color:#F472B6;">import</span> torch.nn <span style="color:#F472B6;">as</span> nn<br><br>
              <span style="color:#60A5FA;">class</span> <span style="color:#FBBF24;">TransformerEncoder</span>(nn.Module):<br>
              &nbsp;&nbsp;<span style="color:#F472B6;">def</span> <span style="color:#60A5FA;">__init__</span>(self, d_model=512, nhead=8):<br>
              &nbsp;&nbsp;&nbsp;&nbsp;super().__init__()<br>
              &nbsp;&nbsp;&nbsp;&nbsp;self.attn = nn.MultiheadAttention(d_model, nhead)
            </div>
          </div>

          <div class="sidepanel-dock">
            {sidepanel}
          </div>
        </div>
      </div>
    </body>
    </html>"""
    render_html_to_png(html, os.path.join(OUTPUT_DIR, "screenshot-1-overview.png"))


# ==============================================================================
# 2. SCREENSHOT 2: Organization & Feature Cards
# ==============================================================================
def make_screenshot_2():
    sidepanel = build_sidepanel_html(active_folder_selected=True, show_context_menu=True)
    html = f"""<!DOCTYPE html>
    <html>
    <head>
    <meta charset="utf-8">
    <style>
      {BASE_SIDEPANEL_CSS}
      * {{ box-sizing: border-box; }}
      body {{
        margin: 0;
        padding: 24px 44px;
        width: 1280px;
        height: 800px;
        background: linear-gradient(135deg, #E6F0FA 0%, #D0E2F4 100%);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }}
      .hero-header {{
        margin-bottom: 20px;
      }}
      .hero-title {{
        font-size: 30px;
        font-weight: 800;
        color: #154D8A;
        letter-spacing: -0.5px;
        margin: 0 0 4px 0;
      }}
      .hero-sub {{
        font-size: 15px;
        color: #4A5568;
        margin: 0;
      }}
      .main-grid {{
        flex: 1;
        display: grid;
        grid-template-columns: 390px 1fr;
        gap: 36px;
        min-height: 0;
      }}
      .sidepanel-card {{
        height: 670px;
        background: var(--panel-bg);
        border-radius: 12px;
        overflow: hidden;
        box-shadow: 0 16px 36px rgba(10, 35, 65, 0.16);
        border: 1px solid #CBD5E1;
      }}
      .features-col {{
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 20px;
      }}
      .feature-card {{
        background: #FFFFFF;
        border: 1px solid #CBD5E1;
        border-radius: 12px;
        padding: 24px 28px;
        box-shadow: 0 8px 20px rgba(10, 35, 65, 0.06);
        border-left: 5px solid #2080FF;
      }}
      .fc-title {{
        font-size: 19px;
        font-weight: 700;
        color: #0F172A;
        margin-bottom: 8px;
        display: flex;
        align-items: center;
        gap: 12px;
      }}
      .fc-desc {{
        font-size: 14.5px;
        color: #475569;
        line-height: 1.55;
      }}
    </style>
    </head>
    <body>
      <div class="hero-header">
        <h1 class="hero-title">Structured Like a File Explorer</h1>
        <p class="hero-sub">Organize tabs into Workspaces, Folders, Subfolders, and Quick Links</p>
      </div>

      <div class="main-grid">
        <div class="sidepanel-card">
          {sidepanel}
        </div>

        <div class="features-col">
          <div class="feature-card">
            <div class="fc-title">
              {folder_svg("#2080FF")}
              Multi-Level Workspaces & Folders
            </div>
            <div class="fc-desc">
              Organize hundreds of open tabs into dedicated workspaces. Nest folders to any depth with custom color badges, star favorites, and clean visual hierarchy.
            </div>
          </div>

          <div class="feature-card">
            <div class="fc-title">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2080FF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/></svg>
              Drag-and-Drop & Context Menus
            </div>
            <div class="fc-desc">
              Reorder tabs and folders effortlessly. Right-click any folder or link to batch open in new tabs, rename with F2, recolor, star, cut, copy, or delete.
            </div>
          </div>

          <div class="feature-card">
            <div class="fc-title">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2080FF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
              Smart Favicons & Visual Glyphs
            </div>
            <div class="fc-desc">
              Automatic high-resolution icon detection for popular platforms (YouTube, GitHub, Coursera, PyTorch, arXiv, Google Drive, React, Claude) with Chrome fallback.
            </div>
          </div>
        </div>
      </div>
    </body>
    </html>"""
    render_html_to_png(html, os.path.join(OUTPUT_DIR, "screenshot-2-organization.png"))


# ==============================================================================
# 3. SCREENSHOT 3: Session Restore & Safe Batching
# ==============================================================================
def make_screenshot_3():
    html = f"""<!DOCTYPE html>
    <html>
    <head>
    <meta charset="utf-8">
    <style>
      * {{ box-sizing: border-box; }}
      body {{
        margin: 0;
        padding: 32px 48px;
        width: 1280px;
        height: 800px;
        background: linear-gradient(135deg, #E6F0FA 0%, #D0E2F4 100%);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }}
      .hero-header {{
        margin-bottom: 24px;
      }}
      .hero-title {{
        font-size: 30px;
        font-weight: 800;
        color: #154D8A;
        letter-spacing: -0.5px;
        margin: 0 0 4px 0;
      }}
      .hero-sub {{
        font-size: 15px;
        color: #4A5568;
        margin: 0;
      }}
      /* Modal Showcase Card */
      .modal-card {{
        width: 960px;
        margin: 0 auto;
        background: #FFFFFF;
        border-radius: 14px;
        box-shadow: 0 20px 48px rgba(10, 35, 65, 0.16);
        border: 1px solid #CBD5E1;
        overflow: hidden;
      }}
      .m-header {{
        padding: 20px 32px;
        background: #F8FAFC;
        border-bottom: 1px solid #E2E8F0;
        display: flex;
        align-items: center;
        gap: 16px;
      }}
      .m-title {{
        font-size: 21px;
        font-weight: 700;
        color: #0F172A;
      }}
      .m-body {{
        padding: 26px 32px;
      }}
      .m-sub {{
        font-size: 15px;
        color: #475569;
        margin-bottom: 18px;
      }}
      .tabs-list {{
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 10px;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }}
      .tab-item {{
        background: #FFFFFF;
        border: 1px solid #E2E8F0;
        border-radius: 8px;
        padding: 10px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }}
      .tab-left {{
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 14px;
        font-weight: 600;
        color: #1E293B;
      }}
      .tab-domain {{
        font-size: 12px;
        color: #64748B;
        background: #F1F5F9;
        padding: 4px 10px;
        border-radius: 12px;
        font-weight: 500;
      }}
      .m-footer {{
        padding: 18px 32px;
        background: #FFFFFF;
        border-top: 1px solid #E2E8F0;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }}
      .badge-safety {{
        display: flex;
        align-items: center;
        gap: 8px;
        background: #ECFDF5;
        border: 1px solid #A7F3D0;
        color: #065F46;
        padding: 6px 14px;
        border-radius: 20px;
        font-size: 12.5px;
        font-weight: 600;
      }}
      .btn-group {{ display: flex; gap: 12px; }}
      .btn {{
        padding: 10px 22px;
        border-radius: 8px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        border: none;
      }}
      .btn-sec {{ background: #F1F5F9; color: #475569; border: 1px solid #CBD5E1; }}
      .btn-pri {{ background: #2080FF; color: #FFFFFF; }}
      /* Bottom Info Cards */
      .bottom-cards {{
        width: 960px;
        margin: 24px auto 0;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 24px;
      }}
      .info-card {{
        background: #FFFFFF;
        border-radius: 10px;
        padding: 20px 24px;
        border: 1px solid #CBD5E1;
        box-shadow: 0 4px 12px rgba(0,0,0,0.04);
      }}
      .info-title {{
        font-size: 16px;
        font-weight: 700;
        color: #0F172A;
        margin-bottom: 6px;
        display: flex;
        align-items: center;
        gap: 8px;
      }}
      .info-desc {{
        font-size: 13.5px;
        color: #475569;
        line-height: 1.5;
      }}
    </style>
    </head>
    <body>
      <div class="hero-header">
        <h1 class="hero-title">1-Click Tab Saving & Session Restore</h1>
        <p class="hero-sub">Never lose research tabs again — restore past sessions or save tab batches safely</p>
      </div>

      <div class="modal-card">
        <div class="m-header">
          <img src="{LOGO_B64}" width="40" height="40" />
          <div class="m-title">Restore Previous Session?</div>
        </div>

        <div class="m-body">
          <div class="m-sub">TAB Explorer detected an earlier browsing session with <strong>5 research tabs</strong>. Would you like to restore them?</div>
          <div class="tabs-list">
            <div class="tab-item">
              <div class="tab-left">{FAV_COURSERA} <span>Deep Learning Specialization - Coursera</span></div>
              <span class="tab-domain">coursera.org</span>
            </div>
            <div class="tab-item">
              <div class="tab-left">{FAV_ARXIV} <span>arXiv:2305.18290v2 [cs.LG] - Research Paper</span></div>
              <span class="tab-domain">arxiv.org</span>
            </div>
            <div class="tab-item">
              <div class="tab-left">{FAV_PYTORCH} <span>PyTorch Official Documentation & Tutorials</span></div>
              <span class="tab-domain">pytorch.org</span>
            </div>
            <div class="tab-item">
              <div class="tab-left">{FAV_DRIVE} <span>Google Colab - Transformer Training Notebook</span></div>
              <span class="tab-domain">colab.research.google.com</span>
            </div>
            <div class="tab-item">
              <div class="tab-left">{FAV_GITHUB} <span>GitHub - Production Repository</span></div>
              <span class="tab-domain">github.com</span>
            </div>
          </div>
        </div>

        <div class="m-footer">
          <div class="badge-safety">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
            Safely throttled in batches of 20 to prevent Chrome freezing
          </div>
          <div class="btn-group">
            <button class="btn btn-sec">Dismiss</button>
            <button class="btn btn-pri">Restore Tabs</button>
          </div>
        </div>
      </div>

      <div class="bottom-cards">
        <div class="info-card">
          <div class="info-title">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2080FF" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
            Batch Safety Throttling
          </div>
          <div class="info-desc">
            Restoring large sets of tabs automatically paces tab creation in smooth batches to eliminate CPU spikes and browser lag.
          </div>
        </div>

        <div class="info-card">
          <div class="info-title">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2080FF" stroke-width="2.5"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
            50-Step Persistent History
          </div>
          <div class="info-desc">
            Undo folder renames, deletions, and moves with standard Ctrl+Z, remembered safely across restarts.
          </div>
        </div>
      </div>
    </body>
    </html>"""
    render_html_to_png(html, os.path.join(OUTPUT_DIR, "screenshot-3-session-restore.png"))


# ==============================================================================
# 4. SCREENSHOT 4: Search & 100% Privacy
# ==============================================================================
def make_screenshot_4():
    sidepanel_search = build_sidepanel_html(search_query="machine learning")
    html = f"""<!DOCTYPE html>
    <html>
    <head>
    <meta charset="utf-8">
    <style>
      {BASE_SIDEPANEL_CSS}
      * {{ box-sizing: border-box; }}
      body {{
        margin: 0;
        padding: 24px 44px;
        width: 1280px;
        height: 800px;
        background: linear-gradient(135deg, #E6F0FA 0%, #D0E2F4 100%);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }}
      .hero-header {{
        margin-bottom: 20px;
      }}
      .hero-title {{
        font-size: 30px;
        font-weight: 800;
        color: #154D8A;
        letter-spacing: -0.5px;
        margin: 0 0 4px 0;
      }}
      .hero-sub {{
        font-size: 15px;
        color: #4A5568;
        margin: 0;
      }}
      .main-grid {{
        flex: 1;
        display: grid;
        grid-template-columns: 390px 1fr;
        gap: 36px;
        min-height: 0;
      }}
      .sidepanel-card {{
        height: 670px;
        background: var(--panel-bg);
        border-radius: 12px;
        overflow: hidden;
        box-shadow: 0 16px 36px rgba(10, 35, 65, 0.16);
        border: 1px solid #CBD5E1;
      }}
      .priv-col {{
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 16px;
      }}
      .priv-card {{
        background: #FFFFFF;
        border: 1px solid #CBD5E1;
        border-radius: 12px;
        padding: 18px 24px;
        box-shadow: 0 6px 16px rgba(10, 35, 65, 0.05);
        border-left: 5px solid #2080FF;
      }}
      .pc-title {{
        font-size: 18px;
        font-weight: 700;
        color: #0F172A;
        margin-bottom: 6px;
        display: flex;
        align-items: center;
        gap: 10px;
      }}
      .pc-desc {{
        font-size: 14px;
        color: #475569;
        line-height: 1.5;
      }}
    </style>
    </head>
    <body>
      <div class="hero-header">
        <h1 class="hero-title">Cross-Workspace Search & 100% Privacy</h1>
        <p class="hero-sub">Instantly find saved links across all workspaces. Everything is saved locally on your device.</p>
      </div>

      <div class="main-grid">
        <div class="sidepanel-card">
          {sidepanel_search}
        </div>

        <div class="priv-col">
          <div class="priv-card">
            <div class="pc-title">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2080FF" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              100% Local Storage
            </div>
            <div class="pc-desc">
              All links, folders, and workspaces stay in chrome.storage.local on your device. No data is ever transmitted to external cloud servers.
            </div>
          </div>

          <div class="priv-card">
            <div class="pc-title">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2080FF" stroke-width="2.2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              Zero Telemetry & Tracking
            </div>
            <div class="pc-desc">
              No Google Analytics, no tracking cookies, and no background beacons. Your browsing habits remain completely private.
            </div>
          </div>

          <div class="priv-card">
            <div class="pc-title">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2080FF" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              One-Click Backup & JSON Export
            </div>
            <div class="pc-desc">
              Export and import your entire workspace hierarchy as portable JSON files anytime you want to back up or migrate.
            </div>
          </div>

          <div class="priv-card">
            <div class="pc-title">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2080FF" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><path d="m14 9-6 6"/><path d="M8 9h6v6"/></svg>
              Instant Offline Access
            </div>
            <div class="pc-desc">
              Access, search, and manage your full tab library even when completely disconnected from the internet.
            </div>
          </div>
        </div>
      </div>
    </body>
    </html>"""
    render_html_to_png(html, os.path.join(OUTPUT_DIR, "screenshot-4-customization.png"))


# ==============================================================================
# 5. SMALL PROMO TILE (440x280)
# ==============================================================================
def make_small_promo_tile():
    html = f"""<!DOCTYPE html>
    <html>
    <head>
    <meta charset="utf-8">
    <style>
      * {{ box-sizing: border-box; margin: 0; padding: 0; -webkit-font-smoothing: antialiased; }}
      body {{
        background: linear-gradient(135deg, #1A56A0 0%, #0B2545 100%);
        width: 440px;
        height: 280px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        text-align: center;
      }}
      .logo-img {{ width: 84px; height: 84px; object-fit: contain; margin-bottom: 12px; filter: drop-shadow(0 6px 14px rgba(0,0,0,0.3)); }}
      .title {{ font-size: 27px; font-weight: 800; color: #FFFFFF; letter-spacing: -0.3px; }}
      .sub {{ font-size: 13.5px; color: #BFDBFE; margin-top: 5px; margin-bottom: 16px; }}
      .badge {{
        background: #2080FF;
        color: #FFFFFF;
        font-size: 11px;
        font-weight: 700;
        padding: 6px 16px;
        border-radius: 20px;
        letter-spacing: 0.5px;
        box-shadow: 0 4px 14px rgba(0,0,0,0.25);
      }}
    </style>
    </head>
    <body>
      <img src="{LOGO_B64}" class="logo-img" />
      <div class="title">TAB Explorer</div>
      <div class="sub">Structured Tab Workspace in Your Side Panel</div>
      <div class="badge">100% LOCAL & PRIVATE</div>
    </body>
    </html>"""
    render_html_to_png(html, os.path.join(OUTPUT_DIR, "small-promo-tile-440x280.png"), width=440, height=280)


# ==============================================================================
# 6. MARQUEE PROMO TILE (1400x560)
# ==============================================================================
def make_marquee_promo_tile():
    sidepanel = build_sidepanel_html()
    html = f"""<!DOCTYPE html>
    <html>
    <head>
    <meta charset="utf-8">
    <style>
      {BASE_SIDEPANEL_CSS}
      * {{ box-sizing: border-box; margin: 0; padding: 0; -webkit-font-smoothing: antialiased; }}
      body {{
        background: linear-gradient(135deg, #164882 0%, #091C36 100%);
        width: 1400px;
        height: 560px;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 30px 80px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      }}
      .left-content {{
        display: flex;
        flex-direction: column;
        justify-content: center;
        max-width: 760px;
      }}
      .brand-row {{
        display: flex;
        align-items: center;
        gap: 20px;
        margin-bottom: 14px;
      }}
      .marquee-logo {{ width: 80px; height: 80px; object-fit: contain; filter: drop-shadow(0 8px 18px rgba(0,0,0,0.3)); }}
      .marquee-title {{ font-size: 48px; font-weight: 800; color: #FFFFFF; letter-spacing: -0.5px; }}
      .marquee-sub {{ font-size: 21px; color: #BFDBFE; margin-bottom: 30px; line-height: 1.4; }}
      .pills-grid {{
        display: grid;
        grid-template-columns: repeat(2, 320px);
        gap: 14px;
      }}
      .pill {{
        background: rgba(255, 255, 255, 0.12);
        border: 1px solid rgba(255, 255, 255, 0.22);
        color: #FFFFFF;
        border-radius: 10px;
        padding: 12px 18px;
        font-size: 14.5px;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 10px;
      }}
      .right-card {{
        width: 370px;
        height: 500px;
        border-radius: 14px;
        overflow: hidden;
        box-shadow: 0 22px 50px rgba(0, 0, 0, 0.42);
        border: 1px solid rgba(255, 255, 255, 0.25);
        background: var(--panel-bg);
      }}
    </style>
    </head>
    <body>
      <div class="left-content">
        <div class="brand-row">
          <img src="{LOGO_B64}" class="marquee-logo" />
          <div class="marquee-title">TAB Explorer</div>
        </div>
        <div class="marquee-sub">File-Explorer Style Tab Management in Chrome's Side Panel</div>

        <div class="pills-grid">
          <div class="pill">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#60A5FA" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
            Workspaces & Nested Folders
          </div>
          <div class="pill">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#60A5FA" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
            1-Click Tab Saving
          </div>
          <div class="pill">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#60A5FA" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
            Session Restore & Recovery
          </div>
          <div class="pill">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#60A5FA" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
            100% Local Storage (No Cloud)
          </div>
        </div>
      </div>

      <div class="right-card">
        {sidepanel}
      </div>
    </body>
    </html>"""
    render_html_to_png(html, os.path.join(OUTPUT_DIR, "marquee-promo-tile-1400x560.png"), width=1400, height=560)


if __name__ == "__main__":
    print("Generating 1-to-1 store assets using Chrome Headless...")
    make_screenshot_1()
    make_screenshot_2()
    make_screenshot_3()
    make_screenshot_4()
    make_small_promo_tile()
    make_marquee_promo_tile()
    print("All store assets successfully created!")

"""
Store Asset Generator Entry Point
Delegates directly to generate_store_assets_html.py for 1-to-1 pixel-perfect Chrome Web Store assets.
"""
import subprocess
import sys
import os

if __name__ == "__main__":
    script_path = os.path.join(os.path.dirname(__file__), "generate_store_assets_html.py")
    result = subprocess.run([sys.executable, script_path])
    sys.exit(result.returncode)

"""
Production Packager for TAB Explorer Chrome Web Store Release
Creates standard, clean ZIP archives ready for upload to the Chrome Developer Dashboard.
"""
import os
import zipfile
import json

def package():
    source_dir = os.path.abspath("build/chrome-mv3-prod")
    manifest_path = os.path.join(source_dir, "manifest.json")
    
    if not os.path.exists(manifest_path):
        raise FileNotFoundError(f"Missing production manifest at {manifest_path}. Run build first.")
        
    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest = json.load(f)
        
    version = manifest.get("version", "1.0.0")
    build_dir = os.path.abspath("build")
    
    zip_names = [
        f"tab-explorer-v{version}.zip",
        "chrome-mv3-prod.zip"
    ]
    
    for zip_name in zip_names:
        zip_path = os.path.join(build_dir, zip_name)
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zipf:
            for root, dirs, files in os.walk(source_dir):
                for file in files:
                    file_path = os.path.join(root, file)
                    arcname = os.path.relpath(file_path, source_dir)
                    zipf.write(file_path, arcname)
        print(f"Created: {zip_path} ({os.path.getsize(zip_path):,} bytes)")

if __name__ == "__main__":
    package()

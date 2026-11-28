import glob
import json
import os
import shutil

APP_DATA = os.environ.get("APPDATA") or os.path.expanduser("~")
MUBU_DATA_DIR = os.environ.get("MUBU_DATA_DIR") or os.path.join(
    APP_DATA, "Mubu", "mubu_app_data", "mubu_data"
)
CACHE_DIR = os.path.join(MUBU_DATA_DIR, "caches")
BACKUP_DIR = os.path.join(MUBU_DATA_DIR, "backup")
STORAGE_DIR = os.path.join(MUBU_DATA_DIR, ".storage")
WORKSPACE_DIR = os.environ.get("SUIJI_WORKSPACE_DIR") or os.path.join(APP_DATA, "mubu-next")
MEDIA_DIR = os.path.join(WORKSPACE_DIR, "media")
TARGET_WORKSPACE = os.path.join(WORKSPACE_DIR, "mubu-next-workspace.json")

# Reuse ldb/log reader from import-local-mubu.py
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from importlib import import_module
mubu_mod = import_module("import-local-mubu")


def build_cache_index() -> dict:
    """Map base filename (e.g. 0d9604ac-...-14617012.jpg) -> best local cached file path."""
    index = {}
    if not os.path.isdir(CACHE_DIR):
        return index
    for root, _, files in os.walk(CACHE_DIR):
        for fn in files:
            full = os.path.join(root, fn)
            # Strip trailing .q_... resize suffix to get base image filename
            base = fn.split(".q_")[0]
            is_orig = ".q_" not in fn
            prev = index.get(base)
            if prev is None:
                index[base] = (full, is_orig, os.path.getsize(full))
            else:
                # Prefer original full-res, otherwise largest file
                if (is_orig and not prev[1]) or (is_orig == prev[1] and os.path.getsize(full) > prev[2]):
                    index[base] = (full, is_orig, os.path.getsize(full))
    return {k: v[0] for k, v in index.items()}


def extract_node_images(raw_nodes, out_map: dict):
    if not isinstance(raw_nodes, list):
        return
    for n in raw_nodes:
        if not isinstance(n, dict):
            continue
        nid = str(n.get("id") or "")
        imgs = n.get("images")
        if nid and isinstance(imgs, list) and imgs:
            uris = []
            for im in imgs:
                if isinstance(im, dict) and im.get("uri"):
                    uris.append(str(im["uri"]))
            if uris:
                out_map[f"mubu-{nid}"] = uris
        extract_node_images(n.get("children"), out_map)


def main():
    os.makedirs(MEDIA_DIR, exist_ok=True)
    cache_index = build_cache_index()
    print(f"Cached image files indexed: {len(cache_index)}")

    # Gather node_id -> [uri, ...] from both rxdb-2-documents and backup JSONs
    node_img_uris = {}

    if os.path.isdir(BACKUP_DIR):
        for doc_id in os.listdir(BACKUP_DIR):
            dp = os.path.join(BACKUP_DIR, doc_id)
            if not os.path.isdir(dp):
                continue
            jfiles = glob.glob(os.path.join(dp, "*.json"))
            if not jfiles:
                continue
            latest_file = max(jfiles, key=os.path.getmtime)
            try:
                parsed = json.loads(open(latest_file, "r", encoding="utf-8").read())
                extract_node_images(parsed.get("nodes"), node_img_uris)
            except Exception:
                pass

    raw_docs = mubu_mod.load_latest_docs(
        os.path.join(STORAGE_DIR, "mubu_desktop_app_x64-rxdb-2-documents"), id_field="_id"
    )
    for _, doc_obj in raw_docs.items():
        c_str = doc_obj.get("|c")
        if isinstance(c_str, str):
            try:
                c_obj = json.loads(c_str)
                extract_node_images(c_obj.get("nodes"), node_img_uris)
            except Exception:
                pass

    print(f"Nodes with Mubu images found: {len(node_img_uris)}")

    if not os.path.exists(TARGET_WORKSPACE):
        print("Workspace JSON not found!")
        return

    shutil.copy2(TARGET_WORKSPACE, TARGET_WORKSPACE + ".pre-img.bak")
    ws = json.loads(open(TARGET_WORKSPACE, "r", encoding="utf-8").read())

    copied_count = 0
    patched_nodes = 0
    missing_cache = 0

    def resolve_uri(uri: str):
        nonlocal copied_count, missing_cache
        base = os.path.basename(uri)
        src = cache_index.get(base)
        if not src:
            missing_cache += 1
            return None
        dst = os.path.join(MEDIA_DIR, base)
        if not os.path.exists(dst):
            shutil.copy2(src, dst)
            copied_count += 1
        return "file:///" + dst.replace("\\", "/")

    def patch_tree(nodes):
        nonlocal patched_nodes
        for n in nodes:
            nid = n.get("id")
            if nid in node_img_uris:
                urls = [u for u in (resolve_uri(uri) for uri in node_img_uris[nid]) if u]
                if urls:
                    n["image"] = urls[0]
                    if len(urls) > 1:
                        n["images"] = urls
                    patched_nodes += 1
            if n.get("children"):
                patch_tree(n["children"])

    for doc in ws.get("documents", []):
        if doc.get("nodes"):
            patch_tree(doc["nodes"])

    tmp = TARGET_WORKSPACE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(ws, f, ensure_ascii=False, indent=2)
    os.replace(tmp, TARGET_WORKSPACE)

    print(
        f"IMAGE_IMPORT_OK: copied_files={copied_count}, patched_nodes={patched_nodes}, uncached_cloud_only={missing_cache}"
    )


if __name__ == "__main__":
    main()

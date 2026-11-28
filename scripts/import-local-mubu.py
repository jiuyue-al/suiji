import glob
import html
import json
import os
import shutil
import struct
import time

APP_DATA = os.environ.get("APPDATA") or os.path.expanduser("~")
MUBU_DATA_DIR = os.environ.get("MUBU_DATA_DIR") or os.path.join(
    APP_DATA, "Mubu", "mubu_app_data", "mubu_data"
)
STORAGE_DIR = os.path.join(MUBU_DATA_DIR, ".storage")
BACKUP_DIR = os.path.join(MUBU_DATA_DIR, "backup")
TARGET_WORKSPACE = os.environ.get("SUIJI_WORKSPACE") or os.path.join(
    APP_DATA, "mubu-next", "mubu-next-workspace.json"
)


def snappy_decompress(data: bytes) -> bytes:
    i = 0
    n = len(data)
    ulen = 0
    shift = 0
    while i < n:
        b = data[i]
        i += 1
        ulen |= (b & 0x7F) << shift
        if not (b & 0x80):
            break
        shift += 7
    out = bytearray()
    while i < n:
        tag = data[i]
        i += 1
        ttype = tag & 3
        if ttype == 0:
            l = tag >> 2
            if l < 60:
                length = l + 1
            else:
                extra = l - 59
                length = int.from_bytes(data[i : i + extra], "little") + 1
                i += extra
            out.extend(data[i : i + length])
            i += length
        elif ttype == 1:
            length = ((tag >> 2) & 7) + 4
            offset = ((tag & 0xE0) << 3) | data[i]
            i += 1
            for _ in range(length):
                out.append(out[-offset])
        elif ttype == 2:
            length = (tag >> 2) + 1
            offset = int.from_bytes(data[i : i + 2], "little")
            i += 2
            for _ in range(length):
                out.append(out[-offset])
        elif ttype == 3:
            length = (tag >> 2) + 1
            offset = int.from_bytes(data[i : i + 4], "little")
            i += 4
            for _ in range(length):
                out.append(out[-offset])
    return bytes(out)


def read_varint(buf: bytes, pos: int):
    val = 0
    shift = 0
    while pos < len(buf):
        b = buf[pos]
        pos += 1
        val |= (b & 0x7F) << shift
        if not (b & 0x80):
            break
        shift += 7
    return val, pos


def read_ldb(path: str):
    data = open(path, "rb").read()
    if len(data) < 48:
        return []

    def decode_block(off: int, sz: int) -> bytes:
        raw = data[off : off + sz]
        return snappy_decompress(raw) if data[off + sz] == 1 else raw

    def iter_entries(blk: bytes):
        if len(blk) < 4:
            return
        num_restarts = struct.unpack("<I", blk[-4:])[0]
        limit = len(blk) - 4 - num_restarts * 4
        pos = 0
        last_key = b""
        while pos < limit:
            shared, pos = read_varint(blk, pos)
            non_shared, pos = read_varint(blk, pos)
            vlen, pos = read_varint(blk, pos)
            key = last_key[:shared] + blk[pos : pos + non_shared]
            pos += non_shared
            val = blk[pos : pos + vlen]
            pos += vlen
            last_key = key
            yield key, val

    footer = data[-48:]
    _, p = read_varint(footer, 0)
    _, p = read_varint(footer, p)
    idx_off, p = read_varint(footer, p)
    idx_size, _ = read_varint(footer, p)
    res = []
    for _, hb in iter_entries(decode_block(idx_off, idx_size)):
        boff, p2 = read_varint(hb, 0)
        bsize, _ = read_varint(hb, p2)
        for k, v in iter_entries(decode_block(boff, bsize)):
            res.append((k, v))
    return res


def read_log(path: str):
    data = open(path, "rb").read()
    batches = []
    pos = 0
    block_size = 32768
    cur = bytearray()
    while pos + 7 <= len(data):
        rem = block_size - (pos % block_size)
        if rem < 7:
            pos += rem
            continue
        _, length, rtype = struct.unpack("<IHB", data[pos : pos + 7])
        pos += 7
        if rtype == 0 or pos + length > len(data):
            pos += max(0, rem - 7)
            continue
        chunk = data[pos : pos + length]
        pos += length
        if rtype == 1:
            batches.append(chunk)
        elif rtype == 2:
            cur = bytearray(chunk)
        elif rtype == 3:
            cur.extend(chunk)
        elif rtype == 4:
            cur.extend(chunk)
            batches.append(bytes(cur))
            cur = bytearray()

    kv = []
    for batch in batches:
        if len(batch) < 12:
            continue
        p = 12
        while p < len(batch):
            kind = batch[p]
            p += 1
            if kind == 1:
                klen, p = read_varint(batch, p)
                k = batch[p : p + klen]
                p += klen
                vlen, p = read_varint(batch, p)
                v = batch[p : p + vlen]
                p += vlen
                kv.append((k, v))
            elif kind == 0:
                klen, p = read_varint(batch, p)
                p += klen
            else:
                break
    return kv


def rev_num(obj: dict) -> int:
    rev = str(obj.get("_rev", "0"))
    try:
        return int(rev.split("-")[0])
    except Exception:
        return 0


def load_latest_docs(collection_dir: str, id_field: str = "_id"):
    latest = {}
    files = sorted(glob.glob(os.path.join(collection_dir, "*.ldb"))) + sorted(
        glob.glob(os.path.join(collection_dir, "*.log"))
    )
    for f in files:
        pairs = read_ldb(f) if f.endswith(".ldb") else read_log(f)
        for _, v in pairs:
            if not v.startswith(b"{"):
                continue
            try:
                obj = json.loads(v.decode("utf-8"))
            except Exception:
                continue
            if not isinstance(obj, dict) or "_id" not in obj:
                continue
            if str(obj["_id"]).startswith("_design"):
                continue
            key = obj.get(id_field) or obj.get("_id")
            if not key:
                continue
            prev = latest.get(key)
            if prev is None or rev_num(obj) >= rev_num(prev):
                latest[key] = obj
    return latest


def render_rich_text(val) -> str:
    if val is None:
        return ""
    if isinstance(val, str):
        return val
    if isinstance(val, list):
        parts = []
        for seg in val:
            if isinstance(seg, str):
                parts.append(html.escape(seg))
            elif isinstance(seg, dict):
                txt = seg.get("text") or seg.get("insert") or ""
                if not isinstance(txt, str):
                    continue
                t = html.escape(txt)
                # Handle Mubu rich-text segment styles
                style = seg.get("style") or seg.get("attributes") or {}
                if isinstance(style, dict):
                    if style.get("bold") or style.get("b"):
                        t = f"<b>{t}</b>"
                    if style.get("italic") or style.get("i"):
                        t = f"<i>{t}</i>"
                    if style.get("underline") or style.get("u"):
                        t = f"<u>{t}</u>"
                    if style.get("strikethrough") or style.get("strike"):
                        t = f"<s>{t}</s>"
                    if style.get("code"):
                        t = f"<code>{t}</code>"
                    if style.get("color"):
                        t = f'<span style="color:{html.escape(str(style["color"]))}">{t}</span>'
                    if style.get("background") or style.get("bgColor"):
                        t = f"<mark>{t}</mark>"
                parts.append(t)
        return "".join(parts)
    return str(val)


def convert_mubu_node(raw: dict, now_ms: int) -> dict:
    nid = str(raw.get("id") or f"mb-{now_ms}")
    mod = int(raw.get("modified") or now_ms)
    content = render_rich_text(raw.get("text"))
    note_raw = raw.get("note")
    note = render_rich_text(note_raw) if note_raw else None
    if note:
        # Strip simple span tags from note
        note = note.replace("<span>", "").replace("</span>", "").strip() or None

    task_status = raw.get("taskStatus")
    completed = bool(task_status == 2 or raw.get("finish") or raw.get("completed"))
    heading = raw.get("heading")
    if heading not in (1, 2, 3):
        heading = 0

    children = [
        convert_mubu_node(c, now_ms)
        for c in (raw.get("children") or [])
        if isinstance(c, dict)
    ]

    node = {
        "id": f"mubu-{nid}",
        "content": content,
        "children": children,
        "createdAt": mod,
        "updatedAt": mod,
    }
    if note:
        node["note"] = note
    if completed:
        node["completed"] = True
    if heading:
        node["heading"] = heading
    if raw.get("collapsed"):
        node["collapsed"] = True
    return node


def main():
    now_ms = int(time.time() * 1000)

    raw_folders = load_latest_docs(
        os.path.join(STORAGE_DIR, "mubu_desktop_app_x64-rxdb-2-folders"), id_field="id"
    )
    raw_metas = load_latest_docs(
        os.path.join(STORAGE_DIR, "mubu_desktop_app_x64-rxdb-2-document_meta"), id_field="_id"
    )
    raw_docs = load_latest_docs(
        os.path.join(STORAGE_DIR, "mubu_desktop_app_x64-rxdb-2-documents"), id_field="_id"
    )

    # Also read latest backup JSON per document ID
    backup_docs = {}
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
                if isinstance(parsed, dict) and isinstance(parsed.get("nodes"), list):
                    backup_docs[doc_id] = parsed
            except Exception:
                pass

    # Build folders (skip deleted or Daily Notes system folder if empty)
    folders = []
    valid_folder_ids = set()
    for fid, fobj in raw_folders.items():
        if fobj.get("_deleted") or fobj.get("|e", 0) != 0:
            continue
        name = str(fobj.get("|o") or "").strip()
        if not name or name == "Daily Notes":
            continue
        parent = fobj.get("|h")
        parent_id = None if (not parent or parent == "0") else f"mubu-folder-{parent}"
        mapped_id = f"mubu-folder-{fid}"
        valid_folder_ids.add(mapped_id)
        folders.append(
            {
                "id": mapped_id,
                "name": name,
                "parentId": parent_id,
                "createdAt": int(fobj.get("|d") or fobj.get("|t") or now_ms),
            }
        )

    # Normalize broken parentIds to root
    for f in folders:
        if f["parentId"] and f["parentId"] not in valid_folder_ids:
            f["parentId"] = None

    # Build documents
    imported_docs = []
    docs_with_content = 0
    docs_meta_only = 0

    for doc_id, meta in raw_metas.items():
        if meta.get("_deleted"):
            continue
        # In Mubu meta, |f or |p or |c != 0 can indicate trash/deleted; check |f (recycle bin)
        is_deleted = bool(meta.get("|f", 0) != 0 or meta.get("|p", 0) != 0)
        if is_deleted:
            continue

        title = str(meta.get("|n") or "无标题文档").strip()
        raw_fid = meta.get("|h")
        folder_id = f"mubu-folder-{raw_fid}" if (raw_fid and raw_fid != "0" and f"mubu-folder-{raw_fid}" in valid_folder_ids) else None
        created_at = int(meta.get("|e") or now_ms)
        updated_at = int(meta.get("|z") or meta.get("|m") or created_at)
        starred = bool(meta.get("|w", 0) != 0)

        # Get content from rxdb-2-documents first, fallback to backup
        nodes_raw = None
        if doc_id in raw_docs:
            c_str = raw_docs[doc_id].get("|c")
            if isinstance(c_str, str):
                try:
                    c_obj = json.loads(c_str)
                    if isinstance(c_obj, dict) and isinstance(c_obj.get("nodes"), list):
                        nodes_raw = c_obj["nodes"]
                except Exception:
                    pass
        if (not nodes_raw) and doc_id in backup_docs:
            nodes_raw = backup_docs[doc_id].get("nodes")

        if nodes_raw:
            nodes = [convert_mubu_node(n, now_ms) for n in nodes_raw if isinstance(n, dict)]
            docs_with_content += 1
        else:
            # Skip cloud-only docs that have never been opened/cached locally?
            # Actually keep them with a clear placeholder note ONLY if user wants, or better:
            # Keep them so folder structure matches Mubu 100%, with a hint node!
            docs_meta_only += 1
            nodes = [
                {
                    "id": f"mubu-empty-{doc_id}",
                    "content": "",
                    "note": "（原幕布该文档尚未在本地离线缓存正文，可在原幕布打开一次或导出 OPML 后导入）",
                    "children": [],
                    "createdAt": created_at,
                    "updatedAt": updated_at,
                }
            ]

        imported_docs.append(
            {
                "id": f"mubu-doc-{doc_id}",
                "title": title,
                "folderId": folder_id,
                "starred": starred,
                "nodes": nodes if nodes else [
                    {
                        "id": f"mubu-empty-{doc_id}",
                        "content": "",
                        "children": [],
                        "createdAt": created_at,
                        "updatedAt": updated_at,
                    }
                ],
                "createdAt": created_at,
                "updatedAt": updated_at,
            }
        )

    # Load existing mubu-next workspace and back it up
    if os.path.exists(TARGET_WORKSPACE):
        shutil.copy2(TARGET_WORKSPACE, TARGET_WORKSPACE + ".bak")
        ws = json.loads(open(TARGET_WORKSPACE, "r", encoding="utf-8").read())
    else:
        os.makedirs(os.path.dirname(TARGET_WORKSPACE), exist_ok=True)
        ws = {
            "version": 1,
            "folders": [],
            "documents": [],
            "activeDocumentId": None,
            "theme": "light",
            "viewMode": "outline",
            "mindMapLayout": "logic-right",
            "mindMapTheme": "ocean",
        }

    # Merge without duplicating previously migrated mubu items
    existing_folders = [f for f in ws.get("folders", []) if not str(f.get("id", "")).startswith("mubu-folder-")]
    existing_docs = [d for d in ws.get("documents", []) if not str(d.get("id", "")).startswith("mubu-doc-")]

    ws["folders"] = folders + existing_folders
    ws["documents"] = sorted(imported_docs, key=lambda d: d["updatedAt"], reverse=True) + existing_docs
    if not ws.get("activeDocumentId") and ws["documents"]:
        ws["activeDocumentId"] = ws["documents"][0]["id"]

    tmp_path = TARGET_WORKSPACE + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(ws, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, TARGET_WORKSPACE)

    print(f"MIGRATION_OK: folders={len(folders)}, total_docs={len(imported_docs)}, with_full_content={docs_with_content}, cloud_only_meta={docs_meta_only}")


if __name__ == "__main__":
    main()

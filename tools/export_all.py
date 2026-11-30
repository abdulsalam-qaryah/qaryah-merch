#!/usr/bin/env python3
"""
تصدير كامل لبيانات «متابعة المنسقين – القرية» من Supabase (للتسليم لقسم IT).

يصدّر:
  - جدول docs كامل (كل المجموعات) بصيغة JSON، وملف CSV لكل مجموعة (يفتح بالعربي في Excel).
  - جدولي admins و admin_usernames.
  - قائمة حسابات الدخول (بدون كلمات المرور؛ Supabase ما يسمح بتصديرها أصلاً).
  - كل الصور من bucket «photos» بنفس المسارات.
  - manifest.json فيه الأعداد وبصمة SHA-256 لكل ملف، ثم يضغط الكل في ملف zip.

التشغيل (Python 3.8+، بدون مكتبات إضافية):
  export SUPABASE_URL="https://xxxx.supabase.co"
  export SUPABASE_SECRET_KEY="..."   # service_role أو sb_secret_ من Project Settings ← API Keys
  python3 tools/export_all.py [مجلد_الإخراج]

المفتاح السري يُقرأ من متغير البيئة فقط، ولا يُكتب في أي ملف. لا تحفظه في المستودع.
"""
import csv
import datetime as dt
import hashlib
import json
import os
import shutil
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

PAGE = 1000
BUCKET = "photos"


def die(msg):
    print("خطأ: " + msg, file=sys.stderr)
    sys.exit(1)


URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
KEY = os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
if not URL or not KEY:
    die("حدّد SUPABASE_URL و SUPABASE_SECRET_KEY في متغيرات البيئة.")
if KEY.startswith("sb_publishable_"):
    die("هذا المفتاح العام (publishable). التصدير يحتاج المفتاح السري secret/service_role.")


def headers(extra=None):
    h = {"apikey": KEY, "Accept": "application/json"}
    if KEY.startswith("eyJ"):  # مفتاح service_role القديم (JWT)
        h["Authorization"] = "Bearer " + KEY
    if extra:
        h.update(extra)
    return h


def request(method, path, body=None, raw=False, tries=4):
    data = json.dumps(body).encode() if body is not None else None
    extra = {"Content-Type": "application/json"} if body is not None else None
    for i in range(tries):
        req = urllib.request.Request(URL + path, data=data, method=method, headers=headers(extra))
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                payload = r.read()
                return payload if raw else json.loads(payload or b"null")
        except urllib.error.HTTPError as e:
            msg = e.read().decode("utf-8", "replace")[:300]
            if e.code in (429, 500, 502, 503, 504) and i < tries - 1:
                time.sleep(2 ** i)
                continue
            die("%s %s → %s %s" % (method, path, e.code, msg))
        except urllib.error.URLError as e:
            if i < tries - 1:
                time.sleep(2 ** i)
                continue
            die("ما قدرت أوصل %s: %s" % (URL, e.reason))


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def write_json(path, obj):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def write_csv(path, rows):
    cols = []
    for r in rows:
        for k in r:
            if k not in cols:
                cols.append(k)
    with open(path, "w", encoding="utf-8-sig", newline="") as f:  # BOM عشان Excel يقرأ العربي
        w = csv.writer(f)
        w.writerow(cols)
        for r in rows:
            w.writerow([
                json.dumps(r[c], ensure_ascii=False) if isinstance(r.get(c), (dict, list)) else r.get(c, "")
                for c in cols
            ])


def fetch_table(table, select, order):
    out, offset = [], 0
    while True:
        q = urllib.parse.urlencode({"select": select, "order": order, "limit": PAGE, "offset": offset})
        page = request("GET", "/rest/v1/%s?%s" % (table, q))
        out += page
        if len(page) < PAGE:
            return out
        offset += PAGE


def fetch_users():
    out, page = [], 1
    while True:
        r = request("GET", "/auth/v1/admin/users?page=%d&per_page=%d" % (page, PAGE))
        users = r.get("users", []) if isinstance(r, dict) else r
        out += users
        if len(users) < PAGE:
            return out
        page += 1


def list_photos(prefix=""):
    files, offset = [], 0
    while True:
        items = request("POST", "/storage/v1/object/list/" + BUCKET, {
            "prefix": prefix, "limit": PAGE, "offset": offset,
            "sortBy": {"column": "name", "order": "asc"},
        })
        for it in items:
            full = (prefix + "/" + it["name"]) if prefix else it["name"]
            if it.get("id") is None:  # مجلد
                files += list_photos(full)
            else:
                files.append({"path": full, "size": (it.get("metadata") or {}).get("size")})
        if len(items) < PAGE:
            return files
        offset += PAGE


def main():
    stamp = dt.datetime.now().strftime("%Y%m%d-%H%M")
    out = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "qaryah-merch-export-" + stamp)
    os.makedirs(os.path.join(out, "collections"), exist_ok=True)
    os.makedirs(os.path.join(out, "photos"), exist_ok=True)
    print("التصدير إلى:", out)

    # 1) جدول docs
    docs = fetch_table("docs", "collection,id,data,updated_at,updated_by", "collection.asc,id.asc")
    write_json(os.path.join(out, "docs_full.json"), docs)
    by_col = {}
    for d in docs:
        by_col.setdefault(d["collection"], []).append(d)
    for col, rows in by_col.items():
        write_json(os.path.join(out, "collections", col + ".json"), {r["id"]: r["data"] for r in rows})
        flat = [dict({"_id": r["id"], "_updated_at": r["updated_at"]}, **(r["data"] or {})) for r in rows]
        write_csv(os.path.join(out, "collections", col + ".csv"), flat)
        print("  %-14s %d" % (col, len(rows)))
    # نفس شكل «النسخة الاحتياطية» داخل التطبيق، عشان تنسترجع من الإعدادات ← استرجاع من نسخة
    write_json(os.path.join(out, "app_backup_format.json"), {
        "app": "qaryah-merch", "createdAt": int(time.time() * 1000), "source": "tools/export_all.py",
        "collections": {c: {r["id"]: r["data"] for r in rows} for c, rows in by_col.items()},
    })

    # 2) جداول الصلاحيات
    admins = fetch_table("admins", "user_id", "user_id.asc")
    admin_usernames = fetch_table("admin_usernames", "username", "username.asc")
    write_json(os.path.join(out, "admins.json"), {"admins": admins, "admin_usernames": admin_usernames})

    # 3) الحسابات (بدون كلمات مرور)
    users = fetch_users()
    admin_ids = {a["user_id"] for a in admins}
    user_rows = [{
        "id": u.get("id"),
        "username": (u.get("email") or "").split("@")[0],
        "email": u.get("email"),
        "is_admin": u.get("id") in admin_ids,
        "created_at": u.get("created_at"),
        "last_sign_in_at": u.get("last_sign_in_at"),
    } for u in users]
    write_json(os.path.join(out, "auth_users.json"), user_rows)
    write_csv(os.path.join(out, "auth_users.csv"), user_rows)
    print("  الحسابات      %d" % len(user_rows))

    # 4) الصور
    photos = list_photos()
    total = len(photos)
    for i, p in enumerate(photos, 1):
        dest = os.path.join(out, "photos", *p["path"].split("/"))
        if os.path.exists(dest) and p["size"] and os.path.getsize(dest) == p["size"]:
            continue  # استكمال تشغيل سابق
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        blob = request("GET", "/storage/v1/object/%s/%s" % (BUCKET, urllib.parse.quote(p["path"])), raw=True)
        with open(dest, "wb") as f:
            f.write(blob)
        if i % 50 == 0 or i == total:
            print("  الصور         %d/%d" % (i, total))

    # 5) manifest + zip
    files = []
    for root, _, names in os.walk(out):
        for n in sorted(names):
            fp = os.path.join(root, n)
            rel = os.path.relpath(fp, out).replace(os.sep, "/")
            if rel != "manifest.json":
                files.append({"file": rel, "bytes": os.path.getsize(fp), "sha256": sha256(fp)})
    write_json(os.path.join(out, "manifest.json"), {
        "app": "qaryah-merch",
        "exported_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "supabase_url": URL,
        "counts": dict({c: len(r) for c, r in by_col.items()},
                       auth_users=len(user_rows), admins=len(admins), photos=total),
        "files": files,
    })
    archive = shutil.make_archive(out, "zip", out)
    print("تم. الملف المضغوط:", archive)


if __name__ == "__main__":
    main()

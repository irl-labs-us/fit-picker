"""Run with Python 3.10+ and a signed-in Supabase CLI. Uses fictional pilot accounts only."""

import http.client
import json
import os
import secrets
import socket
import tempfile
import subprocess
import sys
import time
import uuid
from contextlib import ExitStack, contextmanager
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, urlencode, urlsplit

PROJECT = "zqcvpbqhydtfycohbdut"
SUPABASE = f"https://{PROJECT}.supabase.co"
RAILWAY = "https://fit-picker-production.up.railway.app"


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


class Response:
    def __init__(self, raw):
        self.status = raw.status
        self.headers = dict((k.lower(), v) for k, v in raw.getheaders())
        self.body = raw.read()

    def expect(self, *statuses):
        require(self.status in statuses, f"Expected HTTP {statuses}, received {self.status}")
        return self

    def json(self):
        return json.loads(self.body)

    def text(self):
        return self.body.decode()


def request(origin, path, method="GET", headers=None, data=None):
    host = urlsplit(origin).netloc
    connection_type = http.client.HTTPSConnection if origin.startswith("https://") else http.client.HTTPConnection
    connection = connection_type(host, timeout=60)
    try:
        connection.request(method, path, body=data, headers=headers or {})
        return Response(connection.getresponse())
    finally:
        connection.close()


class Page(HTMLParser):
    def __init__(self, response):
        super().__init__()
        self.fields = {}
        self.links = []
        self.feed(response.expect(200).text())

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == "input" and "name" in attrs:
            self.fields[attrs["name"]] = attrs.get("value", "")
        if tag == "a" and attrs.get("href"):
            self.links.append(attrs["href"])

    def csrf(self):
        value = self.fields.get("csrf")
        require(value, "Page is missing a CSRF field")
        return value


class Supabase:
    def __init__(self):
        keys = json.loads(subprocess.check_output([
            "supabase", "projects", "api-keys", "--project-ref", PROJECT, "-o", "json"
        ], env={**os.environ, "SUPABASE_TELEMETRY_DISABLED": "1"}))
        self.public = next(k["api_key"] for k in keys if k.get("type") == "publishable")
        self.admin = next(k["api_key"] for k in keys if k.get("name") == "service_role")

    def api(self, path, method="GET", body=None, access=None, admin=False):
        key = self.admin if admin else self.public
        headers = {"apikey": key, "Content-Type": "application/json"}
        if access or admin:
            headers["Authorization"] = "Bearer " + (access or key)
        return request(SUPABASE, path, method, headers, json.dumps(body) if body is not None else None)

    def account(self, cleanup, origin):
        email = f"fits-m2-check-{uuid.uuid4().hex}@example.com"
        password = secrets.token_urlsafe(32)
        credentials = {"email": email, "password": password}
        user = self.api("/auth/v1/admin/users", "POST", {
            **credentials, "email_confirm": True, "app_metadata": {"fits_pilot": True}
        }, admin=True).expect(200, 201).json()
        uid = str(uuid.UUID(user["id"]))
        cleanup.callback(self.remove_fixture_account, uid)
        token = self.api("/auth/v1/token?grant_type=password", "POST", credentials).expect(200).json()
        return Browser(credentials, uid, origin), token["access_token"]

    def remove_fixture_account(self, uid):
        self.api("/auth/v1/admin/users/" + uid, "DELETE", admin=True).expect(200, 204)


class Browser:
    def __init__(self, credentials, uid, origin):
        self.origin = origin
        self.uid = uid
        self.credentials = credentials
        self.cookie = ""
        self.login()

    def web(self, path, form=None, payload=None):
        headers = {"Origin": self.origin, "Cookie": self.cookie}
        if payload is not None:
            headers["Content-Type"] = "application/json"
            return request(self.origin, path, "POST", headers, json.dumps(payload))
        if form is not None:
            headers["Content-Type"] = "application/x-www-form-urlencoded"
            return request(self.origin, path, "POST", headers, urlencode(form))
        return request(self.origin, path, headers=headers)

    def login(self):
        response = self.web("/login", self.credentials).expect(303)
        cookie = response.headers.get("set-cookie", "")
        require("Secure" in cookie and "HttpOnly" in cookie, "Private session flags missing")
        self.cookie = cookie.split(";")[0]

    def csrf(self):
        return Page(self.web("/closet")).csrf()

    def logout(self):
        self.web("/logout", {"csrf": self.csrf()}).expect(303)
        require(self.web("/profile").expect(303).headers.get("location") == "/login", "Signed-out access")
        self.cookie = ""


def rows(db, table, access, row_id=None):
    query = "select=id" + ("&id=eq." + quote(str(row_id)) if row_id else "")
    return db.api("/rest/v1/" + table + "?" + query, access=access).expect(200).json()


def profile_regression(owner, other):
    def save(fit, measurement=""):
        page = Page(owner.web("/profile"))
        owner.web("/profile", {
            "csrf": page.csrf(), "version": page.fields["version"], "fit": fit,
            "unit": "in", "inseam": measurement,
        }).expect(303)
    save("Relaxed")
    save("Tailored", "27.5")
    owner.logout()
    owner.login()
    page = owner.web("/profile").expect(200)
    require('value="Tailored" checked' in page.text(), "Corrected fit lost")
    require(Page(page).fields.get("inseam") == "27.5", "Optional measurement lost")
    require('value="Tailored" checked' not in other.web("/profile").expect(200).text(), "Profile isolation")
    print("PASS profile correction, optional fields and revoked session", flush=True)


def import_sample(browser):
    data = {"sample": "everyday", "csrf": browser.csrf(), "request_id": str(uuid.uuid4()), "consent": True}
    browser.web("/closet/import", payload={**data, "csrf": ""}).expect(400, 403)
    browser.web("/closet/import", payload={**data, "consent": False}).expect(400, 403)
    first = browser.web("/closet/import", payload=data).expect(200, 201).json()
    duplicate = browser.web("/closet/import", payload=data).expect(200, 201).json()
    require(first["id"] == duplicate["id"], "Import retry created another draft")
    return str(uuid.UUID(first["id"]))


def image(browser, path):
    response = browser.web(path).expect(200)
    require(response.headers.get("content-type", "").startswith("image/") and response.body, "Missing image")
    return response.body


def verify(db, owner, owner_access, other, other_access):
    items, imports = "fits_closet_items", "fits_closet_imports"
    require(not rows(db, items, owner_access), "Expected a new empty closet")
    profile_regression(owner, other)
    manual = {"name": "Fictional linen jacket", "csrf": owner.csrf(), "request_id": str(uuid.uuid4())}
    owner.web("/closet/add", manual).expect(303)
    owner.web("/closet/add", manual).expect(303)
    initial = rows(db, items, owner_access)
    require(len(initial) == 1, "Manual retry duplicated item")
    item = initial[0]["id"]
    item_path = f"/closet/item/{item}"
    owner.web(item_path, {"name": "Fictional cotton jacket", "csrf": owner.csrf()}).expect(303)
    owner.logout()
    owner.login()
    require("Fictional cotton jacket" in owner.web("/closet").expect(200).text(), "Corrected item lost")
    require(not rows(db, items, other_access, item), "Another account could see manual item")
    other.web(item_path, {"name": "Other account edit", "csrf": other.csrf()}).expect(403, 404)
    require("Fictional cotton jacket" in owner.web("/closet").expect(200).text(), "Foreign edit changed item")
    print("PASS manual add, correction persistence, duplicate suppression and owner isolation", flush=True)

    draft = import_sample(owner)
    review = "/closet/review/" + draft
    original = "/closet/image/original/" + draft
    page = Page(owner.web(review))
    names = sorted(k for k in page.fields if k.startswith("name_"))
    require(len(names) >= 2, "Expected a multi-piece review fixture")
    index = int(names[0].split("_")[1])
    candidate = f"/closet/image/candidate/{draft}/{index}"
    image(owner, original)
    image(owner, candidate)
    for private_path in (review, original, candidate):
        other.web(private_path).expect(403, 404)
    require(not rows(db, imports, other_access, draft), "Another account could see import row")
    owner.web(review, {"csrf": page.csrf()}).expect(400, 422)
    require(len(rows(db, items, owner_access)) == 1, "Failed confirmation added an item")
    image(owner, original)
    confirm = {"csrf": page.csrf(), f"name_{index}": "Fictional corrected sample", f"keep_{index}": "on"}
    other.web(review, {**confirm, "csrf": other.csrf()}).expect(403, 404)
    owner.web(review, confirm).expect(303)
    owner.web(review, confirm).expect(303, 404, 409, 410)
    confirmed = rows(db, items, owner_access)
    require(len(confirmed) == 2, "Confirmation or replay saved an incorrect number of pieces")
    saved = next(row["id"] for row in confirmed if row["id"] != item)
    cropped = "/closet/image/item/" + saved
    image(owner, cropped)
    other.web(cropped).expect(403, 404)
    owner.web(original).expect(404, 410)
    require("Fictional corrected sample" in owner.web("/closet").expect(200).text(), "Photo correction lost")
    print("PASS review, partial selection, duplicate confirmation, saved crop, original removal and private images", flush=True)

    draft = import_sample(owner)
    review = "/closet/review/" + draft
    original = "/closet/image/original/" + draft
    page = Page(owner.web(review))
    owner.web(review, {"csrf": page.csrf(), "name_0": "Fictional kept photo", "keep_0": "on",
                       "keep_original": "on"}).expect(303)
    image(owner, original)
    other.web(original).expect(403, 404)
    draft = import_sample(owner)
    original = "/closet/image/original/" + draft
    owner.web("/closet/retain/" + draft, {"csrf": owner.csrf()}).expect(303)
    image(owner, original)
    other.web("/closet/discard/" + draft, {"csrf": other.csrf()}).expect(403, 404)
    owner.web("/closet/discard/" + draft, {"csrf": owner.csrf()}).expect(303)
    owner.web(original).expect(404, 410)
    print("PASS retained original, kept draft and early discard", flush=True)
    verify_expiration(db, owner, owner_access)


def verify_expiration(db, owner, access):
    draft = import_sample(owner)
    # Admin requests below are pinned to this run's generated account AND import.
    row = f"/rest/v1/fits_closet_imports?account_id=eq.{owner.uid}&id=eq.{draft}"
    timing = db.api(row + "&select=created_at,expires_at", access=access).expect(200).json()
    require(len(timing) == 1, "Missing expiry metadata")
    parse_time = datetime.fromisoformat
    expiry = parse_time(timing[0]["expires_at"].replace("Z", "+00:00"))
    created = parse_time(timing[0]["created_at"].replace("Z", "+00:00"))
    require(abs((expiry - created) - timedelta(days=7)) < timedelta(seconds=5), "Incorrect draft lifetime")
    review = owner.web("/closet/review/" + draft).expect(200).text()
    require(str(expiry.year) in review and "expir" in review.lower(), "Missing displayed expiry date")
    old = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
    db.api(row, "PATCH", {"expires_at": old}, admin=True).expect(200, 204)
    owner.web("/closet/image/original/" + draft).expect(404, 410)
    require(not rows(db, "fits_closet_imports", access, draft), "Expired row visible to account")
    deadline = time.monotonic() + 90
    while db.api(row + "&select=id", admin=True).expect(200).json():
        require(time.monotonic() < deadline, "Scheduled expiry did not physically remove fixture within 90s")
        time.sleep(3)
    print("PASS seven-day deadline, expiry visibility and scheduled physical deletion", flush=True)


@contextmanager
def local_candidate(db):
    root = Path(__file__).resolve().parents[2]
    with socket.socket() as available:
        available.bind(("127.0.0.1", 0))
        port = available.getsockname()[1]
    origin = f"http://127.0.0.1:{port}"
    with tempfile.NamedTemporaryFile() as report:
        env = {
            "PATH": os.environ["PATH"], "PORT": str(port), "FITS_BIND_HOST": "127.0.0.1",
            "FITS_ORIGIN": origin, "SUPABASE_URL": SUPABASE, "SUPABASE_PUBLISHABLE_KEY": db.public,
            "FITS_EGRESS_REPORT": report.name,
        }
        process = subprocess.Popen(["node", "--import", "./tests/supabase-only.mjs", "src/server.mjs"],
                                   env=env, cwd=root)
        try:
            deadline = time.monotonic() + 15
            while True:
                require(process.poll() is None, "Local Node candidate stopped before health check")
                try:
                    request(origin, "/health").expect(200)
                    break
                except ConnectionRefusedError:
                    require(time.monotonic() < deadline, "Local Node candidate failed to start")
                    time.sleep(.1)
            yield origin
            require(set(report.read().decode().splitlines()) == {SUPABASE}, "Unexpected fetch destinations")
            print("PASS local server fetches reached only the pilot Supabase project")
        finally:
            if process.poll() is None:
                process.terminate()
                process.wait(timeout=10)


def main():
    require(sys.argv[1:] in (["--local"], ["--hosted"]), "Choose --local or --hosted")
    db = Supabase()
    with ExitStack() as cleanup:
        origin = cleanup.enter_context(local_candidate(db)) if sys.argv[1] == "--local" else RAILWAY
        owner, owner_access = db.account(cleanup, origin)
        other, other_access = db.account(cleanup, origin)
        verify(db, owner, owner_access, other, other_access)
    print("PASS fictional accounts cleaned up")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"FAIL {type(exc).__name__}: {exc}", file=sys.stderr)
        raise SystemExit(1)

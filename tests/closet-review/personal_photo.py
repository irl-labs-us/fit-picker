"""Check personal-photo import with fictional pixels. Run with --local or --hosted."""

import json
import subprocess
import sys
import uuid
from contextlib import ExitStack
from datetime import datetime, timedelta
from pathlib import Path

from acceptance import Page, RAILWAY, Supabase, image, local_candidate, require, rows


def fixture():
    # Use fixed, nonpersonal garment art. A new colored patch distinguishes this
    # upload from the built-in sample in the saved original.
    script = """
    const jpeg = require('jpeg-js');
    const fs = require('node:fs');
    const { width, height, data } = jpeg.decode(
      fs.readFileSync('src/closet-ui/sample.jpg'), { formatAsRGBA: false });
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
      const i = 3 * (y * width + x);
      data[i] = 244; data[i+1] = 12; data[i+2] = 190;
    }
    process.stdout.write(JSON.stringify({width, height, rgb: Buffer.from(data).toString('base64')}));
    """
    return json.loads(subprocess.check_output(["node", "-e", script], cwd=Path(__file__).resolve().parents[2]))


def check_private_original(content):
    script = """
    const jpeg = require('jpeg-js');
    const { width, data } = jpeg.decode(require('node:fs').readFileSync(0), {formatAsRGBA: false});
    const i = 3 * (12 * width + 12);
    if (!(data[i] > 200 && data[i+1] < 40 && data[i+2] > 140)) process.exit(1);
    """
    subprocess.run(["node", "-e", script], cwd=Path(__file__).resolve().parents[2], input=content, check=True)


def verify(db, owner, owner_access, other, other_access):
    closet = owner.web("/closet").expect(200)
    page = Page(closet)
    require('capture="environment"' in closet.text() and 'id="choose-photo"' in closet.text(),
            "Missing camera or file picker")
    csrf = page.csrf()
    request_id = str(uuid.uuid4())
    base = {"csrf": csrf, "request_id": request_id, "consent": True}
    pixels = fixture()
    body = {**base, **pixels}
    route = "/closet/photo"
    imports = "fits_closet_imports"
    items = "fits_closet_items"

    owner.web(route, payload={**body, "consent": False}).expect(400)
    owner.web(route, payload={**base, "width": 961, "height": 1, "rgb": "AAAA"}).expect(400)
    owner.web(route, payload={**base, "width": 2, "height": 2, "rgb": "AAAA"}).expect(400)
    require(not rows(db, imports, owner_access), "Invalid upload created a draft")
    print("PASS consent and dimension/length checks", flush=True)

    draft = owner.web(route, payload=body).expect(200, 201).json()["id"]
    require(draft == request_id, "Unexpected draft identity")
    require(owner.web(route, payload=body).expect(200, 201).json()["id"] == draft, "Duplicate upload")
    require(len(rows(db, imports, owner_access)) == 1, "Duplicate draft row")
    review = "/closet/review/" + draft
    original = "/closet/image/original/" + draft
    markup = owner.web(review).expect(200)
    require("expir" in markup.text().lower(), "Missing unfinished-photo deadline")
    db_row = db.api("/rest/v1/fits_closet_imports?id=eq." + draft +
                    "&select=created_at,expires_at", access=owner_access).expect(200).json()[0]
    times = [datetime.fromisoformat(db_row[k].replace("Z", "+00:00")) for k in ("created_at", "expires_at")]
    require(abs((times[1] - times[0]) - timedelta(days=7)) < timedelta(seconds=5), "Wrong expiry")
    original_bytes = image(owner, original)
    check_private_original(original_bytes)
    require(b"Exif\x00\x00" not in original_bytes, "Unexpected EXIF in regenerated original")
    other.web(original).expect(403, 404)
    other.web(review).expect(403, 404)
    require(not rows(db, imports, other_access, draft), "Private draft visible to other account")
    names = [k for k in Page(markup).fields if k.startswith("name_")]
    require(len(names) >= 2, "Multi-garment fixture did not produce two candidates")
    index = int(names[0].split("_")[1])
    candidate = f"/closet/image/candidate/{draft}/{index}"
    crop = image(owner, candidate)
    other.web(candidate).expect(403, 404)
    require(not rows(db, items, owner_access), "Unconfirmed suggestions were saved")
    print("PASS private transformed photo, metadata-free JPEG, suggestions, retry and deadline", flush=True)

    decision = {"csrf": csrf, f"keep_{index}": "on", f"name_{index}": "Fictional corrected garment"}
    owner.web(review, decision).expect(303)
    saved = rows(db, items, owner_access)
    require(len(saved) == 1, "Confirmed selection did not save exactly one item")
    item_path = "/closet/image/item/" + saved[0]["id"]
    require(image(owner, item_path) == crop, "Confirmed crop changed")
    other.web(item_path).expect(403, 404)
    owner.web(original).expect(404, 410)
    owner.logout()
    owner.login()
    require("Fictional corrected garment" in owner.web("/closet").expect(200).text(), "Correction lost")

    kept = str(uuid.uuid4())
    owner.web(route, payload={**body, "csrf": owner.csrf(), "request_id": kept}).expect(200, 201)
    owner.web("/closet/review/" + kept, {**decision, "csrf": owner.csrf(), "keep_original": "on"}).expect(303)
    check_private_original(image(owner, "/closet/image/original/" + kept))
    other.web("/closet/image/original/" + kept).expect(403, 404)
    owner.web("/closet/discard/" + kept, {"csrf": owner.csrf()}).expect(303)
    owner.web("/closet/image/original/" + kept).expect(404, 410)
    print("PASS persistent correction, private crop, default deletion, opt-in retention and early deletion", flush=True)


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
    main()

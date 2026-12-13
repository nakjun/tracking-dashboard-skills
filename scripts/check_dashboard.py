"""Check a local dashboard's HTML, linked assets and live data before browser tests."""

import argparse
import json
import urllib.parse
import urllib.request
from html.parser import HTMLParser


class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = {}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "script" and a.get("src"):
            self.links[a["src"]] = "javascript"
        if tag == "link" and a.get("href"):
            if a.get("rel") == "stylesheet":
                self.links[a["href"]] = "text/css"
            if a.get("as") == "font":
                self.links[a["href"]] = "font/"


class LocalOnly(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ValueError("Unexpected redirect. Supply the final local URL")


def check(base, api, required):
    parsed = urllib.parse.urlsplit(base)
    if parsed.scheme not in ("http", "https") or parsed.hostname not in (
        "localhost",
        "127.0.0.1",
        "::1",
    ):
        raise ValueError("Use a loopback URL")
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), LocalOnly())

    def get(path, kind):
        url = urllib.parse.urljoin(base, path)
        u = urllib.parse.urlsplit(url)
        if (u.scheme, u.netloc) != (parsed.scheme, parsed.netloc):
            raise ValueError(
                "External dependency found. Verify separately or serve locally"
            )
        with opener.open(url, timeout=8) as r:
            mime = r.headers.get_content_type()
            body = r.read(16 * 1024**2 + 1)
            if (
                r.status != 200
                or kind not in mime
                or not body.strip()
                or len(body) > 16 * 1024**2
            ):
                raise ValueError(
                    f"Unexpected response for {u.path}: {r.status} {mime}, {len(body)} bytes"
                )
            print(f"OK {u.path} {mime} {len(body)} bytes")
            return body

    assets = Assets()
    assets.feed(get(base, "text/html").decode())
    for path, kind in assets.links.items():
        get(path, kind)
    data = json.loads(get(api, "json"), parse_constant=lambda x: float("nan"))
    if not isinstance(data, dict) or not data:
        raise ValueError("Expected a non-empty live data object")
    for key in required:
        if key not in data or data[key] in (None, [], {}, ""):
            raise ValueError(f"Absent or empty {key}")
    json.dumps(data, allow_nan=False)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("base")
    p.add_argument("--api", default="/api/live")
    p.add_argument("--require", action="append", default=[])
    args = p.parse_args()
    try:
        check(args.base, args.api, args.require)
    except Exception as e:
        p.exit(1, f"Dashboard check failed: {e}\n")

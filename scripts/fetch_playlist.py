import json
import random
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

OUTPUT_PATH = Path(__file__).resolve().parent.parent / "raw_playlist.json"
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "ko-KR,ko;q=0.9",
}


def fetch_short_description(vid: str) -> dict | None:
    time.sleep(random.uniform(0.25, 0.55))
    url = f"https://www.youtube.com/watch?v={vid}"
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as resp:
        html = resp.read().decode("utf-8", "ignore")

    marker = "ytInitialPlayerResponse = "
    pos = html.find(marker)
    if pos == -1:
        return None

    decoder = json.JSONDecoder()
    data, _ = decoder.raw_decode(html, pos + len(marker))
    vd = data.get("videoDetails") or {}
    thumbs = (vd.get("thumbnail") or {}).get("thumbnails") or []
    best_thumb = thumbs[-1].get("url") if thumbs else ""
    return {
        "title": vd.get("title") or "",
        "description": vd.get("shortDescription") or "",
        "thumbnail": best_thumb,
    }


def save_items(items: list[dict]) -> None:
    OUTPUT_PATH.write_text(
        json.dumps(items, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def main() -> None:
    items = json.loads(OUTPUT_PATH.read_text(encoding="utf-8"))
    missing_indices = [i for i, item in enumerate(items) if not item.get("description")]
    total_missing = len(missing_indices)
    print(f"Loaded {len(items)} items. Missing descriptions: {total_missing}", flush=True)

    if total_missing == 0:
        print("All descriptions are already populated.", flush=True)
        return

    filled = 0
    failed = 0
    completed = 0

    with ThreadPoolExecutor(max_workers=4) as executor:
        future_to_idx = {
            executor.submit(fetch_short_description, items[idx]["id"]): idx
            for idx in missing_indices
        }
        for future in as_completed(future_to_idx):
            idx = future_to_idx[future]
            vid = items[idx]["id"]
            completed += 1
            try:
                res = future.result()
                if res:
                    if res["title"] and not items[idx].get("title"):
                        items[idx]["title"] = res["title"]
                    if res["description"]:
                        items[idx]["description"] = res["description"]
                        filled += 1
                    if res["thumbnail"] and not items[idx].get("thumbnail"):
                        items[idx]["thumbnail"] = res["thumbnail"]
            except Exception as exc:
                failed += 1
                print(f"[{completed}/{total_missing}] Error on {vid}: {exc}", flush=True)

            if completed % 50 == 0 or completed == total_missing:
                save_items(items)
                print(
                    f"Progress: {completed}/{total_missing} (filled={filled}, failed={failed})",
                    flush=True,
                )

    save_items(items)
    total_with_desc = sum(1 for item in items if item.get("description"))
    print(
        f"Done. Newly filled={filled}, failed={failed}. "
        f"Total with description: {total_with_desc}/{len(items)}",
        flush=True,
    )


if __name__ == "__main__":
    main()

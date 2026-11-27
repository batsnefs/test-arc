# Test Arc

A one-page tracker for daily exam prep test scores (MCQ + subjective), built to win the best overall percentage.

All data lives in `data.json`. The page reads it on load, so updating the file updates the site.

```json
{ "date": "2026-11-27", "subject": "Chemistry", "mcq": [19, 20], "subj": [25, 30], "note": "Ch 8" }
```

- `mcq` and `subj` are `[marks got, max marks]`. Leave one out if a test only had one part.
- `subject` is one of: English, Urdu, Math, Biology, Physics, Chemistry, Quran, Pak Studies.
- Set `"rival"` to a number (like `94.5`) to see your lead or gap.

Overall % is total marks got divided by total marks possible.

Run locally: `python -m http.server`, then open http://localhost:8000

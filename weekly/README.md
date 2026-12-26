# Weekly call review

[Watch the local run](https://ravehorn.github.io/call-check/weekly/). Built with OpenAI Codex.

A small n8n demonstration for a home-service operator. It counts calls once per location and local week, separates new enquiries from existing or unrelated calls and summarizes confirmed bookings and missed-job reasons. All records are fictional.

[Watch a 21-second run](weekly-calls.mp4) recorded with a local n8n 2.50.20 instance and a custom report view. Startup waiting time was shortened.

## Run locally

Import [call-review.json](call-review.json) into a local development copy of n8n and choose **Execute workflow**. The manual trigger creates three independent batches. The final Code node returns three summaries. The workflow is inactive by default. It contains no schedule, credentials, file access, external requests or delivery nodes.

| Batch | Input rows | Outside scope | Superseded or repeated | Calls | Enquiries | Booked | Unbooked | Pending |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Initial | 10 | 2 | 0 | 8 | 6 | 3 | 2 | 1 |
| Retries | 12 | 2 | 2 | 8 | 6 | 3 | 2 | 1 |
| Revised | 14 | 2 | 4 | 8 | 6 | 4 | 2 | 0 |

In the final batch, the pending call receives a confirmed revision followed by a stale event. The confirmed count remains four. The booking rate is four out of six new enquiries, rounded to 67%. Two opportunities were lost, one on price and one for lack of an available slot. Existing jobs and vendor calls are excluded from the denominator.

Run `node --test report.test.mjs` to test the scoring rules. Rebuild the n8n export with `node build.mjs`. Both commands use only standard Node.js modules. Review any existing workflow IDs before importing an export into a populated n8n instance.

## Data assumptions

Each input is a full weekly snapshot with one location, an IANA time zone, a Monday date, and an array of events. Each event supplies a stable call ID within the location, an immutable call start timestamp with a time zone, a positive revision number and structured intent and booking fields. The most recent revision wins independently of delivery order. Ties with conflicting outcomes require review. The calculation drops events outside the selected location or calendar week and counts invalid input rows separately.

Only structured booking confirmation counts. A call requesting a callback remains pending. The example counts calls rather than deduplicating repeat callers. It does not interpret phone recordings, infer bookings from speech, verify CRM entries or send emails. A production setup would require approved inputs, persistent storage, a review process and delivery checks.

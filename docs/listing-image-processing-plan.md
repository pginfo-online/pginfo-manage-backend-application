# PG listing photos — audit and proposed migration

16 December 2026 · Review draft · No implementation or production changes

**Recommendation.** Start with five local previews. Use the original unmarked file whenever available. Compare a conservative restoration method with LaMa only on authorized images that need repair. Keep publication under separate admin control. A plausible replacement for a hidden bed rail or window is still an invented detail.

## 1. What is live

I scanned projected catalogue fields using the MongoDB driver, counted every photos array entry and deduplicated exact URL strings. These are observations across reads, not a point-in-time backup. The 13,201 properties comprise 13,195 PGs, three commercial listings and three residential rentals. Of these, 193 have no photos. No listing mixed the three provider groups below.

| Source in properties.photos | Properties | References | Distinct URLs | References on approved listings |
|---|---:|---:|---:|---:|
| S3, pgdekhoprod | 8,467 | 48,380 | 48,221 | 48,380 |
| Cloudinary, both environments | 4,535 | 36,316 | 36,292 | 21,298 |
| Unsplash, non-PG | 6 | 15 | 15 | 15 |
| **With photos** | **13,008** | **84,711** | **84,528** | **69,693** |

- The PG-only scope contains 84,696 entries. Keep the six non-PG properties out of this migration. Hold non-approved listings outside public delivery.
- Regional S3 accounts for 42,849 references and global S3 for 5,531. Both address the same bucket. Preserve exact URL encoding and query strings. Some object names omit the slash after pgDekhoWeb. Six URLs end in .mp4, and 287 end in .avif. A photo slot does not prove the object is a decodable still image.
- Cloudinary px6inzzq is the locally configured destination with 26,923 references to 26,909 URLs. Its read-only Search API returned 28,525 image uploads across the environment, including any unrelated uploads. dkvydb06k accounts for 9,393 references to 9,383 URLs. Confirm destination ownership, quotas, access to the older environment and backup retention before copying. Do not infer missing or orphaned objects by subtracting these totals.
- I did not enumerate the S3 bucket or the second Cloudinary account, fetch every URL or hash all bytes. Physical asset counts, availability, exact storage cost and watermark prevalence remain unverified. Reconcile authorized provider inventories against the manifest in batches. Record unavailable, forbidden, redirected, duplicate-content and unsupported objects separately.
- Legacy pgs contains 4,832 documents, 4,830 matching canonical IDs and 36,972 photo entries. All their URLs also occur in properties. This does not establish matching ownership or slot positions. Leave pgs, historic snapshots, audits, hotels, city art, videos and documents untouched. Check legacy writers before rollout. There are 42 pending pgupdaterequests with proposed photos. The five propertyupdaterequests with proposed photos were approved. Detect stale proposals at application time.

### Integration points

Paths below are relative to the workspace. See [catalogue decision](adr/005-listings-consolidation.md) for the split between management and listings.

| Component | Observed behavior and consequence |
|---|---|
| backend/src/modules/listings/infrastructure/listings-mongo.service.ts | NestJS uses the native MongoDB driver. Target pgOnline.properties by BSON ObjectId. The listing holds references, while providers serve the bytes. |
| listings/application/listings-account.service.ts | Photo entries have url, publicId, isMain and order, sometimes caption and _id. Owner photo edits rebuild the array with new IDs. An old form can undo a migration. Introduce a compatible photo revision check across writers or exclude editable listings until guarded. |
| listings/application/listings-media.service.ts and platform/storage/cloudinary-storage.service.ts | Current uploads accept up to ten JPEG, PNG or WebP files, use a user folder and disable overwrite. Keep that endpoint intact. Add a worker-specific adapter retaining asset ID, version, dimensions, format, bytes and checksum alongside the returned secure URL and public ID. An S3 entry's publicId is not evidence of Cloudinary ownership. |
| listings/application/listings-search.service.ts and listings-directory.service.ts | Cards, suggestions, detail and locality fallbacks consume array positions. The thumbnail helper injects c_fill,q_auto,f_auto for Cloudinary. A new URL changes cropping behavior. Test the first photo and all derived sizes. Explore summaries cache for 300 seconds. |
| backend/src/workers/worker.module.ts | BullMQ and Redis already support billing and communications. Use an isolated image queue and process so inference cannot starve them. |
| admin/src/app/properties/page.tsx and backend/src/modules/admin/application/admin-query.service.ts | Existing management properties use Prisma. Reuse the Next.js admin shell, permissions, API client and TanStack Query patterns. Fetch selectors from MongoDB listings. Never translate a management UUID into a listing by name or phone. |

## 2. Evidence for removal

I viewed 18 temporary previews from approved properties. I took one candidate per property per host and selected evenly spaced entries in scan order within each host. This favors early gallery photos and is a diagnostic sample. Temporary copies were removed.

| Source | Visible PGDekho mark | Observation |
|---|---:|---|
| Regional S3 | 6 of 6 | Central translucent logo or lettering across windows, patterned bedding, walls and a corridor. Contrast and color vary. |
| Global S3 | 0 of 6 obvious | No clear target at preview size. Check faint marks at native size. |
| Cloudinary | 0 of 3 obvious in each environment | Other faint text may exist. One source was only 165 × 220. |

No removal benchmark has run. The evidence supports image-level detection. It cannot establish a catalogue success rate. Confirm permission to modify, remove attribution and republish for each source cohort. Record the evidence and exclude unknown rights or unrelated marks. Seek clean originals first.

### Proposed local comparison

1. Fetch the original through a restricted backend downloader. Allow only approved HTTPS host and account paths, reject private network destinations and unvalidated redirects, cap bytes, decoded pixels, time and frames. Validate signatures and actual decoding. Handle AVIF and JFIF explicitly. Normalize EXIF orientation and color once, strip sensitive metadata from derivatives and hash the untouched bytes.
2. Detect existing PG Info branding before processing. Match approved PGDekho templates at multiple scales on edges and color, first around the center and then across the frame. Use text recognition as corroboration. Record confidence, position and template version. Distinguish clear target, clear negative, other brand and uncertain. Route ambiguous cases to manual review. Never erase the whole center.
3. Align the template to the source and derive a tight alpha or stroke mask including the tagline. Inspect at native scale. Let the reviewer paint or erase mask pixels. On calibrated translucent overlays, try reversing the blend where opacity is known and stable. Avoid inversion near opaque or clipped pixels because it amplifies noise.
4. Compare OpenCV Telea on narrow marks over uniform surfaces with [LaMa](https://github.com/advimman/lama) on textured or wider regions. LaMa accepts a mask and uses surrounding context. It cannot recover hidden ground truth. Use a padded native-resolution region, composite only inside the reviewed mask and retain the original elsewhere. Avoid free-form generative edits to rooms. Reject changed fixtures, signage, people or geometry. If neither result passes, retain the old photo or request an original.
5. Preserve backend/assets/logo.jpeg, the sole logo found, a 1,254 × 1,254 blue and orange circular PG Info JPEG. Prepare a separate transparent PNG from a vector original if available, otherwise isolate the outer ring with antialiased edges and preserve interior whites. Test light and dark backgrounds. Start with a diameter of 12% of the shorter side, 3% inset and 55% opacity. Preview bottom-right and alternate placements against actual center crops. When crops cut the mark, evaluate an overlay after cropping on a private clean master, with explicit changes to the thumbnail helper. Never brand twice.
6. Keep a lossless local intermediate. Require identical oriented dimensions and zero changed pixels outside the repair and branding masks before encoding. Compare the final decoded result against the intermediate for compression loss, color shift and edge artifacts. Try a single high-quality JPEG encode for opaque photos or lossless PNG where needed. Retain a lossless master if delivery optimization would cause repeated compression. Do not upscale poor originals. Inspect 160×160, 480×320, 640×440 and 960×640 renditions.
7. For clean controls with a known test overlay, measure masked PSNR/SSIM against ground truth and inspect seams. For real photos use manual inspection at 100%, residual detection before branding and review of the final rendition. A high full-frame similarity score can hide a damaged center. Calibrate thresholds on labeled data split by property and content hash before enabling unattended decisions.

## 3. Architecture and operating model

Use Python for local vision work because OpenCV, Pillow and PyTorch support this experiment in one process. Node remains responsible for authentication, orchestration, storage and publication. Plain Node image composition would suffice for branding alone. Cloud processing would send source data off-device before review. A second queue system would duplicate operational state.

After approval, create a sibling image-processing project with a locked Python environment, tests, pinned model checksum and license review, offline weights and a loopback-only FastAPI process. Authenticate worker calls. Accept bounded bytes, mask and configuration, never arbitrary URLs or database credentials. Return candidate bytes, mask, scores, model version and timings. Use one warm process and one active image on the 16 GiB Apple Silicon machine. Benchmark CPU first and test acceleration against the same fixtures. Fail closed if weights, memory or disk are unavailable.

Run local NestJS, a dedicated local Redis queue, local MongoDB replica set and local admin. Disable production writers and cloud uploads by default. Keep sensitive previews in restricted temporary storage with expiry. Use separate feature flags and credentials for preview, sandbox upload and production commit. No production deployment is proposed at this stage.

### Admin workflow

- Add /image-processing in the sidebar and a guarded /admin/listing-images API. Separate read, operate, review, publish and rollback permissions on the server. Audit actor, time, reason, selected scope and version.
- Select individual Mongo listings or filter by city ID, state, provider and status. Show an unknown-state group for the 2,053 listings without a usable state value in the scan. Preview property count, image count, skipped reasons and estimated cost. Freeze an explicit list of slots and enforce the batch cap on the server.
- Start claims only from the frozen batch. Pause blocks new claims and publication while active inference finishes to staging. Resume continues remaining work. Stop cancels queued work and fences late results. Show any already committed items separately. Rollback is an explicit action.
- Review original, mask, repair and branded preview with synchronized zoom, comparison slider, mask brush, undo, placement and opacity controls. Show property ID, city, gallery position and neighboring photos. Support rerender, approve, reject, skip and request original. Every edit invalidates approval of the prior output hash.
- Poll paginated batch and item endpoints. Show pending, running, awaiting review, approved, staged, verified, committed, skipped, conflict, failed, canceled and rolled back counts. Include worker heartbeat, throughput, latency, retries, memory, upload bytes and error categories. Provide redacted event logs, per-item and filtered retry, CSV report and batch reconciliation. Separate preview success from live publication.

## 4. Guarantee the correct property and slot

**All 48,380 AWS entries lack photo _id.** Across providers 48,444 entries lack it. There are 183 repeated URL occurrences beyond the first, including duplication within a listing. Neither URL, order, publicId nor a photo ID alone identifies the intended update.

1. Create local batch, item and append-only event records. Store the typed property ID, expected owner/status, exact ordered BSON photo array, slot index, optional photo ID, old URL and publicId, source SHA-256, policy/model/logo/mask versions and output SHA-256. Keep a unique operation key over the property, original array revision, slot, source hash and recipe. Exclude run ID so retries across batches converge. Track published lineage to prevent reprocessing the new URL. Share computation only across identical authorized inputs, never share the publication decision.
2. Use a durable item ledger with unique indexes, expiring leases and fencing tokens. Queue only IDs. Recover missing queue messages from the ledger. Retry transient timeouts, throttling and 5xx errors with jitter and at most three total attempts. Quarantine malformed media, permission errors and stale inputs. Follow [BullMQ idempotent job guidance](https://docs.bullmq.io/patterns/idempotent-jobs).
3. Before live writes, prove a timestamped backup restores to an isolated replica set. Save encrypted per-property before images and original media with checksums in controlled storage where authorized. A third-party URL alone is insufficient for recovery. Keep the original provider objects. Check that original bytes and review authorization still match before publishing.
4. Upload approved bytes under a deterministic property/operation path with overwrite disabled. Validate the actual response, account, asset ID, version, public ID, original bytes and dimensions. Fetch and decode the versioned HTTPS original and expected thumbnails. Reconcile a timeout by looking up the same asset and comparing its hash. Never accept a name collision blindly. See [Cloudinary asset identifiers](https://cloudinary.com/documentation/upload_parameters).
5. Group approved slots for one property into a single commit. In a short Mongo transaction recheck batch state and fencing token with a conditional write, then match property _id, expected owner, status, complete original photos array and revision where present. Set only photos.i.url and photos.i.publicId for verified indices. Preserve array order, captions, main flags, IDs, unrelated fields and moderation state. Record the post-image, ledger transitions and cache event atomically. Require exactly one matched and modified property. Abort on mismatch and re-review. Avoid network calls inside the transaction. See [MongoDB conditional writes](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/).
6. After commit, reread and compare every slot with the expected post-image. Invalidate affected listings caches through retryable events and verify public browse, detail, explore, saved listings and owner views. Reconcile uncertain commit responses from the ledger. Retain unreferenced uploads for investigation. Never delete them automatically on a transient failure.
7. On wrong mapping or delivery failure, freeze the batch. Restore only if the property still matches the recorded post-image and original delivery works. Reverse dependent batches newest first. If the original host fails, recover verified original bytes to a controlled URL under separate approval. Escalate intervening edits instead of overwriting them. Audit the reversal and repeat delivery and cache checks.

## 5. Delivery sequence and acceptance

| Stage | Deliverable | Required evidence before advancing |
|---|---|---|
| 0 · Review | Confirm rights, clean originals, destination, quota, credential rotation and backup ownership. Identify active legacy writers. | Approved scope and isolated test configuration |
| 1 · Local only | Create the Python project, local manifest and preview runner. Select exactly five authorized images from distinct properties covering a faint mark, textured bedding, architectural edges, a global S3 control and a Cloudinary control. | Five reviewed decisions, no writes or uploads, no false removal, preserved dimensions, no visible residue or fabricated details on accepted repairs |
| 2 · Local only | After sign-off, ten new images including low resolution, portrait, screenshot, mixed formats and difficult backgrounds. Build the admin queue and review workflow. | Review all ten. Report false positives, misses, rejection reasons, per-stage runtime, peak memory and output size. Rework and repeat before increasing the cap. |
| 3 · Isolated integration | With separate authorization, test up to ten approved outputs against sandbox Cloudinary and restored MongoDB. | Verify every slot and thumbnail. Demonstrate rollback, replay, duplicate URL, reorder, owner edit, expired lease, stop during upload, lost upload response, Redis restart and transaction failure. |
| 4 · Later release decision | Only after separate production approval, restart with five live images, then ten, 25, 50 and 100 per signed-off batch. | No automatic escalation. Require complete reconciliation, successful delivery and human review. Stop on any incorrect mapping, unauthorized change, broken rendition or unexplained quality regression. |

Track p50/p95 stage times once enough samples exist, CPU, memory pressure, queue age, provider errors, bytes, transformations and reviewer minutes. Estimate total storage from measured mean output bytes per cohort times eligible slots, adding backups and derivatives. Estimate wall time from measured throughput and review capacity. Do not extrapolate accuracy or cost from five examples. Keep concurrency at one until resource and recovery tests justify an increase.

**Security action.** Rotate the live credential included in the request through a coordinated application secret change. Verify connected clients before retiring the old login. Use a scoped read-only identity for audits and a separate narrowly authorized publisher. Keep credentials, full source links and private previews out of repository files and logs.

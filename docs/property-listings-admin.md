# Property Listings Admin

Open **Core Management → Property Listings** at `/listings`. Deploy the Nest API and the Next admin application together. Install the updated backend lockfile for ExcelJS. No relational migration is needed. The MongoDB deployment must support transactions.

## Access

The existing JWT and platform administrator guards still check central account status and permissions. The catalogue services read and write MongoDB. They use the existing listing cache invalidation and Cloudinary upload service.

| Operation | Permissions |
| --- | --- |
| Dashboard, view and moderate listings, review update requests | `listings.moderate` |
| Create, edit, propose, resubmit, delete or manage locations | Also `properties.write` |
| Browse users and search owners | Also `users.read` |
| Download workbooks | Also `reports.read`, plus `users.read` for users |

Super admins have all four permissions. Without user access, an editor needs the existing MongoDB owner ID.

## Operating the catalogue

- Create a listing for an active listings owner. Publishing immediately makes it approved. Verification is a separate action. The lowest room rent sets the PG asking price when room configurations change.
- Save a direct edit or send changes to the review queue. A different moderator approves proposed updates. Rejection and correction require a reason. After correction, reopen the request and resubmit against the current listing. Missing targets cannot be approved. Reject orphaned requests after investigation.
- The first photo is the cover. Save the form to persist image changes. Removing a photo detaches it from the document. Cloudinary assets can be shared across records or retained in earlier snapshots. The editor does not purge them, including uploads abandoned before saving. Remote hosts must allow cross-origin image access for cropping and rotation.
- Property deletion keeps a soft-deleted record and audit history. Select Deleted in the properties filter to find it. An in-use city or area can be deactivated. Rename operations update denormalized location names on linked records and can make pending proposals stale.
- Apply filters before downloading. Each workbook contains all matches in MongoDB ID order, with UTC dates. User columns exclude passwords, tokens and authentication secrets. Treat exported contact information as confidential. Excel limits a sheet to 1,048,575 data rows plus the header. Narrow the filters for larger sets. A cell can hold 32,767 characters.

## Verification

Run `pnpm test` and `pnpm typecheck` in the backend. Run `pnpm exec vitest run src/test/listings.test.tsx` and `pnpm build` in the admin application.

From the backend directory, the opt-in service integration check uses the configured MongoDB catalogue and an active owner. It reads live data and verifies workbooks in memory. Test mutations share one transaction that always aborts. Cache invalidation is stubbed. Add `--media` to upload two temporary Cloudinary images and remove them during cleanup.

```sh
node --env-file=.env --import tsx scripts/test-listings-admin.ts --media
```

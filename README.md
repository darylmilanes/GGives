# GGives v1.2.2

Independent manual tracker for borrower payments and use of those funds. No GCash connection, automatic collections or background alerts.

## Publish
Serve these root files over HTTPS. On GitHub open Settings → Pages → Deploy from a branch → main → / (root) → Save. Use the URL Pages reports. Keep the exact case of GGives. No build, API keys, Firebase or server database required. For local development run `python3 -m http.server 8080` and visit http://localhost:8080/.

Install via Safari Share → Add to Home Screen or Chrome → Install app. Install before entering financial records. Allow the first online load to complete before going offline. The header refresh checks for app updates. Keep asset versions and service worker cache names aligned on upgrades.

## Start
Create a separate schedule per loan. Enter the total including interest. Review the generated last installment, which absorbs differences. Backfill transactions by date, in actual order for same-day transactions. Once entries exist, schedule dates and amounts can be adjusted while preserving installment numbers and the total.

Receipts lower the borrower’s debt. Usage creates a return obligation. Returns replenish cash. Record actual payments separately, starting at the selected installment and rolling forward. A personal share entered within a payment counts as a simultaneous return up to outstanding usage. Direct advances unrelated to money used are unsupported.

Cash funds the earliest unpaid months. Borrower receipts protect the earliest months. Return obligations are deferred until covered installments would otherwise be short. Check each loan for imminent shortages. Dates use Manila time. History shows gross amounts including any personal share. Corrections replay all entries. Deleted transactions are retained and restorable via History → Deleted.

## Privacy
Only app code and artwork belong in GitHub. IndexedDB is local to the browser and origin, with no account or sync. Use a trusted device and origin. Clearing storage or changing browsers can lose access. Export private JSON regularly, especially before changing devices. Restore replaces all loans after confirmation. CSV is for review only.

## Verification
Run `node test.cjs`. Before relying on records, check setup, editing, backup restore, offline launch, refresh and standalone layout on the intended phone. No live device or deployment verification included.

## v1.1
In Paid to GGives, leave the total blank and enter Personal return to pay directly. For a mixed payment enter the entire payment as Total and the amount you are returning as Personal return. These fields are never added together. A single history entry handles both effects. Editing a saved payment displays its full total.

This release adds app-rendered calendar and option sheets, inline validation and stable field sizing. The operating system still provides the keyboard, backup file chooser and installation prompts. Refresh from the header when online. The database and v1.0 backup format are unchanged. No Firestore rules apply.

## v1.2
Dialogs freeze the underlying page and restore its scroll position after the last dialog closes. The visible viewport limits sheet height when the keyboard opens. Purple identifies the borrower, blue identifies GGives payments or funded installments, green marks returns and settled installments, amber marks pending contributions, and red identifies usage, outstanding obligations or overdue items. Labels and signs remain visible. No storage or Firebase changes.

Device check still required on iOS Safari and installed mode. From a scrolled schedule open Paid to GGives, focus the amount, scroll to both ends, open and close the date picker and discard confirmation, then close the sheet and verify the schedule position.

## v1.2.2
Set Borrower when adding a loan. Under Manage loans, select an existing loan to change its borrower across all receipts. Older loans and backups without a borrower retain Daryl as the editable default. The welcome preference stays on this device. Reopen it from How it works → Welcome & backup tips. Export JSON regularly and before restoring. Restore replaces all loans. CSV includes the borrower and cannot be imported. No Firebase changes.

## v1.2.2
Home separates the borrower’s next payment from the next return. Actual advances extend coverage. Future payments are never assumed to arrive early. A partial advance reduces the first remaining amount. Directing a payment past an unpaid installment can produce an allocation warning. Review the payment in History. Balances and transaction storage are unchanged. The floating menu uses individual animated pills and respects reduced motion. Check animation on an installed phone after publishing.

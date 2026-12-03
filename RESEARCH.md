# PaperPilot product research

3 December 2026 · Five products compared against PaperPilot revision `44f7422`.

## What a business owner can do elsewhere

| Product | Documented workflow | Consequence for PaperPilot |
| --- | --- | --- |
| Zoho Expense India | Upload a receipt image or PDF, or forward an email. Autoscan extracts merchant, date, amount, currency and payment mode. A failed mobile scan can be corrected manually. [Autoscan guide](https://www.zoho.com/in/expense/help/expenses/autoscan-receipts/) | Pasted-text parsing and spreadsheet import leave a gap for owners whose paperwork starts as a phone photo. Add camera capture and field-by-field correction before investing in another chat model. |
| Expensify | A duplicate check can use additional receipt details, including invoice number. In Classic, automatic receipt-to-card matching requires a unique pair and checks date, amount and currency. Users can resolve ambiguous matches. [Duplicate review](https://help.expensify.com/articles/new-expensify/reports-and-expenses/How-to-Find-and-Resolve-Flagged-Duplicate-Expenses) · [Classic matching rules](https://help.expensify.com/articles/expensify-classic/expenses/How-to-prevent-duplicate-expenses) | Two identical lunch charges can be genuine. Show the matching fields, preserve both transactions until reviewed, and keep suspected duplication separate from confirmed savings. |
| myBillBook | Owners can request a date-bounded export and include their accountant as a recipient. Tally-compatible XML carries purchase and sales data. A fresh export is needed after subsequent edits. [Export guide](https://mybillbook.in/s/features/data-export-to-tally/) | An accountant needs a named reporting period and an identifiable snapshot. A plain CSV is useful for review, while direct Tally import would require an independently tested mapping. |
| Vyapar | Its accountant guide describes matching ledger entries with bank transactions and flagging unmatched entries. A separate product page directs users to reconciliation templates and contains inconsistent availability wording. [Accountant workflow](https://vyaparapp.in/free/billing-software-for-retail-shop/chartered-accountants) · [Reconciliation formats](https://vyaparapp.in/free/small-business-accounting-software/bank-reconciliation) | Imported bank rows and bills represent different evidence for the same payment. Source labels and a reviewable match would let owners reconcile them. Live-feed availability was left unverified. |
| TallyPrime | With Edit Log enabled, users can inspect who changed a transaction and when, then compare successive versions and inspect changed fields. [Edit Log guide](https://help.tallysolutions.com/edit-log-for-masters-transactions/) | A readiness score measures the current records. A change history serves a separate need when two devices or a bookkeeper edit the same ledger. Version checks on cloud writes are a first step. |

## Baseline and priorities

The baseline README and application code describe editable receipt extraction, INR reporting, WhatsApp paste, a bill timeline, an audit score, local browser storage and CSV export. The duplicate check counts repeated keys, and the dashboard advises reviewing them. Closing the browser on one device and reopening the records on another requires an account and a durable store.

1. **Make records recoverable across devices.** Give every account a private workspace, a visible save result and a reliable sign-out. Check two-account isolation, reload persistence, failed writes and concurrent edits.
2. **Make the monthly handoff actionable.** Let the owner choose a month, inspect candidate duplicate records and pending bills, and export a limited set of fields for a chartered accountant. Keep pasted messages and free-form notes out of that export by default. Show the reporting period and distinct amounts for open bills and duplicate candidates. These totals can overlap.
3. **Measure capture accuracy before promising automation.** Test phone photos, thermal receipts and payment notifications separately. Score merchant, date and amount independently. Include two legitimate purchases at the same shop for the same price and repeat imports of an identical file.
4. **Add accountant interoperability and change history after validation.** Test Tally mappings with an accountant on sample books. For change history, capture the actor, timestamp and changed fields on the server and test how it behaves across devices.

## Differentiation and evidence limits

The opportunity is a small-business month-close review that combines editable WhatsApp-derived records, rupee exposure and a privacy-conscious handoff. A freelancer could spot a twice-imported ₹2,480 invoice, review both source entries and send their accountant a summary without forwarding a private conversation. This is a design proposal. The market comparison establishes adjacent capabilities and cannot establish worldwide uniqueness.

This desk review used vendors' public documentation. Extraction accuracy, regional feature availability and paid-plan workflows were not independently benchmarked. Release status belongs in the project README and should be based on deployment checks.

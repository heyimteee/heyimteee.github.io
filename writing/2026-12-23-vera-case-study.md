---
title: "Case study: Vera, the quotation system PT Arcon Penta Persada runs on"
summary: How I built the desktop app a company uses to price, sign and track its quotations, and shipped it 57 times in ten weeks.
date: 2026-12-23
tags: [case-study, go, react, postgres]
image: /assets/writing/vera/og.png
---

PT Arcon Penta Persada sends quotations to its customers and gets purchase orders back. Vera is the software its staff use for that: price a quote, issue it as a signed PDF, record the customer's purchase order against it, and see how each order performed. I designed and built it, and it has been in production since its first release in September 2026.

```screens
title: The quotation editor
frame: window
/assets/writing/vera/editor.webp | Vera's quotation editor with a quote loaded and its summary panel
caption: Every screenshot here uses made-up companies and numbers from a local test database. "PT Contoh" means "PT Example".
```

## What it does

```flow
title: The life of a quotation
Draft | Editor | Lines, margins, discounts and tax. A paste from Excel fills it in.
Issued | Signed PDF | A numbered revision that can never be edited again.
Ordered | Customer PO | Linked to the exact revision it came from.
Reported | Margin | Performance by month and category.
```

A quote starts in the editor. Each line has a cost, a margin and an optional discount, and Vera works out prices, PPN and totals as you type. Exporting turns the draft into a numbered revision that is frozen from then on: a change becomes revision 01, then 02. When the customer's purchase order arrives, staff link it to that revision, and the reports compare what was quoted with what was bought.

## One quote, two views

Every quote has an internal side and a customer side. Staff see the cost, margin and profit on every line. The customer gets a clean document with none of that on it.

```screens
title: The same quotation, internal record and customer copy
frame: none
cols: 2.26fr 1fr
/assets/writing/vera/internal.webp | Internal record of a quotation, showing the margin on each line | internal only
/assets/writing/vera/quote.webp | The customer PDF of the same quotation | customer copy
```

Showing a margin to a customer is the kind of mistake that costs a deal, so it is not left to care: a test fails if a margin, withholding tax or profit field ever appears in the data behind the customer view. A comment can be ignored; a failing test cannot.

## Quotes anyone can check

A PDF is easy to edit. So Vera signs every quote it issues, and anyone holding a copy can check it without an account.

```steps
title: How a printed quote is checked
Vera signs the revision | Ed25519, on the server
The PDF carries a QR code | and a short code under it
Anyone scans it | no account needed
The page compares | paper against record
```

The verification page shows the quote number, date, customer and grand total as issued. Type in the total printed on your copy and it tells you whether the two match. It never shows internal pricing, and not because of a rule someone has to remember: the page can only draw a fixed list of fields, and pricing is not on it.

```screens
title: The public verification page
frame: window
cols: 1.25fr 1fr
/assets/writing/vera/verify-valid.webp | Verification page confirming a genuine quotation | genuine
/assets/writing/vera/verify-mismatch.webp | Verification page flagging a changed grand total | total changed
caption: Right: the same quote checked with its total altered from Rp403,301,850 to Rp430,301,850.
```

## Purchase orders and reports

Each purchase order is linked to the quotation revision it came from, so Vera knows what was quoted, what was bought and what is still open. Reports turn that into amount, capital and margin by month and by business category. Projections for the rest of the month or year are drawn as ghost bars and never counted in the totals.

```screens
title: Purchase orders and the performance report
frame: window
/assets/writing/vera/purchase-orders.webp | Archive of customer purchase orders, each linked to a quotation
/assets/writing/vera/reports.webp | Reports page with order count, amount, capital and margin
```

## How it is built

```flow
title: Three parts, one door to the data
Desktop app | macOS · Windows | Go and React in one native app. Holds no database password.
API | Go | The only thing that talks to the database.
Postgres | 56 migrations | Money stored as whole numbers, never floats.
```

- **Money is always an integer**, in the smallest unit of the company's currency, and tax rates are stored in basis points. In a pricing system a rounding error is not cosmetic.
- **Frozen means frozen.** An issued revision is never edited; a change is a new revision. Saved purchase-order corrections go further: the database itself refuses an edit. A fix is always a new record, so the history stays intact.
- **PDFs are made on the user's machine**, in pure Go, with no browser needed. A second engine based on headless Chrome stays in the code as a reference, and a test compares the two so the fast one cannot drift from the template.
- **Everything is also a command.** The `vera` CLI talks to the same API and exports through the same code as the desktop app, so a scripted quote cannot differ from a clicked one.

## How it shipped

```chart
title: Releases per month
unit: releases
highlight: none
September 2026 | 10
October 2026 | 30
November 2026 | 17
caption: 57 releases, from v0.1.0 on 15 September to v0.23.0 on 21 November. A release now ships desktop installers for macOS and Windows plus the CLI for six platforms, and the app tells staff when a new version is out.
```

Work runs through GitHub issues, each with a written plan and a checklist of what "done" means: 375 issues closed and 296 pull requests merged so far. Small, frequent releases only work if checking them is cheap, which is why the tests outgrew the product code.

```chart
title: Product code and tests
unit: k lines
legend: Product code, Tests
highlight: none
Go | 64.9 + 92.0 = 156.9 | | 1,667 test functions
TypeScript | 61.6 + 66.7 = 128.3 | | 2,014 test cases
caption: Counted in the repository on 23 December 2026, generated code excluded.
```

## What I would do again

1. **Enforce rules with tests, not comments.** The customer-copy test above is the clearest case.
2. **Fail clearly.** A development build with no local server configured refuses to start instead of quietly using production. A verification page that cannot check a signature says "unavailable", never "valid".
3. **Ship small.** Fifty-seven releases means most of them were small, and a small release is quick to check.

Vera is proprietary software of PT Arcon Penta Persada; its source is visible [on GitHub](https://github.com/arcon-external/vera-app). If you are building something similar, or want something like it for your own team, [say hey](/#contact).

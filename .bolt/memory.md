# Project memory

## Product intent & audience

- BillGuard AI: accounting/invoicing app (Vite + React) with dashboard, transaction data, invoice ledger analysis (flagged invoices, duplicates, GST variances), GST calculator, audit evidence, and report exports (CSV + printed/PDF).
- Audience appears to be small-business/Indian-market users: settings capture GSTIN and GST-relevant details.
- Settings scope implemented: company profile (business name required; GSTIN, address, email, phone optional) plus a Gemini API key field for AI-powered chat.

## Brand personality & voice

- Practical, professional accounting conventions (letterhead-style report headers); not yet strongly differentiated.

## Visual design & UX direction

- Header of the dashboard hosts a Settings button (icon-driven).
- Settings UI pattern: modal dialog form; business name required, other profile fields optional, plus a write-only "Gemini API key" field (displayed as dots; once saved, shows "key on file" rather than the value — re-enter to replace).
- Known UX gap: the key-on-file indicator only refreshes on save, not on dialog load — opening Settings may show "no key" until re-saved. Fix (re-check on load) not yet applied.
- Exports follow a letterhead pattern: CSV gets a company header block; PDF report shows company name, GSTIN, address, and contact info at top.
- AI chat is surfaced as "Ask AI Anything" in the app.

## Decisions, constraints & rationale

- Gemini key resolution order in the edge function: (1) server env var `GEMINI_API_KEY` when present, (2) fallback to the write-only key stored in `company_settings` in the database. Either path is server-only; no key ever reaches the browser, logs, or error messages.
- 2026-12-06 verification: `GEMINI_API_KEY` has now propagated to the function runtime secret list (the earlier sync lag is resolved). A duplicate variant secret `Gemini_API_KEY` also exists — harmless; user may remove it for tidiness.
- Gemini authentication uses Google's official `x-goog-api-key` request header; model is `gemini-3.5-flash-lite` (model name lives server-side).
- Auth: browser sends its anonymous app token; platform gateway JWT verification (verify_jwt = true in supabase/config.toml) is the single auth layer.
- End-to-end verification passed (2026-12-06): function active with JWT verification, key server-only, live Gemini call with invoice-ledger context correctly identified the TechMates duplicate SI-118845-DUP / ₹2,53,700 at risk. No key exposure anywhere; no existing features changed.
- Chat uses Gemini (with a snapshot of the invoice ledger as context) when a key resolves; falls back to the built-in rule-based assistant if no key exists, Gemini fails, or Google reports "high demand"/overload — with a visible note of the fallback.
- Company profile persists via the app's database so it survives reloads and feeds report exports.

## Open questions & assumptions

- Original "enter my…" request was ambiguous; broader settings scope (GST rates, bank details, etc.) still unconfirmed.
- Export/reporting details (formats, frequency) not yet specified by the user.
- Whether to fix the Settings key-indicator to refresh on load (offered again after verification; no confirmation yet).
- Whether the `Gemini_API_KEY` variant secret was intentional or should be removed.
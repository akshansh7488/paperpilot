# PaperPilot

PaperPilot is an open-source **private paperwork coach** for Indian small businesses, freelancers, coaching centers, clinics, and student-run teams. It converts receipts, invoices, and transaction exports into organized financial records — **entirely in your browser**, with no cloud upload required.

The current edition is a polished client-side web app that runs directly in the browser. It is designed to be easy to run, easy to understand, and practical to extend into a full-stack AI product.

## What Makes PaperPilot Different

Most "AI paperwork assistants" are cloud receipt scanners with generic chat. PaperPilot takes a different path:

| Generic assistants | PaperPilot |
|---|---|
| Upload receipts to the cloud | **100% on-device** — data stays in your browser |
| Black-box AI extraction | **Transparent rules** — you can see and edit every field |
| One-size-fits-all advice | **Business personas** — coaching center, freelancer, clinic, retail |
| Static due lists | **14-day bill due timeline** — visual payment runway |
| No planning tools | **What-if simulator** — slide to model cost cuts and income boosts |
| Vendor-agnostic | **Vendor pulse** — detects recurring spend patterns |
| Vague "health score" | **Audit readiness** — 4-pillar score for CA handoffs |
| English/US-centric | **India-first** — ₹ formatting, DD/MM/YYYY, WhatsApp paste mode |

## Why PaperPilot

Small businesses often manage invoices, bills, and bank exports manually in WhatsApp chats, folders, notebooks, or scattered spreadsheets. PaperPilot reduces that manual work by turning unstructured paperwork into structured records that can be searched, filtered, analyzed, and exported.

## Features

### Core workflow
- Import receipt or invoice text (including messy WhatsApp forwards)
- Import transaction files in CSV, JSON, XLSX, or XLS format
- Extract vendor, date, amount, document type, category, and payment status
- Review extracted fields before saving
- Dashboard with income, spend, net balance, pending bills, and duplicate-risk score
- Search, filter, export CSV and text reports
- Offline-first local storage

### PaperPilot exclusives (Pilot Deck)
- **Business personas** — tailored savings targets and coaching for your business type
- **Audit readiness score** — completeness, due discipline, duplicate hygiene, savings vs target
- **Bill due timeline** — 14-day visual runway for pending payments
- **What-if simulator** — model expense cuts and income boosts before you act
- **Vendor pulse** — recurring vendor detection and spend concentration
- **Privacy pledge** — no cloud, no account, no training on your data
- **WhatsApp paste mode** — optimized for forwarded Indian receipt text
- **On-device finance coach** — deterministic Q&A (not a paid LLM API)
- **Optional Gen AI** — Ollama (local) or OpenAI-compatible APIs with document-aware context

## Quick Start

```bash
cd paperpilot
npm start
```

Open [http://127.0.0.1:8787](http://127.0.0.1:8787)

The built-in server also **proxies online AI API keys** (OpenAI, OpenRouter, Groq, etc.) so they work from the browser.

Alternatively, open `index.html` directly for offline-only use (Gen AI online keys require `npm start`).

## Gen AI setup (optional)

PaperPilot works fully offline with rule-based coaching. To enable **generative AI with an online API key**:

1. Run `npm start` and open **http://127.0.0.1:8787** (required for online keys)
2. Go to **More → AI settings**
3. Check **Enable Gen AI assistant**
4. Choose provider and paste your **API key**
5. Click **Test connection** → **Save**

### Supported online providers

| Provider | Base URL (auto-filled) | Get key |
|----------|----------------------|---------|
| Groq (Llama 3.3) | `https://api.groq.com/openai/v1` | console.groq.com |
| xAI (Grok 2) | `https://api.x.ai/v1` | console.x.ai |
| OpenAI | `https://api.openai.com/v1` | platform.openai.com |
| OpenRouter | `https://openrouter.ai/api/v1` | openrouter.ai/keys |
| Custom | Any OpenAI-compatible `/v1` URL | Your provider |

Online requests route through a **local proxy** on the same server (fixes browser CORS). Your key stays in browser `localStorage` only.

## Transaction Import Format

PaperPilot can import rows with common columns such as:

- `date`, `transaction_date`, `txn_date`
- `vendor`, `merchant`, `payee`, `party`
- `description`, `narration`, `details`
- `amount`, `total`, `debit`, `withdrawal`, `credit`, `deposit`, `income`
- `category`
- `status`, `payment_status`
- `flow`, `transaction_type`, `direction`

Example:

```csv
date,vendor,description,amount,category,status,flow
2026-03-05,March Coaching Fees,Student fee collection,52000,Revenue,paid,income
2026-03-01,Green Plaza Workspace,Monthly office rent,18500,Rent,pending,expense
```

For XLSX/XLS files, the browser loads SheetJS from a CDN. If you are offline, export the spreadsheet as CSV and upload the CSV instead.

## Project Structure

```text
paperpilot/
  index.html
  styles.css
  app.js
  sample-transactions.csv
  README.md
  ROADMAP.md
  CONTRIBUTING.md
  LICENSE
```

## Advanced Architecture

The project can be extended into a production-grade platform with:

- Frontend: Next.js, TypeScript, Tailwind CSS
- Backend: FastAPI or Node.js
- Database: PostgreSQL with Prisma or SQLAlchemy
- OCR: Tesseract, Google Vision, AWS Textract, or Azure Form Recognizer
- AI: LLM-based extraction, embeddings, and document Q&A
- Storage: Supabase Storage, S3, or Cloudflare R2
- Auth: NextAuth, Clerk, or JWT auth
- Background jobs: Redis queues for OCR and report generation
- Deployment: Vercel, Render/Railway, Neon/Supabase

## Placement Resume Pitch

Built PaperPilot, an open-source paperwork automation platform that imports receipts, invoices, and transaction spreadsheets; extracts structured financial data; analyzes income, expenses, savings rate, and bill due risks; auto-classifies records; supports document Q&A; and exports business reports through a responsive animated browser interface.

## License

MIT License. See `LICENSE`.

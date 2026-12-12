# Meridian Care — Autonomous Healthcare AI Agent

Meridian Care is an autonomous healthcare assistant AI agent built in **Google AI Studio** (`Gemini`) using structured prompt engineering and practical skills gained through **AI** and **Generative AI** coursework. It provides a clinical command center and patient assistant experience across **Web Chat**, **WhatsApp**, **Email**, **CRM**, and **Appointment** workflows.

## Key Capabilities

- **Patient Q&A:** Answers general patient questions in context with active medications, conditions, and allergies (`get_patient_context`).
- **Appointment Scheduling:** Handles appointment requests and scheduling workflows (such as cardiology visits) with patient and clinic state tracking.
- **Medical & Lab Report Analysis:** Analyzes uploaded/sample laboratory reports and updates patient report/visit records.
- **Medication Reminders:** Supports medication reminder workflows and reminder sweeps for active prescriptions (e.g., *Atorvastatin 20mg*, *Metformin ER 500mg*).
- **Emergency Triage Escalation:** Flags urgent symptoms and routes emergency cases into an escalation workflow.
- **Longitudinal Health Summaries:** Generates structured health summaries across communication channels and CRM activity logs.

## Integrations & Architecture

- **Frontend UI (`src/`, `index.html`):** Agent Console, Patient Clinical Profile (`Visits`, `Medications`, `Reports`), channel simulation (`Web Chat`, `WhatsApp`, `Email`), and tool execution traces.
- **Backend & Agent Workflow (`server.ts`, `server/`, `data/clinic-state.json`):** Express server, autonomous Gemini agent orchestration, integration handlers, and clinic/patient state store.
- **External Channels & Systems:**
  - WhatsApp (`WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`)
  - Email Webhook (`EMAIL_WEBHOOK_URL`)
  - CRM Webhook (`CRM_WEBHOOK_URL`)
  - Appointment System & Clinic State

## Environment Variables & Security

Create a local `.env` file based on `.env.example` (do **not** commit real secrets or `.env` to Git):

```env
WHATSAPP_API_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_VERIFY_TOKEN=
EMAIL_WEBHOOK_URL=
CRM_WEBHOOK_URL=

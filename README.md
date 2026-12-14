# EstateConnect AI — Backend

NestJS + TypeScript + Sequelize + MySQL backend starter for a multi-company real estate AI receptionist platform.

## Requirements

- Node.js 20+
- MySQL 8+
- npm

## 1. Install

```bash
npm install
```

## 2. Configure environment

Copy `.env.example` to `.env`, create a MySQL database and update `DATABASE_URL`.
Generate a strong random `JWT_SECRET`. Never commit `.env`.
Set `LOGBOOK_URL` to your Logbook server URL and `LOGBOOK_SECRET_KEY` to its
ingest secret. Both are required by the API, database sync and seed commands;
keep the secret only in the local environment and never commit or expose it to
the frontend.
For Visual/Voice calls, set `NUANCELABS_API_KEY`; `NUANCELABS_BASE_URL` is optional
and defaults to `https://api.nuancelabs.ai`. The key stays on the backend.
Nuance sessions expose tenant-scoped `search_properties`, `open_property`, and
`book_appointment` tools. The assistant opens a listing's full customer page only
after an explicit request and only for a currently published listing shown in the
chat. Appointment requests require visitor details and explicit confirmation, are
created as pending 60-minute appointments, and appear in the company's Appointments
workspace for confirmation.
For text receptionist replies, set `OPENAI_API_KEY`; `OPENAI_MODEL` is optional and
defaults to `gpt-4o-mini`. OpenAI requests run on the backend, where the model can
search only published and available listings belonging to the active chat session's
company and create pending appointments only after explicit visitor confirmation.
Provider usage may incur charges.

## Logging

The backend sends NestJS framework and application logs, plus HTTP request
summaries, through `logbook-client` to the configured Logbook ingest endpoint.
The request log records method, route template, response status and duration;
it deliberately excludes query strings, headers, IP addresses and request or
response bodies. Database seed and sync success/failure messages use the same
client. Log records include the application, service, environment, severity and
timestamp. The client batches logs, retries failed deliveries in memory and
retains up to 5,000 queued entries while the endpoint is unreachable. SQL
statement logging remains disabled to avoid sending customer data in queries.
Configuration/startup errors that occur before the client can be initialized
are reported to stderr; the server will not start without both Logbook settings.

Example database:

```sql
CREATE DATABASE estateconnect CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## 3. Create database tables

The backend uses Sequelize models in `src/database/models.ts`. On startup, Sequelize
connects to the configured MySQL database without changing its schema. To create any
missing tables for a fresh database, run:

```bash
npm run db:sync
```

For the existing XAMPP database, `DATABASE_URL` should point to its MySQL host,
port, database name, and credentials. The app uses that same setting for Sequelize.

To insert the optional demo workspace:

```bash
npm run db:seed
```

## 4. Start API

```bash
npm run start:dev
```

Base URL: `http://localhost:3089/api/v1`

## Current API routes

- `POST /auth/register` — creates a user, company, owner membership and default AI settings in one transaction.
- `POST /auth/login`
- `GET /company/profile` — authenticated workspace profile and company settings.
- `PATCH /company/profile` — updates company contact details, location, and workspace timezone (owner/admin only).
- `GET /team` — lists members and invitations for the authenticated workspace.
- `POST /team/invitations` — creates a seven-day, one-use invitation link for an admin or agent.
- `DELETE /team/invitations/:id` — revokes a pending or expired invitation.
- `PATCH /team/members/:id/role` — updates a non-owner member's role with owner/admin restrictions.
- `PATCH /team/members/:id/status` — suspends or reactivates a non-owner member.
- `GET /auth/invitations/:token` — returns safe details for an active invitation link.
- `POST /auth/accept-invitation` — accepts an invitation, creates or verifies the account, and starts a workspace session.
- `POST /customer-auth/signup` and `POST /customer-auth/login` — create and authenticate public customer accounts.
- `GET /customers/me` — returns the signed-in customer profile.
- `GET /customers/me/favorites`, `POST /customers/me/favorites/:propertyId`, and `DELETE /customers/me/favorites/:propertyId` — manage saved public listings.
- `GET /customers/me/bookings` and `POST /customers/me/bookings` — view and request property inspections linked to the signed-in customer.
- `GET /properties?q=...` — authenticated tenant-scoped property list.
- `POST /properties` — creates a draft property.
- `PATCH /properties/:id` — edits a property belonging to the authenticated workspace.
- `PATCH /properties/:id/status` — publishes, unpublishes, archives, or updates availability.
- `GET /leads?q=...&status=...` — authenticated workspace leads, searchable by contact/location and filterable by pipeline status.
- `POST /leads` — creates a lead for the authenticated workspace.
- `PATCH /leads/:id/status` — updates a workspace lead's pipeline status.
- `GET /conversations?q=...&status=...&channel=...` — lists recent tenant-scoped conversation summaries.
- `GET /conversations/:id/messages` — reads message history for a workspace conversation.
- `POST /conversations/:id/messages` — records an agent reply to a website conversation.
- `PATCH /conversations/:id/status` — updates a workspace conversation status.
- `GET /ai/settings` — returns the authenticated workspace's receptionist configuration.
- `PATCH /ai/settings` — updates assistant profile, modes, coverage hours and handoff settings.
- `GET /appointments?q=...&status=...` — lists tenant-scoped appointments with optional search and status filters.
- `POST /appointments` — schedules an appointment for a workspace lead and optional property.
- `PATCH /appointments/:id` — reschedules an active appointment or updates its property and notes.
- `PATCH /appointments/:id/status` — changes a workspace appointment's status.
- `POST /ai/chat` — generates an authenticated workspace reply using the configured OpenAI model.
- `GET /public/ai/settings` — returns visitor-safe greeting, assistant name, default mode and handoff availability.
- `GET /public/properties` — lists published, available properties from active workspaces, with search, filters, sorting and pagination.
- Bedroom filters and AI searches fall back to bedroom counts stated in listing titles or descriptions when the numeric field is missing.
- `GET /public/properties/:id` — returns an individual listing only while it remains published and available.
- `GET /public/properties/:id/availability?date=YYYY-MM-DD` — returns inspection time slots based on existing appointments.
- `POST /public/ai/sessions` — creates a visitor chat session.
- `POST /public/ai/sessions/:id/messages` — generates a receptionist reply, searches published company listings, opens a requested listing page, and can submit a visitor-confirmed pending appointment request.
- `GET /public/ai/sessions/:id/messages` — restores the customer-visible transcript and saved listing cards for a website chat.
- `POST /public/ai/sessions/:id/transcripts` — records a completed customer or assistant voice transcript turn.
- `GET /public/ai/sessions/:id/agent-messages` — returns agent replies for the active website session.
- `POST /public/ai/sessions/:id/handoff` — records a visitor's contact for follow-up.
- `POST /public/ai/nuance-token` — mints a short-lived NuanceLabs browser token.
- `POST /public/ai/sessions/:id/tools` — runs allowlisted, tenant-scoped NuanceLabs listing search, listing-page navigation, and appointment booking tools.

Send `Authorization: Bearer <accessToken>` to protected routes. The token carries the active company context. The API verifies the membership in the company profile service; continue applying membership checks and tenant scoping to every new service method.
After adding the team invitation model, run `npm run db:sync` once to create the
`company_invitations` table. Invite links are returned to workspace admins for
manual sharing; configure an email delivery provider separately if email invitations
are required.
After adding customer accounts, run `npm run db:sync` to create the customer,
saved-property and booking-history tables.
Run `npm run db:sync` after adding the AI chat listing snapshots to create the
`message_metadata` table.

## Required next implementation work

1. Add a company-switch endpoint for users who belong to multiple workspaces.
2. Add membership verification to a reusable guard/interceptor and ensure every service verifies active membership (not just a signed token claim).
3. Add automated tests for tenant-scoped appointment operations and overlap prevention.
4. Add WhatsApp webhook signature verification, queues, subscription enforcement, audit logs, rate limiting and automated tests before production.
5. Add tenant-safe composite foreign keys or equivalent service validation for cross-company relationships.

## Security notes

- Never trust `companyId` from request bodies.
- Keep provider secrets on the backend.
- Add rate limiting, email verification, password reset, refresh-token rotation and production logging.
- Do not expose this starter as production-ready without security review and integration tests.

## Team Members

EstateConnect AI was developed by:

| Name | Role | Responsibilities |
|---|---|---|
| Julius Victor Bassey | Founder & Full-Stack Developer | Product development, frontend and backend implementation, database architecture, AI integration and system design. |

## AI Tools Used

The following AI tools were used during the development of EstateConnect AI:

| AI Tool | Purpose |
|---|---|
| ChatGPT (OpenAI) | Product planning, technical architecture, development guidance, debugging assistance and documentation. |
| Claude (Anthropic) | Software development assistance, code generation, frontend/backend implementation guidance and code refinement. |
| NuanceLabs | Intended integration for the AI receptionist's visual avatar and voice interaction experience. |

### AI Usage Disclosure

AI tools were used to assist with product planning, software development, code generation, technical problem-solving and documentation.

The project architecture, implementation decisions, integration and testing are reviewed as part of the development process.

NuanceLabs is intended to power the visual and voice-based AI receptionist experience, while text chat provides an alternative interaction method.
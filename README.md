# SetMyTrend dashboards

The Client, Manager and Founder dashboards share one workspace. Reviewers can follow a piece of content from scheduling through client feedback and see the impact on the team's work queue.

| Dashboard | What you can do |
| --- | --- |
| Client | See the assigned brand's calendar, preview reels and posts, approve revisions, request changes, review sample ad performance, and download invoices, receipts and monthly reports. |
| Manager | Assign Marketing and Tech work, handle deadlines and requests, manage scheduling, review ad budgets, and record invoices and payments. |
| Founder / CEO | Monitor collections, expenses, team performance, portal activity and renewal dates. Preview client records and send private requests to managers. |

The project uses fictional data. Publishing, advertising, billing and payments are simulated. There is no connection to a live Meta account or a production database.

## Review the new features

- **Client → Overview** shows reminders for the signed-in brand. Select a reminder to open the post. Pause a Reel and mark the current time or tap an image, then submit feedback. After the manager revises the post, open **Compare versions**. The history starts with the first version saved by this release.
- **Client → Ads & spend** includes a monthly PDF with spend, impressions, leads, the previous period, recommendations and links. The first comparison uses a labelled sample. Subsequent comparisons use the last saved snapshot from the previous month when available. Managers supply the recommendations and live URLs under **Planning → Client reports**. Without a note the portal labels its suggestion. **Billing** offers invoice and receipt PDFs.
- **Manager → Planning** provides response deadlines, team lead notifications, weekly capacity, time entries and a publishing queue. The assignment form projects open hours through the next six days plus today. Blocked and overdue tasks stay escalated until the work is updated. Managers can assign and resolve incidents. The demo also flags elapsed schedules and missing creative references.
- **Founder → Insights** projects cash for today and the next 29 days. Set the opening balance, expected payment dates and planned expenses. Overdue balances need a new expected date. Contribution equals collected fees minus direct allocations and recorded hours at current staff rates. Sample rates default to ₹500 per hour. Client media costs are excluded. Planned expenses and client cost allocations are separate from the expense ledger.
- **Founder → Insights → Retention** tracks account events and real review sign-ins by month. Create a dated, private follow-up for the team lead. Client previews remain read-only. **Launch checks** tracks manual review and shows recent actions by role.

Reminders and alerts appear in the app. The review uses sample creatives, editable sample ad results and a shared key per role or brand. The checklist does not activate individual accounts, MFA, email delivery, Meta publishing, automatic ad imports or payment services. The PDF documents are for review only.

## Public demo

Share **/demo/** to let visitors switch between the Client, Manager and Founder dashboards without signing in. This view is read-only and uses its own fictional records. The private review and public demo use distinct Durable Objects. Only bundled sample artwork is available under the public media path.

To update what viewers see, sign in to the private Manager or Founder dashboard, open the profile menu, and choose **Edit public demo**. Save only fictional information in this mode. Anyone with the link can see demo changes, including staff notes. Open demo pages refresh automatically. Return to the private dashboard to work on private records.

## Run locally

Use Node.js 24 and pnpm 11. From the repository root, run

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm dev
```

Open the local links printed by the last command. Each link signs in to one role or sample brand. The local server binds to `127.0.0.1` on port 8787 by default. Set `PORT` to choose a different port. Access keys and local demo data are temporary. Press Ctrl+C to stop the server.

To try the workflow, open the Manager and Oak & Linen links in separate tabs. Request a change to a scheduled post as the client, then open **Priorities → Client changes** as the manager. Use **Outlook** in the Founder dashboard to send an internal request. Staff previews stay read-only.

## Build and test

- `pnpm build` generates the Worker, asset manifest and static files in `runtime/cloud/`.
- `pnpm test` runs the role and approval tests, builds the Worker and exercises it in Miniflare, including a storage restart.
- `client/` contains the portal and its media. `roles/` contains the staff dashboards and their reports. `approval/` and `workspace.mjs` implement the shared workflow. `fixtures/` contains the demo records and SQLite schema.

## Cloudflare deployment

Use a separate review Worker. Bind `ASSETS` to `runtime/cloud/assets/` with Worker-first routing so access checks run before media is served. Use `runtime/cloud/worker.mjs` as the entry point. Bind `STUDIO` to the `Studio` class using SQLite-backed Durable Object storage. For a new deployment, create the class once in the initial migration. Retain the existing namespace when updating.

For a **new** review site, run `node cloud/access.mjs https://your-review-host.example/`. Set the Worker secret `REVIEW_HASHES` to the contents of the generated `runtime/cloud/access-hashes.json`. Keep the generated launcher and keys private. When updating a configured site, preserve the existing secret. Each session lasts eight hours. Generating a new set of keys does not change a deployed Worker.

The repository excludes review keys, local sessions, generated builds and the legacy office archive. Use fictional data only. The shared review keys are intended for demonstrations.

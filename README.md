# SetMyTrend dashboards

The Client, Manager and Founder dashboards share one workspace. Reviewers can follow a piece of content from scheduling through client feedback and see the impact on the team's work queue.

| Dashboard | What you can do |
| --- | --- |
| Client | See the assigned brand's calendar, preview reels and posts, approve revisions, request changes, review sample ad performance, and download invoices, receipts and monthly reports. |
| Manager | Assign Marketing and Tech work, handle deadlines and requests, manage scheduling, review ad budgets, and record invoices and payments. |
| Founder / CEO | Monitor collections, expenses, team performance, portal activity and renewal dates. Preview client records and send private requests to managers. |

The project uses fictional data. Publishing, advertising, billing and payments are simulated. There is no connection to a live Meta account or a production database.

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

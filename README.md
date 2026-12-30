# SetMyTrend dashboards

The Client, Manager and Founder dashboards share one workspace. Reviewers can follow a piece of content from scheduling through client feedback and see the impact on the team's work queue.

| Dashboard | What you can do |
| --- | --- |
| Client | See the assigned brand's calendar, preview reels and posts, approve revisions, request changes, review sample ad performance, and download invoices, receipts and monthly reports. |
| Manager | Assign Marketing and Tech work, handle deadlines and requests, manage scheduling, review ad budgets, and record invoices and payments. |
| Founder / CEO | Monitor collections, expenses, team performance, portal activity and renewal dates. Preview client records and send private requests to managers. |

The review uses fictional data. Publishing, advertising, billing and payments are simulated. The optional reporting adapters are inactive without separate server-side credentials.

## Review the new features

- **Client → Overview** shows reminders for the signed-in brand. Select a reminder to open the post. Pause a Reel and mark the current time or tap an image, then submit feedback. After the manager revises the post, open **Compare versions**. The history starts with the first version saved by this release.
- **Client → Ads & spend** includes a monthly PDF with spend, impressions, leads, the previous period, recommendations and links. The first comparison uses a labelled sample. Subsequent comparisons use the last saved snapshot from the previous month when available. Managers supply the recommendations and live URLs under **Planning → Client reports**. Without a note the portal labels its suggestion. **Billing** offers invoice and receipt PDFs.
- **Manager → Planning** provides response deadlines, team lead notifications, weekly capacity, time entries and a publishing queue. The assignment form projects open hours through the next six days plus today. Blocked and overdue tasks stay escalated until the work is updated. Managers can assign and resolve incidents. The demo also flags elapsed schedules and missing creative references.
- **Founder → Insights** projects cash for today and the next 29 days. Set the opening balance, expected payment dates and planned expenses. Overdue balances need a new expected date. Contribution equals collected fees minus direct allocations and recorded hours at current staff rates. Sample rates default to ₹500 per hour. Client media costs are excluded. Planned expenses and client cost allocations are separate from the expense ledger.
- **Founder → Insights → Retention** tracks account events and real review sign-ins by month. Create a dated, private follow-up for the team lead. Client previews remain read-only. **Launch checks** tracks manual review and shows recent actions by role.

## Channel performance

In the client portal, select any Overview metric to open **Ads & spend** or **Billing**. The counts above upcoming content open **Calendar** or **Requests** filtered by status. The Requests badge counts posts awaiting approval or changes, including posts without comments. Select a channel under **Channel insights** to see its report. The selected dates carry back to Overview and the Meta Ads summary in Ads & spend. The monthly budget and invoice balance keep their own periods. The client demo starts with this month when there is no saved report or date preference.

Open **Insights** in the client portal or **Performance** in the manager dashboard. Use the date selector for today, yesterday, this or last week, the last 7, 15 or 30 days, the last 28 full days, this or last month, and this or last year. Select the calendar button to enter any inclusive range of up to 366 days. Weeks start on Monday in India time. Today is in progress. The report compares the preceding equal-length interval when data exists. The chart groups results by day, week or calendar month. The first four available metrics and three top items are visible first. Expand the details for audience or delivery metrics. Spend is in INR. A messaging conversation is separate from a qualified lead or a sale. Reach is never added across platforms.

Select **Download PDF** next to the dates for one combined client report. The file includes Instagram, Facebook, YouTube and Meta Ads, regardless of which tab is open. Managers and employees select a client first. The dashboard checks access again and builds the PDF in the browser. Missing channels are named in the file. If all four lack coverage, select another date range. The separate monthly ad and billing downloads remain available.

The public examples are available at `/demo/client/#performance`, `/demo/manager/#performance` and `/demo/employee/`. They use fictional data. In the private review, the founder owner can select **Insights → People & access → Invite person → Employee** and choose a team member. The employee receives a read-only view with staff MFA. Each request checks current assignments and enabled client status. Reassignments remove the previous employee's access on the next request.

### Load a report

1. In the private Manager dashboard, open **Meta ads → Map accounts**. Add test IDs for the channels you need. Meta mappings require a permission expiry date. YouTube accepts a channel ID independently.
2. In **Performance**, choose a client and source, then **Update data**. Choose the first and last reporting dates. Download the JSON template, fill the available fields, and import it. Keep the ID as a string. For ads use INR in rupees. A new report replaces only the same brand, channel, start and end date. Prior results can come from a stored period or the template's previous totals. A legacy file without a start date represents the 28 days ending on its specified end date.
3. Enter views for social channels or spend for ads. Leave unknown fields null. For date filtering, include optional `daily` arrays of additive measures with one value per calendar date, oldest first. For a three-day report, `{"views":[12,15,22]}` represents 49 views. Each series must reconcile to its total. Weekly arrays in older 28-day files still work. Optional `top` takes up to ten objects containing a title with views or, for ads, conversations in `chats` plus optional spend. The report may include a top city, age band, traffic source and source share in percent. Use aggregated figures only. Only periods with complete coverage are shown. Exact-range reports take precedence. Other dates use daily values or whole non-overlapping periods and exclude metrics that cannot be added, such as unique reach. Select a saved report if detailed data for a custom range is unavailable.
4. Check the assigned client and employee. Saving a report removes sample results from that brand's performance view. Missing channels stay empty. The separate monthly ad ledger, budgets and billing records remain unchanged.

### Optional read-only API requests

Only an authorized operator should configure the Worker secret `REPORT_SOURCES` in an isolated deployment with appropriate access controls. Keep real credentials and customer data out of this demo. The secret is JSON keyed by the internal client ID, then `instagram`, `facebook`, `youtube` or `ads`. Each entry holds an exact string `id` and a server-side bearer `token`. Meta entries also require a supported Graph API `version`. Never put tokens in the dashboard, report files or Git.

The manager can request a fetch when the source ID matches the saved mapping. The adapters read Facebook Page Insights, Instagram professional insights via Facebook Login, Meta Ads Insights and YouTube Analytics with optional video titles via YouTube Data. Requests run on demand. Token issuance, renewal and scheduled background synchronization are external to this pilot. Optional fields depend on account permissions and source availability. A failed primary request keeps the previous report. Adapter tests use simulated upstream responses.

## Private pilot

Use fictional records and test authenticator profiles. This review does not send email, contact Meta or take payments. The launch checklist records manual sign-off only.

1. Sign in with the existing founder owner key. In **Insights → People & access**, invite a person to one client brand, the Manager workspace for both teams, or Founder reporting. Privately share the one-time code. It expires in ten minutes. Personal staff accounts set up a time-based authenticator on first sign-in. Five failed attempts lock the challenge. Issue another code for the next session. Reset an authenticator only after independently verifying the recipient.
2. **Revoke** cancels that person's code and sessions, including future private media requests. Previously downloaded files stay with the recipient. Shared keys are independent. Pause the shared key for each brand or the manager role to close those sessions and require personal sign-in. Keep the founder owner key private. It retains access to recovery controls and does not use a second factor.
3. In **Manager → Meta ads**, enter fictional numeric IDs for each brand. Mark permissions checked and record the expiry date. **Import results** accepts tab-separated spreadsheet cells. Use **Use example rows** to try it. Row one contains the ad account ID, YYYY-MM and INR. Each subsequent row contains campaign name, platform, status, spend in rupees, impressions and leads. The import replaces that client's campaign list and clears unverified prepaid funds. The manager can still edit sample ads manually. Review source dates in the client report or under **Founder → Insights → Launch checks**.
4. Send a new post for approval. After the client approves, select **Manager → Planning → Publishing → Queue demo**. A Cloudflare alarm checks the exact approved version at the selected IST time. A change request or revision places it on hold. If the mapped permissions have expired, resolve the issue and retry. Completed simulations appear in the client calendar and the manager's history. No post goes live.
5. Under **Manager → Billing**, record a partial payment and choose **Correct total**. Explain the adjustment. Check the new client PDF, unchanged receipt and the founder's **Finances** ledger. Corrections cannot reduce an invoice below money received. All documents are samples.
6. **Founder → Insights → Launch checks** shows the latest 40 of up to 200 logged activities. Private personal changes use the assigned email. Shared sessions use the role. Access records and authenticator secrets remain separate from workspace snapshots. Tests restore a sample workspace to a fresh SQLite database. Automated production backups and a retention policy still require setup.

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

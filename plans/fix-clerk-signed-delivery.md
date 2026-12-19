# Restore Clerk webhook processing
- Task: Handle signed production events on the portal API
- Status: IMPLEMENTED - AWAITING STEPHEN CONFIRMATION
- Created: 2026-12-19
- Updated: 2026-12-19
- Workspace: pythonhero1/clientportal

## 1 Task
Return 200 for successfully processed Clerk deliveries while rejecting invalid signatures.

## 2 Applicable memory
D-3, memory/decisions.md: "Public registrations require approval; verified invitations activate assigned access; controlled initial Owner setup; mandatory privileged MFA and optional Client MFA."
P-1, memory/patterns.md: "Record implementation and verification evidence; only Stephen confirms completion."

## 3 Affected files
Modify apps/api/src/webhooks/clerk-webhook.service.ts (original lines 11-48, 61-63, 193-195) and its clerk-webhook.service.spec.ts tests. Add this plan.

## 4 Contract status
Existing POST /api/webhooks/clerk from Clerk via Svix to Nest. Verify the original signed body before parsing. Keep the existing success response, envelope type/data, and signature rejection. Do not change keys, event subscriptions, schema or the frontend.

## 5 Scope and acceptance
Stephen requested "the deliveries for the test sign-ups succeeded (2xx)". Reproduce the failure, test a signed registration, invalid deliveries and retries, verify the new deployment, then check the original registration deliveries.

## 6 Ordered steps
1. Compare Render errors with the installed SDK and a signed fixture.
2. Separate verification and parsing, validate the user data needed for writes, and preserve already linked accounts on delayed registrations.
3. Run focused tests and type checks. Release the API change on main. Confirm Render and database health.
4. Verify the matching Clerk deliveries using one replay per failed message if needed. Do not approve or delete users.
5. If the API regresses, revert the isolated change and redeploy the previous release. No database migration.

## 7 Objections
- Blocker: accepting an unsigned request. Retain fail-closed verification outside tests.
- Serious: old deliveries could overwrite manually synced records or post duplicate alerts. Confirm an already linked user requires no registration writes.
- Serious: malformed payloads can throw before routing. Reject invalid event data before writes.

## 8 Verdict
Ready within the approved webhook repair. No change to approval policy.

## 9 Approval
2026-12-19. Stephen answered "yes please" to investigating and fixing the production webhook failure.

## 10 Execution log
Render reported a TypeError reading type in processWebhook. With svix 2.8.0 a valid signature returned undefined and a modified body was rejected. Before the fix, 9 tests failed. After the fix, 11 focused Vitest tests passed and the isolated TypeScript build passed against the generated Prisma client. A local Nest HTTP check with a simulated database returned 400 for an altered body and 200 for both a new pending registration and a retry after suspension. Only one user write occurred. Confirm the deployment, health and original deliveries after release.

## 11 Deviations
None.

## 12 Memory changes
Reviewed existing decisions and patterns. No new policy decisions.

## 13 Stephen confirmation
Pending a successful delivery and Stephen's confirmation.

## 14 Integration and handoff
Render os-portal-api serves the existing Clerk Production endpoint. Review Message Attempts in Clerk and confirm clients retain their previous access status.

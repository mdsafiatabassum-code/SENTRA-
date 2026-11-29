# SENTRA Firestore Security Specification

## 1. Data Invariants
1. Every `/users/{userId}` document and all subcollections (`contacts`, `journeys`, `emergencies`, `incidents`, `checkins`, `rehearsals`) belong strictly to `userId` (`request.auth.uid == userId`), with `request.auth.token.email_verified == true` for writes.
2. Document IDs in path variables (`{userId}`, `{contactId}`, `{journeyId}`, `{emergencyId}`, `{incidentId}`, `{checkinId}`, `{rehearsalId}`, `{shareCode}`, `{relayId}`) must pass `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, length <= 128).
3. All `create` payloads enforce exact required + allowed keys (`hasAll` and `hasOnly`), preventing shadow fields.
4. All `update` payloads run the entity validator AND `affectedKeys().hasOnly(...)` action branches while keeping `ownerId`, `id`, and `createdAt` immutable.
5. Terminal statuses (`arrived_safely`, `cancelled`, `resolved`) lock further state transitions on `journeys`, `emergencies`, and `rescueRelays`.
6. Timestamps (`createdAt`, `updatedAt`) must equal `request.time` (`serverTimestamp()`).
7. Bounded arrays (`sharedWithContactIds <= 20`, `selectedContactIds <= 20`, `contactResponses <= 20`, `timeline <= 40`, `relayUpdates <= 30`, `attachmentNames <= 10`, `evidenceItems <= 20`, `selectedActions <= 10`, `allowedContactEmails <= 20`) prevent unbounded payload attacks.
8. `/sharedJourneys/{shareCode}` and `/rescueRelays/{relayId}` are readable only by the owner or an authenticated, email-verified user whose email is explicitly listed in `allowedContactEmails`. On `/rescueRelays/{relayId}`, authorized trusted contacts are restricted strictly to Tier-2 response updates (`contactResponses`, `timeline`, `relayUpdates`, `primaryResponderName`, `updatedAt`) and cannot alter `ownerId`, `status`, `locationLabel`, or `allowedContactEmails`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B attempts `get(/users/userA/rehearsals/r1)`.
2. **Owner Spoofing on Create**: User B creates `/users/userB/rehearsals/r1` with `ownerId: "userA"`.
3. **Shadow Field Injection**: User A creates `/users/userA/incidents/inc1` with an extra `isAdmin: true` field.
4. **Unverified Email Write**: Unverified account (`email_verified: false`) writes `/users/userA/rehearsals/r1`.
5. **ID Poisoning**: User A writes `/rescueRelays/` with a 500-char ID containing `/../`.
6. **Client Timestamp Forgery**: User A writes `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **Terminal State Re-opening**: User A updates a `RescueRelay` from `status: "resolved"` back to `"active"`.
8. **Immutable Owner Mutation**: User A updates `ownerId` on an existing `EmergencyEvent` or `RescueRelay`.
9. **Array Exhaustion**: User A creates `RescueRelay` with 50 entries in `contactResponses` or `timeline`.
10. **String Size Poisoning**: User A creates `IncidentReport` with a 50KB `description` exceeding `4000` chars.
11. **Unauthorized Rescue Relay Scrape**: User C attempts `list(/rescueRelays)` without matching `ownerId` or `allowedContactEmails`.
12. **Contact Escalating Relay Status**: Authorized contact attempts to update `status` or `locationLabel` on `/rescueRelays/{relayId}` instead of only response fields.

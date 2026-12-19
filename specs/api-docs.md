# API Documentation

## Goal

Help developers understand the local Mediateka API, sign in and try real requests in Swagger UI. Provide the same API contract for import into other tools.

## Done When

### Access and portability

- [x] Starting the API also serves Swagger UI at `http://localhost:3000/docs` and the downloadable specification at `http://localhost:3000/docs/openapi.yaml`. Both open without signing in.
- [x] Changing the configured port moves both paths and all interactive requests to the same API host and port without browser configuration.
- [x] Swagger UI prominently links to the download. Both use `docs/openapi.yaml` as their single source.
- [x] The downloadable OpenAPI specification passes local validation and can be successfully imported into Postman as a collection.
- [x] The documentation contains only approved demo credentials and synthetic examples. It exposes no private records, secrets or real session tokens.

### API coverage

- [x] The English documentation covers all nine operations and their successful responses.

  | Operation             | Success        | Session required |
  | --------------------- | -------------- | ---------------- |
  | `POST /auth/register` | 201 User       | No               |
  | `POST /auth/login`    | 200 User       | No               |
  | `POST /auth/logout`   | 204 No Content | No               |
  | `GET /auth/me`        | 200 User       | Yes              |
  | `GET /media`          | 200 Media page | Yes              |
  | `POST /media`         | 201 Media item | Yes              |
  | `GET /media/{id}`     | 200 Media item | Yes              |
  | `PATCH /media/{id}`   | 200 Media item | Yes              |
  | `DELETE /media/{id}`  | 204 No Content | Yes              |

- [x] Each operation documents its purpose, session requirements, parameters, request and response schemas where applicable, required and optional fields, defaults, allowed values and validation rules. Examples show valid requests and actual success response shapes. Both 204 responses have empty bodies.
- [x] User responses show only `id` and `email`. Media items show `id`, `title`, `type`, `status`, `rating`, `completedAt`, `createdAt` and `updatedAt` with accurate types, timestamps and nullability.
- [x] Each operation lists every applicable error status, its cause, triggering conditions, response schema and representative JSON matching the API's fields and messages. The documentation covers every case in Edge Cases.
- [x] All nine operations support **Try it out** against the running local API. Requests use the local database and persist changes even for the demo account.
- [x] Swagger UI prominently displays this exact warning.

  > Warning: Requests executed through Swagger UI modify the local database. Changes are persistent, and deleted records cannot be recovered.

### Authentication & Session Management

- [x] An introductory section titled **Authentication & Session Management** explains that registration and login start a seven-day session. The browser automatically shares the `session` cookie across requests in the same profile for the same host. No manual copying or entry is needed.
- [x] The section explains how to check the active account, sign out and sign in again after expiry. It covers the session outcomes in Edge Cases.
- [x] The default login example uses `demo@example.com` and `password123`. **Try it out → Execute** signs in to the seeded demo account without typing. Developers can replace both values with their own credentials.
- [x] The registration example uses `newuser@example.com` and `password123`. It explains email uniqueness, the eight-character password minimum, automatic sign-in and local account persistence.

### Quick Start

- [x] The introductory **Quick Start** section presents this sequence in order.

  1. Open Swagger UI.
  2. Expand POST /auth/login.
  3. Click Try it out.
  4. Use the provided demo credentials.
  5. Click Execute.
  6. Verify authentication using GET /auth/me.
  7. Retrieve media items using GET /media.
  8. Sign out using POST /auth/logout.

### Media requests

- [x] GET, PATCH and DELETE on `/media/{id}` require an initially blank `id`. Each explains how to obtain it from `GET /media` or the response to `POST /media`. PATCH and DELETE recommend creating a separate test item first.
- [x] **Try it out** offers four named `POST /media` examples with short English descriptions.

  1. Supply only the required title and type.
  2. Create an `in_progress` item.
  3. Create a `completed` item without a rating.
  4. Create a `completed` item with a rating.

- [x] **Try it out** offers five named `PATCH /media/{id}` examples with short English descriptions. Each identifies any required starting state.

  1. Change the title or type.
  2. Switch to `in_progress`.
  3. Complete an item and rate it.
  4. Change only the rating of an already completed item.
  5. Return a completed item to `planned` and show that `rating` and `completedAt` become null.

- [x] Together, the examples use realistic, valid test data for `book`, `movie`, `series` and `game` and succeed under the stated conditions.

### Media list

- [x] `GET /media` request and response examples cover omitted parameters (defaults of `page=1` and `perPage=20`), each `status` filter (`planned`, `in_progress`, `completed`), custom page and page size, and filtering with pagination.
- [x] The documentation defines `items` as the requested slice, `page` as the requested page number and `perPage` as the page size. It shows newest first by `createdAt`, breaking ties by descending `id`.
- [x] Examples show that `totalItems` counts all of the owner's matching items before pagination and `totalPages` rounds `totalItems / perPage` up. They include empty results, out-of-range pages and invalid filter and pagination requests.

### Browser verification and privacy

- [x] With dependencies installed and the API running, a browser with external network access blocked and localhost reachable loads the page, download, examples, scripts, styles, fonts and icons. The Quick Start and authenticated media requests work offline.
- [x] DevTools Network or an equivalent browser trace shows zero external requests during loading, download, authentication and interactive use, including attempts to contact CDNs, validators or analytics services.
- [x] Browser checks confirm that existing validation and access rules hold. Users can only list, count, read, change and delete their own items. Public documentation grants no access to private data.
- [x] Verification creates separate temporary media items, reads, edits and deletes them, and leaves no temporary items behind. Original demo items remain unchanged and verification creates no unnecessary accounts in the demo database.

### Project documentation

- [x] The English **API Documentation** section in `README.md` links to Swagger UI and the download, identifies `docs/openapi.yaml`, and explains startup, demo login and a first protected request with an example.
- [x] The Docs section of AGENTS.md explicitly requires docs/openapi.yaml to be updated in the same commit whenever an API endpoint is added, modified, or removed.

## Edge Cases

### Authentication and errors

- **Missing, invalid or expired session.** A protected request returns 401 with `Unauthorized`. Media authentication precedes field validation. Signing in again restores access.
- **Logout with or without an active session.** Logout clears the cookie and returns 204. An active session ends.
- **Repeated registration.** Emails are lowercased. A taken address returns 409 with `Email is already taken`. To register again, manually change the example email.
- **Invalid credentials.** An invalid email format, a registration password shorter than eight characters or an empty login password returns 400. For valid input, an unknown email and an incorrect password both return 401 with `Invalid email or password`.
- **Invalid input.** A 400 response contains `message` and `errors` with arrays of messages by field. Malformed JSON and whole-body errors use `errors.body`. Unknown fields in validated request bodies produce field errors.
- **Other errors.** Non-400 errors contain `message`. Unexpected server failures return 500 with `Internal server error`.

### Media and ownership

- **Invalid ID.** An ID must resolve to an integer from 1 through 2147483647. Invalid values return 400.
- **Missing or foreign item.** For a valid request, GET, PATCH and DELETE return the same 404 with `Media item not found` in either case. Foreign items remain unchanged.
- **Creation and edits.** Titles must contain 1–100 characters after trimming. Missing required creation fields, invalid types or statuses and empty updates return 400. Duplicate entries are allowed. Omitted creation status defaults to `planned`.
- **Rating eligibility.** A supplied rating returns 400 unless it is an integer from 1 through 5 and the resulting status is `completed`. This includes attempts to clear a rating with null. PATCH uses the resulting status, retaining the current status when omitted.
- **Completion.** Entering `completed` records the current time. A rating is optional. Edits that keep the item completed preserve its completion time and any omitted rating. A rating cannot be cleared separately.
- **Reopening.** Leaving `completed` without supplying a rating clears both the rating and completion time. Completing the item again records a new time.
- **Invalid list parameters.** An unsupported status, a non-integer page or page size, a page below 1 or a page size outside 1–100 returns 400.
- **Empty or out-of-range page.** Both return 200 with an empty `items` array and the requested pagination values. No matches means both totals are zero. A page past the last one retains the actual filtered totals.

## Out of Scope

- Changes to business rules, validation, error handling, data isolation or authentication. No new business endpoints, JWT, Bearer tokens, OAuth or separate demo login button.
- Automatic ID selection, generated registration emails, automatic account cleanup or an account deletion endpoint.
- Demo data resets, simulated requests, a separate Swagger UI test database or extra deletion confirmations.
- Rating-based sorting and media-type filtering are separate future roadmap tasks. Their implementation and documentation are deferred.
- Exhaustive examples for every field combination or validation violation.
- Duplicate specifications, a separate JSON edition, Postman collection exports or external service integrations.
- Deployment, a separate documentation server, a PWA, a service worker or caching for use while the API is stopped.

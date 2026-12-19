# Sort Media by Rating

## Goal

Let signed-in users browse their own media from highest to lowest rating or lowest to highest through `GET /media`. Keep the existing newest-first order when users omit both optional query parameters, `sortBy` and `sortOrder`.

## Done When

### Ordering

- [ ] Without either sort parameter, items appear by descending `createdAt`, then descending `id`, even after a previous request sorted by rating.
- [ ] `GET /media?sortBy=rating&sortOrder=asc` returns rated items from 1 to 5.
- [ ] `GET /media?sortBy=rating&sortOrder=desc` returns rated items from 5 to 1.
- [ ] `GET /media?sortBy=rating` returns the same order as explicit `sortOrder=desc`.
- [ ] In both directions, all items with `rating=null` follow all rated items, including when the results span multiple pages.
- [ ] In both directions, items with equal ratings and items within the unrated group appear newest first by `createdAt`. For identical creation times within a group, the larger `id` comes first.

### Filtering, pagination and privacy

- [ ] With either direction, the list includes only the signed-in user's items matching the selected `status` (`planned`, `in_progress` or `completed`). Omitting `status` includes all three statuses.
- [ ] Each page contains the requested slice of the entire sorted, filtered list. With unchanged data, filters, order and page size, reading consecutive pages from first to last returns every matching item exactly once.
- [ ] `totalItems` counts all matching items owned by the user, including unrated items. `totalPages` equals `totalItems` divided by `perPage`, rounded up. Changing the sort order leaves both totals unchanged.
- [ ] Successful requests retain the existing media item fields and page response fields (`items`, `page`, `perPage`, `totalItems`, `totalPages`). Pagination still defaults to `page=1` and `perPage=20`.
- [ ] Empty results and pages beyond the last page return the exact pagination values described in Edge Cases.

### Validation and access

- [ ] A missing, invalid or expired session returns `401 Unauthorized` even when the sort parameters are invalid.
- [ ] For an authenticated request, any supplied value other than exactly `rating` for `sortBy` or `asc` or `desc` for `sortOrder` returns `400 Bad Request`. This includes case changes, empty values, whitespace alone and leading or trailing whitespace.
- [ ] Repeating either sort parameter returns `400 Bad Request`, even if the values are identical.
- [ ] Supplying `sortOrder` without `sortBy` returns `400 Bad Request` with a message explaining that `sortOrder` requires `sortBy`.
- [ ] Every sorting validation error uses the existing `message` and `errors` format. Field messages identify the allowed values for the affected parameter.
- [ ] Existing query validation still applies with sorting enabled. An unsupported status, a non-integer page or page size, a page below 1 or a page size outside 1–100 returns `400 Bad Request`.

## Edge Cases

- **All items unrated.** Both directions give the same newest-first order, including for `planned` and `in_progress` lists. Unrated `completed` items follow the same tie rules.
- **Page boundary.** Given five matching completed items with ratings 5, 4, 4, 1 and null, `GET /media?status=completed&sortBy=rating&sortOrder=desc&page=2&perPage=2` returns the second 4 in tie order and the 1. The unrated item appears on page 3. Both pages report five items in total and three pages.
- **No matches.** An empty list or a filter matching no items returns `200 OK` with `items: []`, `totalItems: 0`, `totalPages: 0` and the requested or default `page` and `perPage`.
- **Page past the end.** A valid page number beyond the last page returns `200 OK` with `items: []`, the requested page number, the effective page size and the actual filtered totals.

### Invalid request examples

With a valid session, each request returns `400 Bad Request`.

- `GET /media?sortBy=title`
- `GET /media?sortOrder=asc`
- `GET /media?sortBy=rating&sortOrder=up`
- `GET /media?sortBy=Rating`
- `GET /media?sortBy=rating&sortOrder=DESC`
- `GET /media?sortBy=rating&sortOrder=`
- `GET /media?sortBy=%20%20`
- `GET /media?sortBy=%20rating%20`
- `GET /media?sortBy=rating&sortBy=rating`
- `GET /media?sortBy=rating&sortOrder=asc&sortOrder=desc`

## Out of Scope

- User-selected sorting by title, type, status, creation date, completion date or multiple fields.
- Filtering by media type, rating or rating range, hiding unrated items or saving sort preferences between requests.
- Changes to rating or status rules, authentication, privacy, pagination, other query parameters or the successful response format.
- New endpoints, database schema changes or a separate user interface.

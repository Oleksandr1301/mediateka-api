# Filter Media by Type

## Goal

Let signed-in users browse one media type at a time with the optional `type` filter on `GET /media`. Users can narrow the results by status, sort by rating and page through the matches.

## Done When

### Filtering and compatibility

- [ ] Each of `type=book`, `type=movie`, `type=series` and `type=game` selects only the requested type across all statuses when `status` is absent.
- [ ] With both filters, every match satisfies `type` AND `status` for any combination of the four types and `planned`, `in_progress` or `completed`.
- [ ] Without a decoded parameter name equal to `type` or starting with `type[`, existing behavior is unchanged. All types remain eligible, including when filtering by status alone.
- [ ] Other unknown parameters such as `types`, `typeId` and `mediaType` remain ignored with or without `type`.
- [ ] Only the signed-in user's items contribute to `items`, `totalItems` and `totalPages`, even when another user's items match every filter.

### Ordering and pages

- [ ] Without sorting parameters, matches appear newest first by descending `createdAt`, then descending `id`.
- [ ] With `sortBy=rating`, matches follow the [rating order](sort-by-rating.md#ordering) from 1 to 5 for `asc` and 5 to 1 for `desc` or omitted `sortOrder`. Unrated items come last in both directions. Ties and unrated items retain newest-first order.
- [ ] Each page contains the requested slice of the full filtered and sorted list. With unchanged data, filters, order and page size, consecutive pages cover every match exactly once.
- [ ] `totalItems` counts all matches across pages, including unrated items. `totalPages` equals `totalItems` divided by `perPage`, rounded up. Changing the sort leaves both totals unchanged.
- [ ] Successful requests return `200 OK` with only `items`, `page`, `perPage`, `totalItems` and `totalPages`. Item fields stay unchanged. Omitted `page` and `perPage` default to 1 and 20 respectively.
- [ ] Empty results and pages past the end return the values specified in Edge Cases.

### Access and validation

- [ ] A missing, invalid or expired session returns `401 Unauthorized` even when query parameters are invalid.
- [ ] For signed-in users, any `type` value outside the four exact lowercase values returns `400 Bad Request`. This includes case changes, aliases, plurals, comma-separated lists, empty values, whitespace alone and leading or trailing whitespace.
- [ ] Repeating `type` returns `400 Bad Request` for signed-in users, even with identical values or an empty occurrence.
- [ ] Any decoded parameter name starting with `type[` returns `400 Bad Request` for signed-in users, regardless of nesting depth, closing brackets, URL encoding or a separate valid `type`.
- [ ] Validation responses keep the first detected error in `message` and all errors grouped by field in `errors`. All type errors use only `errors.type`, with no duplicate messages. Each type message explains that `type` may appear once with one value from `book`, `movie`, `series` or `game`.
- [ ] Invalid `type` and other query errors appear together. All existing status, pagination and sorting messages remain present, including the requirement that `sortOrder` needs `sortBy`.

## Edge Cases

### Successful requests

- **Page boundary.** Given exactly three completed books rated 5, 2 and null, `GET /media?type=book&status=completed&sortBy=rating&sortOrder=asc&page=2&perPage=2` returns only the unrated book, with `totalItems: 3` and `totalPages: 2`.
- **Page past the end.** For the same books, `GET /media?type=book&status=completed&page=3&perPage=2` returns `items: []`, `page: 3`, `perPage: 2`, `totalItems: 3` and `totalPages: 2`.
- **No matches.** If only another user has planned movies, `GET /media?type=movie&status=planned` returns `items: []`, `totalItems: 0` and `totalPages: 0`. Every empty result keeps the requested or default `page` and `perPage`.

### Invalid requests

With a valid session, each request returns `400 Bad Request` with `errors.type`.

- `GET /media?type=Book`
- `GET /media?type=%20game%20`
- `GET /media?type=book,movie`
- `GET /media?type=book&type=book`
- `GET /media?type=book&type=`
- `GET /media?type[]=book&type[]=movie`
- `GET /media?type[0]=book`
- `GET /media?type=game&type[name]=movie`
- `GET /media?type[name=movie`
- `GET /media?type%5Bfilter%5D%5Bname%5D=series`
- `GET /media?type=books&status=unknown&page=0` also reports `errors.status` and `errors.page`.
- `GET /media?type[]=book&sortOrder=asc` also reports the missing `sortBy` under `errors.sortOrder`.
- `GET /media?type=&sortBy=title&sortOrder=up` also reports `errors.sortBy` and `errors.sortOrder`.

## Out of Scope

- Multiple types per request, OR filters, new media types, aliases or automatic case and whitespace normalization.
- Per-type counts, other aggregates or extra response fields.
- New sorting options, changes to other endpoints, global query handling or existing status, pagination, authentication and privacy rules.
- Transition periods, API versioning or compatibility modes. The new filter and validation rules apply immediately.

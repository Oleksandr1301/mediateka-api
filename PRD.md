# Mediateka

## Purpose and audience

Mediateka helps individuals keep one personal list of books, movies, series and games and track which ones they plan to start, have started or have finished.

## Confirmed requirements

- Each person can access only their own entries. Other users' entries stay private, including their existence in list totals.
- The four supported media types are `book`, `movie`, `series` and `game`.
- A `rating` must be an integer from 1 to 5 inclusive. Only entries with status `completed` may have a rating. Unfinished entries must have no rating.
- The product runs locally. Deployment is outside scope.
- Preserve existing behavior wherever it is consistent with these requirements.

## Current behavior

- People can register, sign in, check which account is active and sign out. Registration signs them in automatically.
- People can add, view, edit and permanently delete entries. Each entry needs a title and a media type. Duplicate entries are allowed.
- The list shows the newest additions first. People can filter by status and browse one page at a time.
- New entries default to `planned`. People can start in or switch to any of `planned`, `in_progress` and `completed`.
- Marking an entry complete records the current date and time. A rating is optional. Editing a completed entry preserves its completion date. An existing rating can be changed but cannot be cleared separately.
- Moving an entry out of `completed` clears its rating and completion date. Completing it again records a new date.

## Open Questions

These questions do not change the current scope.

- Should identical titles of the same type always count as separate entries?
- Should a person be able to remove a rating while keeping the entry completed?

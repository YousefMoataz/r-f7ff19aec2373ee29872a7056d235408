# Task

A request can ask for a box (`req.box`). `pick(req)` in `lib/boxes.js` makes the box file when there is none and the user may have it made.

The fault: when there is still no box file after that (the store did not store it, or the user may not have it made), `pick` returns the
MAIN file. The request then reads and changes the main data, although it asked for a box: `POST /api/restore` for the box replaces the whole
main file and answers 200.

## What to do
Change `pick` in `lib/boxes.js`. A request that asks for a box never gets the main file because the box file is missing:
1. The user may have the box made, and there is still no box file after the attempt: end with status 503 and body
   `{ error: 'The box could not be opened, so nothing was read or changed. Try again later.' }`. Write one log line; it holds no stored data.
   Whether the box is there is told by `store.has`, not by what `save` returned.
2. The user may not have the box made, or the main file does not know the user: end with 403 and the same body as a user without access gets
   today (`ACCESS_REVOKED`). No box file is made.
3. Both hold for every method, reading too, and for `POST /api/restore`.
4. Nothing is remembered: as soon as the box file can be made, or is there, the next request works in the box.
5. These paths never use the data of a box and stay open while it has no file; for them `pick` returns what it returns today:
   `/api/login`, `/api/logout`, everything below `/api/auth/`, `/api/health`, `/api/boxes`, `/api/boxes/switch`, and every path that does not
   start with `/api/`. Compare whole path parts: `/api/loginx`, `/api/healthy`, `/api/boxes/bob/users` and `/api/authors` are not in the list.

In cases 1 and 2 no file at all has changed: main file and every other box keep every byte.

Everything else stays: requests without a box, and requests for a box that is there or can be made, give the same answers and the same files as
today, also for a guest, for an admin in the box of another, and for a user who is added to a box.

## Files
Change `lib/boxes.js` only and add your tests in `test/`. Leave `lib/api.js` and `lib/store.js` as they are.

## Done when
- `npm test` passes, with your own tests for the points above, among them a store whose `save` returns `false` for the box file.

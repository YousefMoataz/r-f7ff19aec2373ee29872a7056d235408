# Files

- `lib/boxes.js` (you change it) `createBoxes(store, log) -> { pick(req) }`. `pick` decides on which data file a request works. It returns
  `{ file, box, rights }` (without a box: the main file, `box` null, `rights` []), or `{ answer: { status, body } }` when the request ends here.
- `lib/api.js` (leave) `createApi(store, log) -> { handle(req) }`. `req`: `{ method, path, user, box, body }`; answer: `{ status, body }`. `box` is the
  name of the box the request asks for, or missing. A box belongs to the user of the same name.
- `lib/store.js` (leave) `createStore(dir) -> { main, fileOf(box), has(file), load(file), save(data, file) }`.
  - `has(file)`: is there a file now? `load(file)`: the data, `{}` without a file.
  - `save` returns `true` when stored and `false` when not. It does not throw. It can refuse for reasons of its own.

Main file: `{ "users": [ { "name": "ann", "rights": ["admin"] }, { "name": "bob", "rights": [] } ], "cards": [ { "id": "m1" } ] }`.
Box file: the same form; a user in it can have `"guest": true`, which lets that user into the box of another.

Who gets into a box: its owner, an admin of the main file, and a guest. Who can have a missing box made: its owner and an admin, when
the main file knows them.

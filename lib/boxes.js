// Decides on which data file a request works.
const REVOKED = { error: 'ACCESS_REVOKED', message: 'Access to this box has been restricted.' };

export function createBoxes(store, log = console.error) {
  function pick(req) {
    const at = { file: store.main, box: null, rights: [] };
    if (!req.box) return at;

    const file = store.fileOf(req.box);
    const person = (store.load(store.main).users || []).find((u) => u.name === req.user);
    const isOwner = req.user === req.box;
    const isAdmin = Boolean(person?.rights?.includes('admin'));

    // Make the box when there is none.
    if (!store.has(file) && person && (isOwner || isAdmin)) {
      store.save({ users: [{ ...person }], cards: [] }, file);
    }

    if (store.has(file)) {
      const data = store.load(file);
      let entry = (data.users || []).find((u) => u.name === req.user);
      if (!entry && person) {
        entry = { ...person, guest: false };
        data.users = [...(data.users || []), entry];
        store.save(data, file);
        log(`User ${req.user} added to box ${req.box}`);
      }
      if (!entry || !(entry.guest || isOwner || isAdmin)) return { answer: { status: 403, body: REVOKED } };
      at.file = file;
      at.box = req.box;
      at.rights = person?.rights || entry.rights || [];
    }
    return at;
  }

  return { pick };
}

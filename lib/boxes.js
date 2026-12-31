// Decides on which data file a request works.
const REVOKED = { error: 'ACCESS_REVOKED', message: 'Access to this box has been restricted.' };
const UNAVAILABLE = { error: 'The box could not be opened, so nothing was read or changed. Try again later.' };

function isOpenPath(filePath) {
  if (typeof filePath !== 'string' || !filePath.startsWith('/api/')) return true;
  const parts = filePath.split('/');
  if (parts.length === 3 && ['login', 'logout', 'health', 'boxes'].includes(parts[2])) return true;
  if (parts.length === 4 && parts[2] === 'boxes' && parts[3] === 'switch') return true;
  return filePath.startsWith('/api/auth/');
}

export function createBoxes(store, log = console.error) {
  function pick(req) {
    const at = { file: store.main, box: null, rights: [] };
    if (!req.box) return at;

    const file = store.fileOf(req.box);
    const person = (store.load(store.main).users || []).find((u) => u.name === req.user);
    const isOwner = req.user === req.box;
    const isAdmin = Boolean(person?.rights?.includes('admin'));
    const open = isOpenPath(req.path);

    // Make the box when there is none.
    if (!store.has(file) && person && (isOwner || isAdmin)) {
      store.save({ users: [{ ...person }], cards: [] }, file);
    }

    if (!store.has(file) && !open) {
      if (!person || !(isOwner || isAdmin)) return { answer: { status: 403, body: REVOKED } };
      log(`Box ${req.box} could not be opened`);
      return { answer: { status: 503, body: UNAVAILABLE } };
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

// Requests: { method, path, user, box, body }. Answers: { status, body }.
import { createBoxes } from './boxes.js';

export function createApi(store, log = console.error) {
  const boxes = createBoxes(store, log);
  const isChange = (req) => !['GET', 'HEAD', 'OPTIONS'].includes(req.method);

  function handle(req) {
    const at = boxes.pick(req);
    if (at.answer) return at.answer;
    if (!req.path.startsWith('/api/')) return { status: 200, body: 'page' };
    if (req.path === '/api/health') return { status: 200, body: { status: 'ok' } };
    if (req.path === '/api/login') return { status: 200, body: { name: req.body?.name } };
    if (req.path === '/api/rights') return { status: 200, body: { box: at.box, rights: at.rights } };
    if (req.path === '/api/cards') {
      const data = store.load(at.file);
      if (!isChange(req)) return { status: 200, body: data.cards || [] };
      data.cards = [...(data.cards || []), req.body];
      return store.save(data, at.file) ? { status: 201, body: req.body } : { status: 500, body: { error: 'Not stored' } };
    }
    if (req.path === '/api/restore' && isChange(req)) {
      return store.save(req.body, at.file) ? { status: 200, body: { message: 'Restored' } } : { status: 500, body: { error: 'Restore failed' } };
    }
    return { status: 404, body: { error: 'Not found' } };
  }

  return { handle };
}

// One folder with a main data file and one file per box.
import fs from 'node:fs';
import path from 'node:path';

export function createStore(dir) {
  const main = path.join(dir, 'data.json');
  const fileOf = (box) => path.join(dir, `box.${box}.json`);
  const has = (file) => fs.existsSync(file);
  const load = (file = main) => (has(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {});

  function save(data, file = main) {
    try {
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2));
      fs.renameSync(`${file}.tmp`, file);
      return true;
    } catch {
      return false;
    }
  }

  return { main, fileOf, has, load, save };
}

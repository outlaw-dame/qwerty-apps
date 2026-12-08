import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = p => readFileSync(fileURLToPath(new URL('./node_modules/' + p, import.meta.url)));

// The page loads React and Babel from unpkg. The tests serve the same pinned files from node_modules, so they run offline.
const LIBS = {
  'https://unpkg.com/react@18.3.1/umd/react.production.min.js': 'react/umd/react.production.min.js',
  'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js': 'react-dom/umd/react-dom.production.min.js',
  'https://unpkg.com/@babel/standalone@7.29.0/babel.min.js': '@babel/standalone/babel.min.js'
};

// Keeps the page on this machine: libraries come from node_modules and every other outside address is refused.
export async function isolate(page) {
  await page.route(u => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), route => {
    const lib = LIBS[route.request().url()];
    if (lib) return route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: read(lib) });
    return route.abort();
  });
}

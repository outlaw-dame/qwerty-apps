// Cloudflare Worker entry for the preview at https://qwertysns.com/app/preview/*. Same code as worker.mjs, its own files and header
// table (`node ../build-cloudflare.mjs --preview`), and no say over any other path.
import config from '../dist-preview/worker-config.json';
import { createWorker } from './handler.mjs';

export default createWorker(config);

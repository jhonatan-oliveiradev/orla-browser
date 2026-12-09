// Regenerates only the marketing favicon; the Tauri executable uses its existing app icon.
import sharp from 'sharp';
import { orlaMarkPaths } from '../components/orla-mark-shape.ts';
const mark=orlaMarkPaths.map(d=>'<path d="'+d+'" fill="url(#glass)" stroke="url(#rim)" stroke-width="2" stroke-linejoin="round"/>').join('');
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><defs><linearGradient id="tile" x2="1" y2="1"><stop stop-color="#20323a"/><stop offset="1" stop-color="#071016"/></linearGradient><linearGradient id="glass" x2="0.76" y2="1"><stop stop-color="#eeffff"/><stop offset=".33" stop-color="#9bcedb"/><stop offset=".55" stop-color="#4b7788"/><stop offset=".77" stop-color="#8ecad8"/><stop offset="1" stop-color="#d9f6fc"/></linearGradient><linearGradient id="rim" x2="0" y2="1"><stop stop-color="#eeffff"/><stop offset=".64" stop-color="#467786"/><stop offset="1" stop-color="#c1eff8"/></linearGradient></defs><rect x="2" y="2" width="252" height="252" rx="48" fill="url(#tile)" stroke="#42616e" stroke-width="3"/>'+mark+'</svg>';
await sharp(Buffer.from(svg)).resize(256,256).png().toFile(new URL('../app/icon.png',import.meta.url).pathname);

// Rebuild only the UI using the already embedded avatars; no Python or downloads.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read=f=>readFileSync(path.join(root,'src',f),'utf8');
const scripts=['portraits.js','avatars.js','conventions.js','souls.js','vendor/three.min.js','city.js','app.js'].map(read).join('\n');
const html=read('shell.html').replace('<!--STYLE-->',()=>'<style>\n'+read('styles.css')+'\n</style>').replace('<!--SCRIPTS-->',()=>'<script>\n'+scripts+'\n</script>');
writeFileSync(path.join(root,'index.html'),html,'utf8');
console.log('Built UI: '+Math.round(Buffer.byteLength(html)/1024)+' KB');

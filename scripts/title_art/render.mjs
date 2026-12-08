// Renders title.html with headless Chrome and writes public/assets/art/title_background.jpg.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const here=path.dirname(fileURLToPath(import.meta.url)),png=path.join(here,'title.png');
const chrome=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
execFileSync(chrome,['--headless=new','--disable-gpu','--hide-scrollbars','--allow-file-access-from-files','--window-size=1920,1080',`--screenshot=${png}`,'file://'+path.join(here,'title.html')],{stdio:'ignore'});
execFileSync('python3',['-c',`from PIL import Image;Image.open(${JSON.stringify(png)}).convert('RGB').save(${JSON.stringify(path.join(here,'../../public/assets/art/title_background.jpg'))},quality=88,optimize=True)`]);
console.log('wrote public/assets/art/title_background.jpg');

import {startServer} from './serve.mjs';
import {openBrowser} from '../tests/browser-smoke.mjs';
const server=await startServer({port:0});let browser;
try{browser=await openBrowser({url:server.url+'/dsa/assets/getpath-social.svg',width:1200,height:630});await browser.screenshot('dsa/assets/getpath-social.png');console.log('Rendered Getpath social image (1200 × 630).');}
finally{await browser?.close();await server.close();}

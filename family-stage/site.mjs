// Fixed, preloaded static assets only: never read a user-provided filesystem path.
import {readFile} from 'node:fs/promises';
import {FAMILY_STAGE_PAGE_ROUTES} from '../scholark-family-stage-host.mjs';
import {stageError,stageOrigin} from '../scholark-family-stage-security.mjs';
const files=Object.freeze({
  '/':['./index.html','text/html; charset=utf-8'],
  '/stage/assets/dashboard.css':['./dashboard.css','text/css; charset=utf-8'],
  '/stage/assets/app.mjs':['./app.mjs','text/javascript; charset=utf-8'],
  '/stage/assets/scholark-family-dashboard.mjs':['../scholark-family-dashboard.mjs','text/javascript; charset=utf-8'],
  '/stage/assets/scholark-family-learning-panel.mjs':['../scholark-family-learning-panel.mjs','text/javascript; charset=utf-8'],
  '/stage/assets/scholark-family-learning.mjs':['../scholark-family-learning.mjs','text/javascript; charset=utf-8'],
  '/stage/assets/scholark-family-sandbox-browser.mjs':['../scholark-family-sandbox-browser.mjs','text/javascript; charset=utf-8']
});
// Only sandbox checkout endpoints; no wildcard/live payment domains or inline JS.
// Real SDK compatibility must be validated in Paddle Sandbox before any launch.
const CSP="default-src 'none'; script-src 'self' https://cdn.paddle.com/paddle/v2/paddle.js; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://sandbox-api.paddle.com https://sandbox-checkout-service.paddle.com; frame-src https://sandbox-buy.paddle.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'";
export async function createFamilyStageSite({origin,api}={}){
  if(!stageOrigin(origin)||typeof api!=='function'||FAMILY_STAGE_PAGE_ROUTES.some(p=>!Object.hasOwn(files,p))||FAMILY_STAGE_PAGE_ROUTES.length!==Object.keys(files).length)throw new TypeError('isolated Family site required');
  const assets=new Map();for(const [path,[file,type]] of Object.entries(files)){const body=await readFile(new URL(file,import.meta.url));if(body.length>256*1024)throw new Error('FAMILY_STAGE_ASSET_TOO_LARGE');assets.set(path,{body,type});}
  return async request=>{const url=new URL(request.url);if(url.origin!==origin||url.search||url.hash)return stageError(404,'FAMILY_NOT_AVAILABLE');const asset=assets.get(url.pathname);if(!asset)return api(request);if(request.method!=='GET')return stageError(405,'METHOD_NOT_ALLOWED');return new Response(asset.body,{headers:{'Content-Type':asset.type,'Cache-Control':'no-store','Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow','Permissions-Policy':'camera=(), microphone=(), geolocation=()'}});};
}

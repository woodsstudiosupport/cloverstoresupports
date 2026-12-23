import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
const web='https://appstore-woodsstudio.edgeone.dev';
const forma='https://formaaccount.pages.dev';
const client='forma-clover-store-web';
const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
assert.ok(!/promo-wii|promo-u|Promotional Release/.test(html));
const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'P-256'});
const jwk={...publicKey.export({format:'jwk'}),kid:'test',alg:'ES256'};
const jwt=(nonce)=>{const now=Math.floor(Date.now()/1000);
 const body=Buffer.from(JSON.stringify({iss:forma,aud:client,sub:'forma-stable-id',iat:now,exp:now+300,nonce})).toString('base64url');
 const prefix=Buffer.from(JSON.stringify({alg:'ES256',kid:'test'})).toString('base64url')+'.'+body;
 return prefix+'.'+sign('sha256',Buffer.from(prefix),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');
};
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();let flow,revoked=false,deny=false,loaded=0;
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname;
  const json=(data,status=200)=>route.fulfill({status,json:data,headers:{'Access-Control-Allow-Origin':web,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'}});
  if(req.method()==='OPTIONS')return json({},204);
  if(url.origin===web)return route.fulfill({contentType:'text/html',body:html});
  if(url.origin===forma){
    if(path.endsWith('/authorize')){flow=url.searchParams;return route.fulfill({contentType:'text/html',body:'<h1>Forma authorization</h1>'});}
    if(path.endsWith('/jwks'))return json({keys:[jwk]});
    if(path.endsWith('/token')){const fields=new URLSearchParams(req.postData());assert.equal(fields.get('client_id'),client);if(deny)return json({error:'invalid_grant'},401);
      if(fields.get('grant_type')==='authorization_code')assert.ok(fields.get('code_verifier')?.length>=43);
      return json({token_type:'Bearer',access_token:'access-test',refresh_token:'refresh-test',id_token:jwt(flow.get('nonce')),expires_in:300});}
    if(path.endsWith('/userinfo'))return json({sub:'forma-stable-id',name:'Forma Test',preferred_username:'formatest'});
    if(path.endsWith('/revoke')){revoked=true;return json({});}
  }
  if(path.endsWith('/deployment.json'))return json({storefront:'e3',tag:'main'});
  if(url.hostname==='api.github.com')return json({sha:'a'.repeat(40)});
  if(url.hostname==='cdn.jsdelivr.net'){
    if(path.endsWith('.css'))return route.fulfill({contentType:'text/css',body:'',headers:{'Access-Control-Allow-Origin':'*'}});
    if(path.endsWith('/runtime/app.mjs')){loaded++;return route.fulfill({contentType:'application/javascript',body:"document.querySelector('#e3-root').innerHTML='<main class=\"e3-shell\">Catalogue</main>';",headers:{'Access-Control-Allow-Origin':'*'}});}
  }
  return route.fulfill({status:404,body:''});
 });
 await page.goto(web+'/');await page.getByRole('button',{name:'Sign in with Forma Account'}).waitFor();
 assert.equal(loaded,0);assert.equal(await page.locator('#e3-root').getAttribute('inert'),'');
 await page.getByRole('button',{name:'Sign in with Forma Account'}).click();await page.waitForURL(forma+'/**');
 assert.equal(flow.get('redirect_uri'),web+'/');assert.equal(flow.get('code_challenge_method'),'S256');
 await page.goto(web+'/?code=fake&state=wrong');await page.getByRole('button',{name:'Sign in with Forma Account'}).waitFor();assert.equal(loaded,0);
 await page.getByRole('button',{name:'Sign in with Forma Account'}).click();await page.waitForURL(forma+'/**');
 await page.goto(web+'/?code=valid&state='+flow.get('state'));
 await page.locator('.e3-shell').waitFor();await page.waitForFunction(()=>!document.querySelector('#e3-root').inert);
 assert.match(await page.locator('#forma-name').textContent(),/@formatest/);
 assert.equal(new URL(page.url()).search,'');
 await page.getByRole('button',{name:'Sign out'}).click();await page.getByRole('button',{name:'Sign in with Forma Account'}).waitFor();assert.equal(revoked,true);assert.equal(await page.locator('#e3-root').getAttribute('inert'),'');
 await page.getByRole('button',{name:'Sign in with Forma Account'}).click();await page.waitForURL(forma+'/**');deny=true;
 await page.goto(web+'/?code=denied&state='+flow.get('state'));await page.getByRole('button',{name:'Sign in with Forma Account'}).waitFor();assert.equal(loaded,1);
 console.log('PASS: guest locked, exact PKCE flow, wrong state rejected, signed identity verified, sign-out and token rejection locked.');
}finally{await browser.close();}

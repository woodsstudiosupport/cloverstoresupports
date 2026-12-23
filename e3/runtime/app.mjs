import {tvHome,tvShell,drawHandoff,tvSupported} from './tv-shell.mjs';
import {storefront,discovery} from './storefront.mjs';
import {createPreferences} from './arm-preferences.mjs';
import {releaseWorkspace} from './arm-releases.mjs';
import {enableTVNavigation,focusTV} from './tv-navigation.mjs';
import {DECLARATIONS,validateDeclarations} from './declarations.mjs';
import {DATA_NAMES,FILTERS,safeURL,matchApps,fact,evidence,publisher,isVerified,rating,sizeLabel,downloadsFor,packageId,validPackage,comparison,relatedApps,freshApps,exportStack,importStack,platformName,browserPlatform,preferredDownload} from './catalogue.mjs';
import {SnapshotStore,readPersonal,writePersonal} from './storage.mjs';
import {validateContent} from './content.mjs';
import {materialsCatalogue} from './materials.mjs';
import {E3_VERSION} from './packages.mjs';
import {E3Platform} from './platform.mjs';
import {E3ContentUpdater} from './updater.mjs';
import {icon} from './icons.mjs';
const $=s=>document.querySelector(s),root=$('#e3-root'),dialog=$('#e3-dialog');
export const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const E=escape;
const storeIcon=location.hostname==='appassets.androidplatform.net'
 ?new URL('../ui/assets/store-icon.png',import.meta.url).href
 :'https://raw.githubusercontent.com/woodsstudiosupport/cloverstoresupports/f92eae8caa64faa12867fc6f21973a58fb3a96de/web/assets/store-icon.png';
const woodsLogo=new URL('../ui/assets/woods-logo.png',import.meta.url).href;
const favicon=document.querySelector('link[rel="icon"]');
if(favicon)favicon.href=storeIcon;
let personal;try{personal=readPersonal()}catch{personal={schemaVersion:1,saved:[],follows:[],recent:[],theme:'obsidian-dark',accent:'mint',motion:'auto',channels:{},lists:[],filters:[]}}
const platform=new E3Platform(),cache=new SnapshotStore();
const formFactor=platform.androidHost
  ? (new URL(location.href).searchParams.get('form')==='tv'?'tv':'android') : 'web';
const client=materialsCatalogue(cache,formFactor);
document.documentElement.dataset.materials='2';
let updater=null;
let data,meta={schemaVersion:1,apps:{}},editorial={collections:[]},themes={themes:[]},layout={sections:[]};
const androidEdition=platform.androidHost;
let armPreferences, releaseWatch, tvReady = formFactor==='tv';
if(tvReady)enableTVNavigation(root);
let tvReturn, tvHandoffDownload;
const webEdition=location.origin!=='https://appassets.androidplatform.net'&&location.origin!=='https://store.e3-ui64.invalid';
const preferredPlatform=webEdition?browserPlatform(navigator):location.origin==='https://store.e3-ui64.invalid'?'windows':'android';
if(androidEdition)document.documentElement.dataset.client='arm';
else if(webEdition)document.documentElement.dataset.client='html';
const primaryFile=(a,channel='stable')=>preferredDownload(downloadsFor(a,data.releases,channel),preferredPlatform);
const state={platformFilter:'All',query:'',category:'All',filters:[],sort:'featured',compare:[],detailTab:'overview',libraryTab:'saved',busy:false,status:'starting',downloads:[],notice:null,searchScope:'apps'};
const webDownloadsKey='clover.e3.html.downloads.v1';
function webHistory(){try{const rows=JSON.parse(localStorage.getItem(webDownloadsKey)||'[]');return Array.isArray(rows)?rows.filter(x=>x&&typeof x.name==='string'&&safeURL(x.url)).slice(0,50):[]}catch{return []}}
function rememberDownload(app,file){try{localStorage.setItem(webDownloadsKey,JSON.stringify([{name:app.name,platform:file.platform,url:file.url,time:new Date().toISOString()},...webHistory()].slice(0,50)))}catch{}}
const appBy=id=>data?.registry.find(a=>a.id===id),devBy=id=>data?.developers.find(d=>d.id===id);
const apps=()=>data.registry.map(augmented);
const augmented=a=>{
 const local=meta.apps[a.id]||{};
 const current=data.appMetadata?.apps[a.id]||{};
 return {...a,e3:{...current,...local,declarations:current.declarations??local.declarations,partialDeclarations:current.partialDeclarations??local.partialDeclarations}};
};
function save(){try{writePersonal(personal)}catch{toast('Your browser could not save this change. Existing data is kept.')}}
function toast(text){$('#e3-toast').hidden=false;$('#e3-toast').textContent=text;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#e3-toast').hidden=true,5000)}
function route(){const hash=location.hash.slice(1);if(hash.startsWith('app='))return {page:'app',id:decodeURIComponent(hash.slice(4))};if(hash.startsWith('tab='))return {page:({Browse:'explore',Discover:'discover',Library:'library',Updates:'updates',Settings:'settings',Developers:'developers',Downloads:'downloads',Compare:'compare',Search:'explore'})[decodeURIComponent(hash.slice(4))]||'discover'};const [page='discover',id]=hash.replace(/^\//,'').split('/');return {page:page||'discover',id:id?decodeURIComponent(id):null}}
function go(page,id){location.hash='/'+page+(id?'/'+encodeURIComponent(id):'')}
function button(label,action,attrs='',kind='secondary'){return '<button class="e3-button '+kind+'" data-action="'+action+'" '+attrs+'>'+label+'</button>'}
function appIcon(a,size=''){return '<span class="app-art '+size+'">'+(safeURL(a.icon)?'<img src="'+E(safeURL(a.icon))+'" alt="'+E(a.name)+' icon" loading="lazy">':'<b>'+E(a.name.slice(0,1))+'</b>')+'</span>'}
function verified(d){return isVerified(d)?'<span class="verified" title="Publisher verification in the catalogue" aria-label="Verified publisher">'+icon('check')+'</span>':''}
function card(app){
 const name=E(app.name),id=E(app.id),dev=publisher(app,data.developers);
 const saved=personal.saved.includes(app.id),compared=state.compare.includes(app.id);
 const files=downloadsFor(app,data.releases);
 const availability=files.map(file=>platformName(file.platform)).join(' · ')||
  (app.isBuiltin?'Built in':'No download');
 return `<article class="app-card store-app-row">
  <button class="store-app-open" data-action="app" data-id="${id}">${appIcon(app)}
    <span><strong>${name}</strong><small>${E(dev?.displayName||app.developer||'Unknown publisher')}</small>
    <small>${E(availability)}</small></span></button>
  <div class="store-app-actions">
    <button class="mini" data-action="compare-add" data-id="${id}" aria-label="Compare ${name}" aria-pressed="${compared}">${icon('compare')}</button>
    <button class="mini" data-action="save" data-id="${id}" aria-label="${saved?'Unsave':'Save'} ${name}" aria-pressed="${saved}">${icon('heart')}</button>
  </div>
 </article>`;
}
const grid=rows=>rows.length?'<div class="app-grid">'+rows.map(card).join('')+'</div>':empty('Nothing matches yet','Try removing a filter. Apps without the required published facts are excluded.');
function empty(title,text,extra=''){return '<section class="empty-state">'+icon('spark')+'<h2>'+E(title)+'</h2><p>'+E(text)+'</p>'+extra+'</section>'}
function heading(eyebrow,title,sub='',actions=''){return '<header class="page-title"><div><span class="eyebrow">'+E(eyebrow)+'</span><h1>'+E(title)+'</h1>'+(sub?'<p>'+E(sub)+'</p>':'')+'</div>'+actions+'</header>'}
function section(title,subtitle='',action=''){return '<div class="section-heading"><div><h2>'+E(title)+'</h2>'+(subtitle?'<p>'+E(subtitle)+'</p>':'')+'</div>'+action+'</div>'}
function collectionTile(c,i=0){const rows=c.appIds.map(appBy).filter(Boolean);return '<button class="collection '+(c.tone||(i%2?'violet':'green'))+'" data-action="collection" data-id="'+E(c.id)+'"><span class="eyebrow">'+E(c.eyebrow||'CURATED COLLECTION')+'</span><strong>'+E(c.title)+'</strong><p>'+E(c.description||'Explore this collection.')+'</p><span class="collection-bottom"><span class="icon-stack">'+rows.slice(0,4).map(a=>appIcon(a,'small')).join('')+'</span><span>'+rows.length+' apps</span></span></button>'}
function developerCard(d){const count=data.registry.filter(a=>a.developerId===d.id).length;return '<button class="developer-card" data-action="developer" data-id="'+E(d.id)+'"><span class="developer-art">'+(safeURL(d.icon)?'<img loading="lazy" src="'+E(safeURL(d.icon))+'" alt="">':'<b>'+E(d.displayName.slice(0,2))+'</b>')+'</span><span><strong>'+E(d.displayName)+verified(d)+(d.storeReadiness==='not-store-ready'?' <span class="eyebrow">Not store ready</span>':'')+'</strong><small>'+count+' '+(count===1?'app':'apps')+'</small></span></button>'}
const components={collections:()=>section('A collection worth opening','Good things, thoughtfully brought together.',button('All collections','collections'))+'<div class="collection-grid">'+editorial.collections.map(collectionTile).join('')+'</div>',appShelf:s=>section(s.title||'Materials 2 · Web','Published apps, without hiding other platforms.',button('Explore all','explore'))+grid(apps().slice(0,data.materials.featuredCount)),developerShelf:()=>section('Made by people','Get to know the people behind the software.',button('Meet all makers','developers'))+'<div class="developer-grid">'+data.developers.filter(d=>data.registry.some(a=>a.developerId===d.id)).slice(0,3).map(developerCard).join('')+'</div>',announcements:()=>{const current=data.announcements.filter(a=>(!a.expiresAt||Date.parse(a.expiresAt)>Date.now())&&(!a.publishedAt||Date.parse(a.publishedAt)<=Date.now()));return current.length?section('From the ecosystem','Published news from the catalogue.')+current.map(a=>'<article class="announcement"><span class="eyebrow">'+E(devBy(a.developerId)?.displayName||'ECOSYSTEM NEWS')+'</span><h3>'+E(a.title)+'</h3><p>'+E(a.body)+'</p>'+(safeURL(a.url)?button('Read announcement','website','data-url="'+E(a.url)+'"'):'')+'</article>').join(''):''},feed:()=>section('Freshly updated','Based on published release dates.')+grid(freshApps(apps(),data.releases).slice(0,6))};
function discover(){
 const catalogue=apps(),picks=armPreferences?.recommendations(catalogue).slice(0,6)||[];
 const announcement=components.announcements();
 if(tvReady)return tvHome({apps:catalogue,headline:data.materials.headline,shelfSize:data.materials.featuredCount,
  saved:personal.saved,recent:personal.recent,picks,fileFor:primaryFile,artwork:appIcon,escape:E})+announcement;
 const spotlight=catalogue.find(app=>primaryFile(app)?.platform===preferredPlatform)||catalogue.find(app=>primaryFile(app));
 const categories=[...new Set(catalogue.map(app=>app.category).filter(Boolean))].slice(0,6);
 const quickLinks='<div class="store-categories">'+categories.map(category=>
  button(E(category),'browse-category','data-value="'+E(category)+'"')).join('')+'</div>';
 const featured=picks.length?section('For you')+grid(picks):'';
 const shelves=featured+layout.sections.filter(item=>item.type!=='announcements')
  .map(item=>components[item.type]?.(item)||'').join('');
 return discovery({headline:data.materials.headline,spotlight,
  spotlightAction:spotlight?button('View app','app','data-id="'+E(spotlight.id)+'"','primary'):'',
  artwork:appIcon,quickLinks,shelves,announcement,escape:E});
}
function exploredApps(){let rows=matchApps(apps(),state);if(state.platformFilter!=='All')rows=rows.filter(a=>downloadsFor(a,data.releases).some(d=>d.platform===state.platformFilter));if(state.sort==='az')rows.sort((a,b)=>a.name.localeCompare(b.name));if(state.sort==='rating')rows.sort((a,b)=>(rating(b,data.reviews).average||0)-(rating(a,data.reviews).average||0));if(state.sort==='size')rows.sort((a,b)=>(primaryFile(a)?.sizeBytes||Infinity)-(primaryFile(b)?.sizeBytes||Infinity));return rows}
function exploreSearch(){
 if(tvReady)return button(icon('search')+' '+(state.query?E(state.query):'Search apps'),'tv-search','id="tv-search-trigger"');
 return '<label class="large-search">'+icon('search')+'<input id="explore-query" type="search" value="'+E(state.query)+'" placeholder="Search apps or publishers" aria-label="Search applications"></label>';
}
function explore(){const rows=exploredApps();return heading('','Browse apps')+'<section class="explore-tools">'+exploreSearch()+'<div class="category-row">'+['All',...new Set(data.registry.map(a=>a.category).filter(Boolean))].map(c=>'<button class="chip '+(state.category===c?'active':'')+'" data-action="category" data-value="'+E(c)+'" aria-pressed="'+(state.category===c)+'">'+E(c)+'</button>').join('')+'</div>'+((webEdition||androidEdition)?'<div class="platform-filter" role="group" aria-label="Download platform"><span>Available for</span>'+['All',...new Set(data.registry.flatMap(a=>downloadsFor(a,data.releases).map(d=>d.platform)))].map(key=>'<button class="chip '+(state.platformFilter===key?'active':'')+'" data-action="platform-filter" data-value="'+E(key)+'" aria-pressed="'+(state.platformFilter===key)+'">'+E(key==='All'?'All platforms':platformName(key))+'</button>').join('')+'</div>':'')+'<div class="filter-row"><span>'+icon('shield')+' Your non-negotiables</span>'+Object.entries(FILTERS).map(([key,name])=>'<button class="filter-chip '+(state.filters.includes(key)?'active':'')+'" data-action="filter" data-value="'+key+'" aria-pressed="'+state.filters.includes(key)+'">'+(state.filters.includes(key)?icon('check'):'')+name+'</button>').join('')+'</div><p class="filter-note">Filters use published, attributed facts. Missing information never counts as a match.</p></section><div class="results-heading"><span id="result-count">'+rows.length+' applications</span><label>Sort<select id="sort"><option value="featured" '+(state.sort==='featured'?'selected':'')+'>Catalogue order</option><option value="az" '+(state.sort==='az'?'selected':'')+'>Name A–Z</option><option value="rating" '+(state.sort==='rating'?'selected':'')+'>Community rating</option><option value="size" '+(state.sort==='size'?'selected':'')+'>Download size</option></select></label></div><div id="explore-results">'+grid(rows)+'</div>'}
function factChip(app,key){if((key==='offline'||key==='openSource')&&app.e3?.partialDeclarations?.includes(key))return '<span class="fact-pill unknown">'+E(FILTERS[key])+': Partially</span>';const v=fact(app,key);return '<span class="fact-pill '+(v===true?'yes':v===false?'no':'unknown')+'">'+E(FILTERS[key])+': '+(v===true?'Yes':v===false?'No':'Not provided')+'</span>'}
function detail(id){const raw=appBy(id);if(!raw)return empty('Listing unavailable','This app is not in the current catalogue.');const a=augmented(raw),dev=publisher(a,data.developers),channel=personal.channels[id]||'stable',files=downloadsFor(a,data.releases,channel),main=preferredDownload(files,preferredPlatform),r=rating(a,data.reviews),channels=[...new Set(['stable',...data.releases.filter(x=>x.appId===id).map(x=>x.channel||'stable')])];return '<button class="text-back" data-action="explore">'+icon('back')+' Explore</button><section class="app-hero">'+appIcon(a,'large')+'<div class="app-identity"><span class="eyebrow">'+E(a.category||'APPLICATION')+'</span><h1>'+E(a.name)+'</h1><button class="publisher-link" data-action="developer" data-id="'+E(dev?.id||'')+'">'+E(dev?.displayName||a.developer)+verified(dev)+'</button><div class="app-hero-facts store-listing-facts"><span>'+(r.average?'★ '+r.average.toFixed(1)+' · '+r.rows.length+' ratings':'No ratings yet')+'</span><span>Version '+E(main?.version||a.version||'Not provided')+'</span></div></div><div class="detail-actions">'+(main?button(icon('download')+' Download for '+E(platformName(main.platform)),'download','data-id="'+E(id)+'" data-platform="'+E(main.platform)+'"','primary'):'<div class="availability-note">'+(a.isBuiltin?'Included with its ecosystem':'No download published')+'</div>')+'<div class="detail-secondary">'+button(icon('heart')+(personal.saved.includes(id)?' Saved':' Save'),'save','data-id="'+E(id)+'"')+button(icon('compare')+' Compare','compare-add','data-id="'+E(id)+'"')+'</div></div></section><nav class="detail-tabs" aria-label="App sections">'+['overview','privacy','versions','community'].map(t=>'<button data-action="detail-tab" data-value="'+t+'" class="'+(state.detailTab===t?'active':'')+'" aria-current="'+(state.detailTab===t?'page':'false')+'">'+t[0].toUpperCase()+t.slice(1)+'</button>').join('')+'</nav><div class="detail-columns store-listing-flow"><div>'+({overview:()=>'<section class="panel"><h2>A little about '+E(a.name)+'</h2><p class="description">'+E(a.description||'No description has been published.')+'</p>'+(Array.isArray(a.screenshots)?'<div class="screenshots">'+a.screenshots.map(x=>typeof x==='string'?x:x.url).filter(x=>safeURL(x)).map(url=>'<img loading="lazy" src="'+E(url)+'" alt="'+E(a.name)+' screenshot">').join('')+'</div>':'')+(safeURL(a.e3?.demoUrl)?button('Try the interactive preview','preview','data-url="'+E(a.e3.demoUrl)+'"'):'')+'</section>'+relatedSection(a),privacy:()=>privacy(a),versions:()=>'<section class="panel"><h2>Versions, without the mystery.</h2><label class="field">Release channel<select id="channel" data-id="'+E(id)+'">'+channels.map(c=>'<option value="'+E(c)+'" '+(channel===c?'selected':'')+'>'+E(c)+'</option>').join('')+'</select></label>'+(data.releases.filter(x=>x.appId===id).length?data.releases.filter(x=>x.appId===id).map(x=>'<article class="version-row"><h3>'+E(x.version||x.versionName||'Published release')+'</h3><p>'+E(x.changelog||x.notes||'No human-readable notes published.')+'</p><small>'+E(x.publishedAt||'Release date not provided')+'</small></article>').join(''):'<p class="muted">The catalogue lists version '+E(a.version||'not provided')+'. No release history or verified changelog has been published.</p>')+'<p class="source-note">Installation and downgrade rules depend on the platform. E3 does not bypass operating-system protections.</p></section>',community:()=>'<section class="panel"><div class="section-heading"><div><h2>Community voices</h2><p>Published reviews, kept in the shared catalogue.</p></div><span class="rating-large">'+(r.average?r.average.toFixed(1):'—')+'</span></div>'+(r.rows.length?r.rows.map(x=>'<article class="review"><div><strong>'+E(x.name||'Anonymous')+'</strong><span>'+E(x.rating)+'/5</span></div><p>'+E(x.comment||'')+'</p><small>Community review · Installation not independently verified</small></article>').join(''):'<p class="muted">No reviews have been published.</p>')+'<div class="service-message"><h3>A conversation worth building</h3><p>Direct reviews, feature voting and the developer feedback board need the community publishing service. They are not connected in this build.</p></div></section>'}[state.detailTab]||(()=>''))()+'</div><aside><section class="panel before-install"><span class="eyebrow">BEFORE YOU INSTALL</span><h2>Know what you’re getting.</h2><div class="cost-label">'+E(a.e3?.cost?.label||'Pricing not provided')+'</div><p class="muted">'+E(a.e3?.cost?.details||'Upfront price, purchases and subscription details have not been supplied.')+'</p><div class="fact-list">'+Object.keys(FILTERS).map(key=>factChip(a,key)).join('')+'</div><dl><div><dt>'+ E(main?platformName(main.platform)+' download':'Download size') +'</dt><dd>'+sizeLabel(main?.sizeBytes)+'</dd></div><div><dt>Setup time</dt><dd>'+E(a.e3?.setupEstimate||'Not provided')+'</dd></div><div><dt>Last release</dt><dd>'+E(a.e3?.lastReleaseLabel||(a.e3?.lastReleaseAt?new Date(a.e3.lastReleaseAt).toLocaleDateString():'Not provided'))+'</dd></div></dl></section><section class="panel"><h2>Source & integrity</h2><p class="source-host">'+E(main?new URL(main.url).hostname:'No file published')+'</p><p class="muted">Published scan report: '+E(a.e3?.scan?.status&&a.e3.scan.provider&&safeURL(a.e3.scan.reportUrl)&&a.e3.scan.checkedAt&&a.e3.scan.sha256===main?.sha256?a.e3.scan.status+' · '+a.e3.scan.provider:'No matching scan report published')+'</p>'+(main?.sha256?'<small>PUBLISHED SHA-256</small><code>'+E(main.sha256)+'</code>':'<p class="source-note">No SHA-256 published for this file.</p>')+'<p class="source-note">A catalogue entry is not proof of authenticity or safety.</p></section><section class="panel"><h2>Other Downloads</h2><p class="muted">For your other devices.</p>'+(files.filter(d=>d!==main).map(d=>'<div class="other-file"><strong>'+E(platformName(d.platform))+'</strong>'+button('Download','download','data-id="'+E(id)+'" data-platform="'+E(d.platform)+'"')+'</div>').join('')||'<p class="source-note">No other downloads published.</p>')+'</section></aside></div>'}
function relatedSection(a){const related=relatedApps(a,apps());return related.apps.length?section(related.label,related.label==='Alternatives'?'Published alternatives for this app.':'Same catalogue category; not a claim of equivalent features.')+grid(related.apps):''}
function privacy(a){const p=a.e3?.privacy;return '<section class="panel"><span class="eyebrow">PRIVACY NUTRITION LABEL</span><h2>Clarity before consent.</h2><p class="muted">Declared permissions and data practices are shown with their source. Missing information is not evidence of privacy.</p><div class="nutrition-grid">'+[['Permissions',Array.isArray(p?.permissions)?p.permissions.join(', ')||'None declared':'Not provided'],['Trackers',Array.isArray(p?.trackerIds)&&p.trackerIds.length?p.trackerIds.join(', '):p?.trackers===false?'Publisher declares no trackers':p?.trackers===true?'Trackers declared':'Not provided'],['Data collection',p?.collectionSummary||'Not provided'],['Evidence',p?.source||'No report published']].map(([name,value])=>'<div><span>'+name+'</span><strong>'+E(value)+'</strong></div>').join('')+'</div><h3>Your preferences</h3><div class="fact-list">'+Object.keys(FILTERS).map(k=>'<div>'+factChip(a,k)+'<small>'+E(a.e3?.partialDeclarations?.includes(k)?'Publisher declared':evidence(a,k))+'</small></div>').join('')+'</div><h3>Publisher declarations</h3><div class="nutrition-grid">'+Object.entries(DECLARATIONS).map(([key,label])=>'<div><span>'+E(label)+'</span><strong>'+(a.e3?.partialDeclarations?.includes(key)?'Partially':({yes:'Yes',no:'No','n/a':'N/A'}[a.e3?.declarations?.[key]]||'N/A'))+'</strong></div>').join('')+'</div></section>'}
function library(){const ids=state.libraryTab==='recent'?personal.recent:personal.saved,rows=ids.map(appBy).filter(Boolean).map(augmented);return heading('','Saved apps','',button(icon('share')+' Export app list','export'))+'<div class="category-row">'+[['saved','Saved apps'],['recent','Recently viewed']].map(([id,name])=>'<button class="chip '+(state.libraryTab===id?'active':'')+'" data-action="library-tab" data-value="'+id+'">'+name+' <span>'+((id==='recent'?personal.recent:personal.saved).length)+'</span></button>').join('')+button('Import a list','import')+'</div>'+grid(rows)+(ids.some(id=>!appBy(id))?'<p class="source-note">Some saved listings are not currently published. Their IDs remain in your library.</p>':'')}
function updates(){const fresh=freshApps(apps(),data.releases);return heading('A LITTLE CARE GOES A LONG WAY','Keep your ecosystem moving.','Release information without invented version numbers.')+'<section class="updates-banner">'+icon('updates')+'<div><h2>Good software keeps growing.</h2><p>Choose a release channel on an app page. The browser displays published release information; installed versions are managed on your device.</p></div>'+button('Check catalogue','sync')+'</section>'+section('Freshly updated','Only apps with a published release date appear here.')+(fresh.length?grid(fresh):empty('Waiting for release details','No dated releases have been published in this catalogue. Your apps are still available in Explore.'))+section('Independent makers','Discover publishers outside the Woods Studio supplier group.')+'<div class="developer-grid">'+data.developers.filter(d=>!(data.catalogue.installationPolicy?.supplierDeveloperIds||[]).includes(d.id)&&data.registry.some(a=>a.developerId===d.id)).map(developerCard).join('')+'</div><p class="source-note">This is publisher discovery, not a popularity ranking. Quiet background updates and delta patching are not enabled in this foundation.</p>'}
function compare(){const selected=state.compare.map(appBy).filter(Boolean);const rows=[['Download size / platform','size'],['Published RAM requirement','ram'],['Works offline','offline'],['Price & monetisation','price'],['Declared permissions','permissions']];return heading('SIDE BY SIDE','Find your better fit.','Compare published facts. Unknown values stay visible.')+(selected.length?'<div class="compare-scroll"><table><thead><tr><th>What matters</th>'+selected.map(a=>'<th>'+appIcon(a)+'<strong>'+E(a.name)+'</strong>'+button('Remove','compare-add','data-id="'+E(a.id)+'"')+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([label,key])=>'<tr><th>'+label+'</th>'+selected.map(a=>{let v=comparison(a,data.releases,meta.apps[a.id]||{},preferredPlatform)[key];if(v===null)v='Not provided';if(typeof v==='boolean')v=v?'Yes':'No';return '<td>'+E(v)+'</td>'}).join('')+'</tr>').join('')+'</tbody></table></div>':empty('Choose a couple of possibilities','Use the compare control on app cards. You can compare up to three.',button('Explore apps','explore')))}
function collections(){return heading('THOUGHTFULLY BROUGHT TOGETHER','A collection for every corner.','Editorial picks and the existing ecosystem collections.')+'<div class="collection-grid">'+[...editorial.collections,...data.collections].map(collectionTile).join('')+'</div>'}
function collection(id){const c=[...editorial.collections,...data.collections].find(c=>c.id===id);if(!c)return empty('Collection unavailable','This collection is no longer published.');return heading(c.eyebrow||'A CLOVER COLLECTION',c.title,c.description||'',button('Review starter pack','pack','data-id="'+E(id)+'"','primary'))+grid(c.appIds.map(appBy).filter(Boolean).map(augmented))}
function developers(){return heading('SMALL TEAMS. BIG POSSIBILITIES.','Meet the makers.','The people behind your ecosystem.')+'<div class="developer-grid">'+data.developers.map(developerCard).join('')+'</div>'}
function developer(id){const d=devBy(id);if(!d)return empty('Publisher unavailable','This profile is not currently published.');return '<section class="developer-hero" '+(safeURL(d.banner)?'style="background-image:linear-gradient(0deg,var(--bg),#080b0c44),url(&quot;'+E(safeURL(d.banner))+'&quot;)"':'')+'><span class="eyebrow">MEET THE MAKER</span><h1>'+E(d.displayName)+verified(d)+(d.storeReadiness==='not-store-ready'?' <span class="eyebrow">Not store ready</span>':'')+'</h1><p>'+E(d.description||'Explore this publisher’s applications.')+'</p>'+button(personal.follows.includes(id)?'Following':'Follow publisher','follow','data-id="'+E(id)+'"','primary')+'</section><div class="link-row">'+[['Website',d.website],['Support',d.supportUrl],['Privacy policy',d.privacyPolicy]].filter(x=>safeURL(x[1],{email:true})).map(([label,url])=>button(label,'website','data-url="'+E(safeURL(url,{email:true}))+'"')).join('')+'</div>'+section('Made by '+d.displayName)+grid(apps().filter(a=>a.developerId===id))}
function armTransferSettings(){
 if(!androidEdition)return '';
 return '<section class="panel"><h2>Download preferences</h2><p>These settings apply to new downloads.</p>'+
   '<label class="field"><span>Wi-Fi only</span><input id="arm-wifi-only" type="checkbox" '+(personal.wifiOnly?'checked':'')+'></label>'+
   '<label class="field"><span>Only while charging</span><input id="arm-charging-only" type="checkbox" '+(personal.chargingOnly?'checked':'')+'></label></section>';
}
function storeShortcuts(){
 const routes=[['downloads','Downloads'],['updates','Updates'],['collections','Collections'],['developers','Publishers']];
 if(androidEdition)routes.push(['storage','Device storage']);
 return '<nav class="store-shortcuts" aria-label="Store shortcuts">'+routes.map(([id,label])=>'<a href="#/'+id+'">'+label+'</a>').join('')+'</nav>';
}
function settings(){return heading('','Settings')+storeShortcuts()+'<section class="panel theme-panel"><div class="section-heading"><div><h2>A different atmosphere</h2><p>Original E3 themes with light and dark surfaces.</p></div></div><div class="theme-grid">'+themes.themes.map(t=>'<button class="theme-choice '+(personal.theme===t.id?'chosen':'')+'" data-action="theme" data-id="'+E(t.id)+'" aria-pressed="'+(personal.theme===t.id)+'"><span style="background:radial-gradient(ellipse at 10% 0%,'+t.colors[1]+',transparent),linear-gradient(145deg,'+t.colors[0]+','+t.colors[2]+')"><i></i><i></i></span><strong>'+E(t.name)+'</strong></button>').join('')+'</div></section><div class="settings-grid"><section class="panel"><h2>Comfort comes first</h2><label class="field">Motion<select id="motion"><option value="auto" '+(personal.motion==='auto'?'selected':'')+'>Follow device</option><option value="reduce" '+(personal.motion==='reduce'?'selected':'')+'>Reduced motion</option></select></label><label class="field">Accent<select id="accent">'+['mint','violet','blue','rose'].map(v=>'<option '+(personal.accent===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label></section><section class="panel"><h2>Your data, your choice</h2><p>Saved apps and preferences stay on this device. Existing saved IDs are migrated without deleting the old data.</p><div class="stack-actions">'+button('Export saved apps','export')+button('Import an app list','import')+button('Privacy & permissions','privacy')+button('Publisher declarations','publisher-declarations')+(platform.kind==='windows'?button('Windows tools','windows-tools'):'')+'</div></section><section class="panel"><h2>Connected, on your terms</h2><p>Browse the cached catalogue offline. Downloads need a connection. Installation is managed by your device.</p><div class="stack-actions">'+(androidEdition?'<button class="e3-button" data-preferences-open>Personalise Discover</button><a class="e3-button" href="#/releases">Release Watch</a>':'')+button('Refresh catalogue','sync')+(webEdition?'':button('Request notifications','notifications')+button('Test notification','notification-test'))+'</div></section>'+armTransferSettings()+'<section class="panel"><h2>About this foundation</h2><dl><div><dt>E3 runtime</dt><dd>'+(androidEdition?'3.1.2 · Build 3614634':webEdition?'3.1.2 · Materials 2':E3_VERSION)+'</dd></div><div><dt>Platform</dt><dd>'+E(platform.kind)+'</dd></div><div><dt>Catalogue</dt><dd>'+E(statusLabel())+'</dd></div><div><dt>Signed content updates</dt><dd>'+E(updater?.status||'not-configured')+'</dd></div></dl><p class="source-note">Native installation capabilities require the appropriate app and operating-system permissions.</p></section></div>'}
let deviceSpace;
let storageStatus = 'Checking storage…';
const fileBytes = item => item.done > 0 ? item.done : item.total;
const formatBytes = bytes => bytes === 0 ? '0 B' : sizeLabel(bytes);

async function refreshStorage() {
 if (!androidEdition) return;
 try {
  deviceSpace = await platform.request('storage.summary');
  await refreshDownloads();
  storageStatus = '';
 } catch {
  storageStatus = 'Could not refresh storage.';
 }
 if (route().page === 'storage') render();
}

function downloadedSize(item) {
 const bytes = fileBytes(item);
 return '<p>Downloaded file: '+formatBytes(bytes)+'</p>'+
  (item.platform==='android' ? '<p>Temporary install copy: '+formatBytes(bytes)+'</p><p>Final installed size: varies by device and Android.</p>' : '');
}

function storagePage() {
 const ready = state.downloads.filter(item=>item.status==='Downloaded');
 const completedBytes = ready.reduce((sum,item)=>sum+Math.max(0,Number(fileBytes(item))||0),0);
 return heading('DEVICE STORAGE','Storage','Check available space and downloads before installing.')+
  '<section class="panel"><h2>Device space</h2>'+
  (deviceSpace ? '<p>Available: '+formatBytes(deviceSpace.free)+'</p><p>Total: '+formatBytes(deviceSpace.total)+'</p>' : '')+
  '<p>Completed Store downloads: '+formatBytes(completedBytes)+'</p><p role="status">'+E(storageStatus)+'</p>'+
  button('Refresh storage','refresh-storage')+'</section>'+
  '<section class="panel"><h2>Ready files</h2>'+
  (ready.length ? ready.map(item=>'<article><h3>'+E(item.name)+'</h3>'+downloadedSize(item)+'</article>').join('') : '<p>No completed downloads.</p>')+'</section>';
}

function downloads(){if(webEdition)return heading('YOUR DOWNLOADS','Continue where you left off.','Links opened on this device. Your browser manages actual files and progress.')+(webHistory().length?'<div class="stack-actions">'+button('Clear history','clear-web-history')+'</div>'+webHistory().map(d=>'<section class="panel download-row"><div><h2>'+E(d.name)+'</h2><p>'+E(platformName(d.platform))+' · Link opened</p><small>'+E(new Date(d.time).toLocaleString())+'</small></div>'+button('Open download link','website','data-url="'+E(d.url)+'"')+'</section>').join(''):empty('No links opened yet','Choose a download from an application page.',button('Explore apps','explore')));return heading('','Downloads')+(state.downloads.length?state.downloads.map(d=>'<section class="panel download-row"><div><h2>'+E(d.name)+'</h2><p>'+E(d.status)+'</p><progress max="'+Math.max(1,d.total||1)+'" value="'+(d.done||0)+'" aria-label="'+E(d.name)+' download progress"></progress><p>'+sizeLabel(d.done)+' / '+sizeLabel(d.total)+'</p>'+(androidEdition&&d.status==='Downloaded'?downloadedSize(d):'')+(d.installation?'<p>'+E(d.installation)+'</p>':'')+'</div><div class="stack-actions">'+(d.status==='Downloaded'?(d.platform==='android'?button('Install APK','install','data-id="'+E(d.id)+'"','primary'):button(platform.kind==='windows'?'Show in Explorer':'Open file','open-file','data-id="'+E(d.id)+'"')+(platform.kind==='windows'?button('Test in Sandbox','sandbox-test','data-id="'+E(d.id)+'"'):'')):['Downloading','Pending','Queued','Waiting for network'].includes(d.status)?button('Cancel','cancel-download','data-id="'+E(d.id)+'"'):button('Retry','retry-download','data-id="'+E(d.id)+'"'))+'</div></section>').join(''):empty('Nothing downloading','Choose a download from an app page.'))}
function statusLabel(){if(platform.online===false)return 'Offline · saved catalogue';return {live:'Synced from GitHub',bundled:'Bundled catalogue',cached:'Saved catalogue',offline:'Offline · saved catalogue',unavailable:'Saved catalogue · sync unavailable',starting:'Connecting'}[state.status]||'Saved catalogue'}
function current(){const r=route();return ({discover,explore,library,updates,compare,collections,developers,settings,downloads,storage:()=>androidEdition?storagePage():discover(),releases:()=>releaseWatch?.()||discover(),app:()=>detail(r.id),collection:()=>collection(r.id),developer:()=>developer(r.id)}[r.page]||discover)()}
function applyTheme(){const t=themes.themes.find(t=>t.id===personal.theme)||themes.themes[0];if(!t)return;document.documentElement.dataset.mode=t.mode;document.documentElement.dataset.motion=personal.motion;document.documentElement.dataset.accent=personal.accent;document.documentElement.style.setProperty('--wallpaper','radial-gradient(ellipse at 100% 0%,'+t.colors[1]+'55,transparent 55%),linear-gradient(145deg,'+t.colors[0]+','+t.colors[2]+')')}
function render(){if(!data)return;
const front=data.materials;
document.documentElement.style.setProperty('--materials-accent',front.accent);
document.documentElement.style.setProperty('--materials-surface',front.surface);
const active=document.activeElement;
const previousFocus=tvReady&&root.contains(active)?[active.tagName,active.textContent,active.getAttribute('href'),JSON.stringify(active.dataset)]:null;
const focus=active?.id,selection=active?.selectionStart;
 const globalSearch=active?.closest('[data-store-search]')?active.value:null;
 const r=route(),scroll=$('#e3-main')?.scrollTop||0;
 const body=(platform.online===false||state.status==='offline'||!navigator.onLine
  ?'<p class="offline-banner">Offline · Saved catalogue</p>':'')+current();
 const compare=state.compare.length&&r.page!=='compare'
  ?'<div class="compare-dock"><span>'+state.compare.length+' selected</span>'+button('Compare','compare','','primary')+
   '<button class="mini" data-action="compare-clear" aria-label="Clear comparison">'+icon('close')+'</button></div>':'';
 root.innerHTML=tvReady?tvShell({page:r.page,body:body+compare,escape:E,logo:storeIcon,icon}):
  storefront({page:r.page,body,icon,logo:storeIcon,escape:E,android:androidEdition,compare,query:globalSearch??state.query});
 $('#e3-main').scrollTop=scroll;
 applyTheme();
 const target=globalSearch===null?(focus&&document.getElementById(focus)):$('[data-store-search] input');
 if(target){target.focus({preventScroll:true});try{target.setSelectionRange(selection,selection)}catch{}}

 if(tvReady&&previousFocus&&!dialog.open){
  const match=[...root.querySelectorAll('a,button,input,select,summary')].find(el=>
   el.tagName===previousFocus[0]&&el.textContent===previousFocus[1]&&el.getAttribute('href')===previousFocus[2]&&JSON.stringify(el.dataset)===previousFocus[3]);
  match?.focus({preventScroll:true});
 }
 if(tvReady)focusTV(root);
}
function showTVHandoff(id, file, fallbackURL) {
 const url = id ? 'https://appstore-woodsstudio.edgeone.dev/#/app/'+encodeURIComponent(id) : fallbackURL;
 if (!url) throw Error('No handoff destination is available');
 tvHandoffDownload = file ? {id,platform:file.platform} : null;
 modal('Continue on another device','<p>Scan with your phone to continue '+(id?'in Clover Store.':'on the linked website.')+'</p>'+
  '<canvas class="tv-qr" id="tv-handoff-qr" role="img" aria-label="QR code for '+E(url)+'"></canvas>'+
  (file?'<button class="e3-button" data-action="tv-download-anyway">Download on this device anyway</button>':'')+
  '<button class="e3-button" data-action="close-dialog">Back</button>');
 drawHandoff($('#tv-handoff-qr'),url);
}
function modal(title,html){dialog.innerHTML='<div class="dialog-heading"><h2>'+E(title)+'</h2><button class="icon-button" data-action="close-dialog" aria-label="Close dialog">'+icon('close')+'</button></div>'+html;if(!dialog.open)dialog.showModal()}
function publisherDeclarations() {
 const options = data.registry.map(app=>'<option value="'+E(app.id)+'">'+E(app.name)+' ('+E(app.id)+')</option>').join('');
 const choices = '<option value="n/a">N/A</option><option value="yes">Yes</option><option value="no">No</option>';
 const fields = Object.entries(DECLARATIONS).map(([key,label])=>'<label class="field">'+E(label)+'<select name="'+E(key)+'">'+choices+'</select></label>').join('');
 modal('Publisher declarations','<p>Export a draft for the Clover Store team to review with your listing submission.</p><form id="e3-declaration-form"><label class="field">App ID<input name="appId" list="e3-app-ids" required maxlength="256"></label><datalist id="e3-app-ids">'+options+'</datalist>'+fields+'<button class="e3-button primary" type="submit">Export declaration draft</button></form>');
}
document.addEventListener('submit',async event=>{
 const form=event.target;
 if(form.id!=='e3-declaration-form')return;
 event.preventDefault();
 try{
  const fields=new FormData(form);
  const appId=String(fields.get('appId')||'').trim();
  if(!appId||appId.length>256||/[\x00-\x20\x7f]/.test(appId))throw Error('Enter a valid app ID');
  const declarations=validateDeclarations(Object.fromEntries(Object.keys(DECLARATIONS).map(key=>[key,fields.get(key)])));
  const draft={format:'clover-e3-declarations',version:1,appId,declarations};
  await platform.request('files.export',{name:'Clover-Store-E3-declarations.json',text:JSON.stringify(draft,null,2),mime:'application/json'});
 }catch(error){toast(error.message)}
});
function privacyModal(){modal('Privacy, in plain language','<p>E3 stores saved apps, follows, recent activity and preferences locally. GitHub, image hosts and selected download/website hosts receive ordinary request metadata. No analytics or advertising SDK is included.</p><p>The Web edition opens published download links in your browser. Installation and device permissions remain under your control. Interactive previews are isolated from native capabilities.</p><p>Publisher facts, inspected files and independent reports are separate evidence sources. Missing information is shown as unknown. Reviews, public lists and voting require their publishing service.</p><p>Cached listings remain browsable offline. Their availability and content may have changed since the last sync.</p>')}
async function requestDownload(id,key){const a=appBy(id),file=downloadsFor(a,data.releases,personal.channels[id]||'stable').find(d=>d.platform===key);if(!file)throw Error('This download is no longer available');const exempt=(data.catalogue.installationPolicy?.supplierDeveloperIds||[]).includes(a.developerId);if(!webEdition&&key==='android'&&!exempt&&!validPackage(packageId(a)))throw Error('This third-party Android listing needs a package ID');if(platform.online===false||!navigator.onLine)throw Error('Downloads need an internet connection');if(platform.kind==='android'||(platform.kind==='windows'&&key==='windows')){await platform.request('downloads.enqueue',{name:a.name,listingId:a.id,url:file.url,platform:key,package:packageId(a),packageRequired:!exempt,sha256:file.sha256||'',filename:a.name+(key==='android'?'.apk':''),notBefore:0,wifiOnly:personal.wifiOnly===true,chargingOnly:personal.chargingOnly===true});toast('Added to your download queue');dialog.close();go('downloads')}else{await platform.request('website.open',{url:file.url});if(webEdition){rememberDownload(a,file);dialog.close();go('downloads')}toast('Download link opened in your browser')}}
let remoteQuery='';
function openTVSearch(){
 remoteQuery=state.query;
 const keys=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];
 modal('Search apps', '<p class="remote-query" id="remote-query" aria-live="polite">'+E(remoteQuery||'Enter a search')+'</p>'+
  '<div class="remote-keyboard" role="group" aria-label="On-screen keyboard">'+keys.map(key=>
   button(key,'tv-search-key','data-value="'+key+'"')).join('')+'</div>'+
  '<div class="remote-keyboard-actions">'+button('Space','tv-search-key','data-value=" "')+
  button('Delete','tv-search-delete')+button('Clear','tv-search-clear')+button('Search','tv-search-submit','','primary')+'</div>');
 dialog.querySelector('.remote-keyboard button')?.focus();
}
function updateTVQuery(value){
 remoteQuery=value.slice(0,80);
 const field=$('#remote-query');
 if(field)field.textContent=remoteQuery||'Enter a search';
}
async function handleAction(action,el){const id=el.dataset.id,value=el.dataset.value;switch(action){case'tv-search':openTVSearch();break;
 case'tv-search-key':updateTVQuery(remoteQuery+value.toLowerCase());break;
 case'tv-search-delete':updateTVQuery(remoteQuery.slice(0,-1));break;
 case'tv-search-clear':updateTVQuery('');break;
 case'tv-search-submit':state.query=remoteQuery.trim();state.category='All';dialog.close();render();$('#tv-search-trigger')?.focus();break;
 case'refresh-storage':await refreshStorage();break;case'app':if(tvReady){const track=el.closest('[data-shelf]');tvReturn={hash:location.hash||'#/discover',id,shelf:track?.dataset.shelf,left:track?.scrollLeft||0,top:$('#e3-main')?.scrollTop||0};}if(!personal.recent.includes(id))personal.recent.unshift(id);personal.recent=personal.recent.slice(0,20);save();state.detailTab='overview';go('app',id);break;case'collection':go('collection',id);break;case'developer':go('developer',id);break;case'explore':case'collections':case'developers':case'compare':case'downloads':go(action);break;case'search':go('explore');setTimeout(()=>{if(tvReady)openTVSearch();else $('#explore-query')?.focus()},0);break;case'save':personal.saved=personal.saved.includes(id)?personal.saved.filter(x=>x!==id):[...personal.saved,id];save();render();break;case'follow':personal.follows=personal.follows.includes(id)?personal.follows.filter(x=>x!==id):[...personal.follows,id];save();render();break;case'compare-add':if(state.compare.includes(id))state.compare=state.compare.filter(x=>x!==id);else if(state.compare.length<3)state.compare.push(id);else{toast('Compare up to three apps at a time');return}render();break;case'compare-clear':state.compare=[];render();break;case'browse-category':state.category=value;state.query='';go('explore');break;case'category':state.category=value;render();break;case'platform-filter':state.platformFilter=value;render();break;case'filter':state.filters=state.filters.includes(value)?state.filters.filter(x=>x!==value):[...state.filters,value];render();break;case'library-tab':state.libraryTab=value;render();break;case'detail-tab':state.detailTab=value;render();break;case'theme':personal.theme=id;save();render();break;case'sync':state.busy=true;toast('Checking the catalogue');await client.sync();data=client.snapshot.data;state.status=client.status;state.busy=false;render();toast(statusLabel());break;case'website':if(tvReady){showTVHandoff(route().page==='app'?route().id:null,null,safeURL(el.dataset.url));break;}await platform.request('website.open',{url:el.dataset.url,external:false});break;case'download':{const a=appBy(id),file=downloadsFor(a,data.releases,personal.channels[id]||'stable').find(d=>d.platform===el.dataset.platform);if(!file)throw Error('File unavailable');if(tvReady&&!tvSupported(augmented(a),file)){showTVHandoff(id,file);break;}modal('A little room for something good.','<p><strong>'+E(a.name)+'</strong></p><p>'+E(platformName(file.platform))+' · '+sizeLabel(file.sizeBytes)+'</p><p class="source-note">Source: '+E(new URL(file.url).hostname)+'. A catalogue listing is not a guarantee of safety.</p>'+button('Confirm download','confirm-download','data-id="'+E(id)+'" data-platform="'+E(file.platform)+'"','primary'));break}case'tv-download-anyway':{
 const pending=tvHandoffDownload;
 if(!pending)break;
 modal('Download on this device?','<p>This download hasn’t been confirmed to work on TV.</p>'+
  button('Confirm download','confirm-download','data-id="'+E(pending.id)+'" data-platform="'+E(pending.platform)+'"','primary'));
 break;
}case'confirm-download':await requestDownload(id,el.dataset.platform);break;case'clear-web-history':try{localStorage.removeItem(webDownloadsKey)}catch{}render();break;case'close-dialog':dialog.close();break;case'trust':case'privacy':privacyModal();break;case'publisher-declarations':publisherDeclarations();break;case'notifications':await platform.request('notifications.request');toast('Notification request sent to your platform');break;case'notification-test':await platform.request('notifications.test');toast('Test notification requested');break;case'export':await platform.request('files.export',{name:'Clover-Store-E3-library.json',text:JSON.stringify(exportStack(personal.saved,data.registry),null,2),mime:'application/json'});break;case'import':modal('Bring your list along.','<p>Import an E3 list or a previous Clover Store saved-app export. Apps are reviewed before any download; importing does not install anything.</p><input type="file" id="e3-import" accept=".json,application/json" aria-label="Import saved app list">');break;case'pack':{const c=[...editorial.collections,...data.collections].find(c=>c.id===id),rows=c.appIds.map(appBy).filter(Boolean);if(webEdition){modal('Your starter pack','<p>Open each published download individually. Your browser controls files and installation.</p><div class="pack-list">'+rows.map(a=>{const d=primaryFile(a);return '<div><strong>'+E(a.name)+'</strong> '+(d?button('Download for '+E(platformName(d.platform)),'download','data-id="'+E(a.id)+'" data-platform="'+E(d.platform)+'"'):'<small>No download published</small>')+'</div>'}).join('')+'</div>');break;}modal('Your starter pack. Your choice.','<p>Only apps with published Android downloads can be queued. Android still asks for installation confirmation.</p><div class="pack-list">'+rows.map(a=>{const d=downloadsFor(a,data.releases).find(x=>x.platform==='android');return '<label><input type="checkbox" data-pack-id="'+E(a.id)+'" '+(d?'checked':'disabled')+'><span>'+E(a.name)+'<small>'+E(d?sizeLabel(d.sizeBytes):'No Android download')+'</small></span></label>'}).join('')+'</div>'+button('Queue selected apps','confirm-pack','','primary'));break}case'confirm-pack':{const ids=[...dialog.querySelectorAll('[data-pack-id]:checked')].map(x=>x.dataset.packId);if(!ids.length)throw Error('No Android downloads selected');if(platform.kind!=='android')throw Error('Starter-pack queues require the E3 Android host. Individual links are available on each app page.');for(const id of ids)await requestDownload(id,'android');break}case'sandbox-test':await platform.request('sandbox.test',{id});break;case'windows-tools':await platform.request('windows.tools');break;case'open-file':await platform.request('files.open',{id});break;case'install':await platform.request('packages.install',{id});toast('Android installation requested');break;case'cancel-download':await platform.request('downloads.cancel',{id});await refreshDownloads();break;case'retry-download':await platform.request('downloads.retry',{id});await refreshDownloads();break;case'preview':if(tvReady){showTVHandoff(route().id,null,safeURL(el.dataset.url));break;}modal('An app preview, in its own space.','<p class="source-note">This publisher-provided demo has no access to E3 installation controls, saved apps or notifications.</p><iframe class="demo-frame" title="Isolated publisher app preview" sandbox="allow-scripts" referrerpolicy="no-referrer" src="'+E(safeURL(el.dataset.url))+'"></iframe>');break;case'menu':modal('Your store.','<div class="menu-links">'+[['collections','Collections'],['developers','Developers'],['compare','Compare'],['downloads','Downloads'],['settings','Settings']].map(([page,name])=>'<a href="#/'+page+'">'+name+'</a>').join('')+'</div>');break;}}
async function refreshDownloads(){const next=await platform.request('downloads.list');const changed=JSON.stringify(next)!==JSON.stringify(state.downloads);state.downloads=next;if(changed&&route().page==='downloads')render()}
document.addEventListener('submit',event=>{
 const form=event.target.closest('[data-store-search]');
 if(!form)return;
 event.preventDefault();
 state.query=String(new FormData(form).get('q')||'').trim();
 state.category='All';
 if(route().page==='explore')render();else go('explore');
});
document.addEventListener('click',event=>{const el=event.target.closest('[data-action]');if(el)handleAction(el.dataset.action,el).catch(e=>toast(e.message));if(event.target.closest('#e3-dialog a'))dialog.close()});
document.addEventListener('input',event=>{if(event.target.id==='explore-query'){state.query=event.target.value;const rows=exploredApps();$('#explore-results').innerHTML=grid(rows);$('#result-count').textContent=rows.length+' applications'}});
document.addEventListener('change',async event=>{const el=event.target;try{if(el.id==='arm-wifi-only'||el.id==='arm-charging-only'){personal[el.id==='arm-wifi-only'?'wifiOnly':'chargingOnly']=el.checked;save();return}if(el.id==='sort'){state.sort=el.value;render()}if(el.id==='channel'){personal.channels[el.dataset.id]=el.value;save();render()}if(el.id==='motion'||el.id==='accent'){personal[el.id]=el.value;save();applyTheme()}if(el.id==='e3-import'&&el.files[0]){if(el.files[0].size>262144)throw Error('Choose an app list smaller than 256 KB');const value=JSON.parse(await el.files[0].text());let ids;if(value.format==='e3-stack')ids=importStack(value);else if(['clover-library','clover-saved-apps'].includes(value.format)&&value.version===1){if(!Array.isArray(value.savedAppIds)||value.savedAppIds.length>500||value.savedAppIds.some(x=>typeof x!=='string'||x.length>256))throw Error('Invalid legacy app list');ids=value.savedAppIds}else throw Error('Unsupported app list format');personal.saved=[...new Set([...personal.saved,...ids])];save();dialog.close();go('library');render();toast(ids.length+' saved app IDs imported. No apps were installed.')}}catch(e){toast(e.message)}});
document.addEventListener('error',event=>{if(event.target.matches?.('.app-art img,.developer-art img')){const img=event.target;img.parentElement.textContent=(img.alt||'App').slice(0,1)}},true);
window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();render();if($('#e3-main'))$('#e3-main').scrollTop=0;if(route().page==='storage')void refreshStorage()});
window.addEventListener('offline',()=>{state.status='offline';render()});window.addEventListener('online',async()=>{await client.sync();data=client.snapshot.data;state.status=client.status;render()});
window.addEventListener('e3:navigation.open',event=>go(event.detail?.page||'discover'));
window.addEventListener('e3:network.changed',event=>{platform.online=!!event.detail?.online;if(!event.detail?.online){state.status='offline';render()}else client.sync().then(()=>{data=client.snapshot.data;state.status=client.status;render()})});
window.addEventListener('e3:navigation.back',()=>{const openDialog=document.querySelector('dialog[open]');if(openDialog){openDialog.close();return}if(tvReady&&route().page==='app'&&tvReturn){
 const previous=tvReturn;tvReturn=null;
 location.hash=previous.hash;
 requestAnimationFrame(()=>{
  const main=$('#e3-main');if(!main)return;
  main.scrollTop=previous.top;
  const track=[...root.querySelectorAll('[data-shelf]')].find(node=>node.dataset.shelf===previous.shelf);
  if(track)track.scrollLeft=previous.left;
  [...(track||root).querySelectorAll('[data-action="app"]')].find(node=>node.dataset.id===previous.id)?.focus({preventScroll:true});
 });
}else if(route().page!=='discover')go('discover');else platform.request('app.close').catch(()=>{})});
window.addEventListener('e3:platform-ready',()=>{
 if(platform.television&&!tvReady){enableTVNavigation(root);tvReady=true;}
 if(route().page==='storage')void refreshStorage();else refreshDownloads().catch(()=>{});
 render();
});
document.addEventListener('keydown',event=>{if(platform.kind==='windows'&&event.ctrlKey&&event.key.toLowerCase()==='p'){event.preventDefault();platform.request('windows.tools').catch(error=>toast(error.message));return;}if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();go('explore');setTimeout(()=>$('#explore-query')?.focus(),0)}});
async function start(){try{const snapshot=await client.initialise();data=snapshot.data;state.status=client.status;const configNames=['app-metadata','editorial','themes','layout'];const configs=await Promise.all(configNames.map(async name=>{const r=await fetch(new URL('../content/'+name+'.json',import.meta.url));if(!r.ok)throw Error('E3 '+name+' unavailable');return r.json()}));[meta,editorial,themes,layout]=configs;validateContent('metadata',meta);validateContent('editorial',editorial);validateContent('themes',themes);validateContent('layout',layout);if(androidEdition){armPreferences=createPreferences({catalogue:()=>data,render,escape:E});releaseWatch=releaseWorkspace(()=>{if(route().page==='releases')render();},E);}render();if(!tvReady)armPreferences?.maybeOnboard();
const trust=await(await fetch(new URL('../content/trust.json',import.meta.url))).json();
updater=new E3ContentUpdater({store:cache,trustRoots:trust.keys||{},baseURL:'https://raw.githubusercontent.com/woodsstudiosupport/cloverstoresupports/main/e3/',healthCheck:async staged=>{for(const f of staged.manifest.files)validateContent(f.kind,staged.files[f.path])},apply:async staged=>{const next={meta,editorial,themes,layout};for(const f of staged.manifest.files){const key={metadata:'meta',editorial:'editorial',themes:'themes',layout:'layout'}[f.kind];next[key]=staged.files[f.path]}const previous={meta,editorial,themes,layout};try{({meta,editorial,themes,layout}=next);render()}catch(e){({meta,editorial,themes,layout}=previous);render();throw e}}});
await updater.restore();updater.check().then(result=>{if(result.status==='updated')toast('Your E3 content has been updated')});
client.sync().then(()=>{data=client.snapshot.data;state.status=client.status;render()});client.start((snapshot,status)=>{const changed=JSON.stringify(data)!==JSON.stringify(snapshot.data)||state.status!==status;data=snapshot.data;state.status=status;if(changed)render();updater?.check().then(result=>{if(result.status==='updated')toast('Your E3 content has been updated')})});setInterval(()=>{if(!document.hidden&&(platform.kind==='android'||platform.kind==='windows'))refreshDownloads().catch(()=>{})},1500)}catch(e){root.innerHTML='<section class="boot"><img src="'+E(woodsLogo)+'" alt="Woods Studio"><h1>Unable to open your store</h1><p>'+E(e.message)+'</p><button class="e3-button" data-action="reload">Try again</button></section>';document.querySelector('[data-action="reload"]')?.addEventListener('click',()=>location.reload())}}
// The Materials web storefront opens only through the official Forma-aware
// launcher. Android uses its existing native host and is not affected.
if(location.origin==='https://appstore-woodsstudio.edgeone.dev'&&!window.__cloverFormaVerified){
 root.innerHTML='<section class="boot"><h1>Forma Account required</h1><p>Open the updated Clover Store launcher to sign in.</p><a href="/" class="e3-button">Return to Store</a></section>';
}else start();


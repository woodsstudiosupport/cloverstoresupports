import qrcode from './tv-qr.mjs';

export function tvSupported(app, file) {
  return file?.platform === 'android' && (file.tvSupported ?? app?.e3?.tv?.supported) === true;
}

export function drawHandoff(canvas, url) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const count = qr.getModuleCount();
  canvas.width = canvas.height = (count + 8) * 5;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000';
  for (let y = 0; y < count; y++) {
    for (let x = 0; x < count; x++) {
      if (qr.isDark(y, x)) context.fillRect((x + 4) * 5, (y + 4) * 5, 5, 5);
    }
  }
}

export function tvHome({apps, headline, shelfSize, saved, recent, picks, fileFor, artwork, escape}) {
  const featured = apps.find(app => tvSupported(app, fileFor(app))) || apps.find(app => fileFor(app)) || apps[0];
  const byIds = ids => ids.map(id => apps.find(app => app.id === id)).filter(Boolean);
  const shelf = (key, title, rows) => rows.length ? `<section class="tv-shelf"><h2>${title}</h2><div class="tv-shelf-track" data-shelf="${key}">${rows.map(app => `<button class="tv-card" data-action="app" data-id="${escape(app.id)}">${artwork(app)}<strong>${escape(app.name)}</strong><small>${tvSupported(app,fileFor(app)) ? 'TV support declared' : 'TV support unknown'}</small></button>`).join('')}</div></section>` : '';
  return (featured ? `<section class="tv-feature"><div><p class="store-tv-label">${escape(headline)}</p><h1>${escape(featured.name)}</h1><p>${escape(featured.description || '')}</p><button class="e3-button primary" data-action="app" data-id="${escape(featured.id)}">View app</button></div>${artwork(featured,'large')}</section>` : '')+
    shelf('compatible','TV-ready apps',apps.filter(app=>tvSupported(app,fileFor(app))).slice(0,shelfSize))+
    shelf('saved','Saved for Later',byIds(saved))+shelf('recent','Continue Discovering',byIds(recent))+
    shelf('picks','For you',picks)+shelf('catalogue','Browse apps',apps);
}

export function tvShell({page, body, escape, logo, icon}) {
  const tabs = [
    ['discover','Home','discover'], ['explore','Browse','search'], ['library','Saved','library'],
    ['updates','Updates','updates'], ['downloads','Downloads','download'],
    ['storage','Storage','download'], ['settings','Settings','settings'],
  ];
  const dock = tabs.map(([id, title, symbol]) =>
    `<a href="#/${id}" ${page===id?'aria-current="page"':''}>${icon(symbol)}<span>${title}</span></a>`
  ).join('');
  return `<div class="e3-shell tv-shell store-tv remote-store">
    <header class="remote-brand"><img src="${escape(logo)}" alt="">Clover Store</header>
    <main id="e3-main"><div class="e3-page">${body}</div></main>
    <nav class="remote-dock" data-remote-dock aria-label="TV navigation">${dock}</nav>
  </div>`;
}

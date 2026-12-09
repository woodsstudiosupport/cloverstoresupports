const mobileTabs = [
  ['discover', 'Home', 'discover'],
  ['explore', 'Apps', 'explore'],
  ['library', 'Saved', 'library'],
  ['settings', 'You', 'settings'],
];

export function storefront({ page, body, icon, logo, escape, android, compare, query }) {
  const desktopTabs = [
    ...mobileTabs.slice(0, 3),
    ['collections', 'Collections', 'spark'],
    ['developers', 'Publishers', 'people'],
    ['updates', 'Updates', 'updates'],
    ['downloads', 'Downloads', 'download'],
    ...(android ? [['storage', 'Storage', 'download']] : []),
    mobileTabs[3],
  ];
  const active = page === 'app' ? 'explore' : page;
  const tabs = entries => entries.map(([id, label, symbol]) =>
    `<a href="#/${id}" ${active === id ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${label}</span></a>`
  ).join('');
  const brand = `<a class="store-wordmark" href="#/discover"><img src="${escape(logo)}" alt="">Clover Store</a>`;

  return `<div class="e3-shell storefront-frame">
    <aside class="store-sidebar">${brand}<nav aria-label="Store navigation">${tabs(desktopTabs)}</nav></aside>
    <header class="store-toolbar">
      ${brand}
      <form data-store-search role="search">
        ${icon('search')}<input name="q" type="search" placeholder="Search apps" value="${escape(query)}" aria-label="Search apps">
      </form>
      <a class="store-tool" href="#/downloads" aria-label="Downloads">${icon('download')}</a>
      <button class="store-tool" data-action="menu" aria-label="Store menu">${icon('menu')}</button>
    </header>
    <main id="e3-main"><div class="e3-page store-page">${body}</div></main>
    <nav class="store-bottom" aria-label="Store navigation">${tabs(mobileTabs)}</nav>
    ${compare}
  </div>`;
}

export function discovery({ headline, spotlight, spotlightAction, artwork, quickLinks, shelves, announcement, escape }) {
  return `<header class="store-intro"><h1>${escape(headline)}</h1>${quickLinks}</header>
    ${spotlight ? `<section class="store-spotlight">
      <div><p class="store-spotlight-label">Featured app</p><h2>${escape(spotlight.name)}</h2>
      <p class="store-summary">${escape(spotlight.description || '')}</p>${spotlightAction}</div>
      <div class="store-spotlight-art" aria-hidden="true">${artwork(spotlight, 'large')}</div>
    </section>` : ''}
    ${announcement}
    <div class="store-discovery">${shelves}</div>`;
}

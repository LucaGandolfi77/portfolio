(function (root) {
  'use strict';

  const script = document.currentScript;
  const catalogUrl = script
    ? new URL('../../data/catalog.json', script.src)
    : new URL('data/catalog.json', root.location.href);

  let promise;

  function load() {
    if (!promise) {
      promise = fetch(catalogUrl, { cache: 'no-cache' })
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null)
        .then((data) => {
          const byId = new Map((data && data.items ? data.items : []).map((item) => [item.id, item]));
          const aliases = (data && data.aliases) || {};
          return {
            data,
            byId,
            aliases,
            website: (data && data.website) || null,
            resolve(id) {
              const key = aliases[id] || id;
              return byId.get(key) || null;
            },
          };
        });
    }
    return promise;
  }

  root.PORTFOLIO_VERSION_META = { load };
}(window));

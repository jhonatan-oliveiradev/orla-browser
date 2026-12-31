export function resolveNavigation(value) {
  const input = value.trim();
  if (!input) throw new Error('Digite um endereço ou uma pesquisa.');

  const scheme = input.match(/^([a-z][a-z\d+.-]*):/i);
  const hostWithPort = /^(?:localhost|[\w-]+(?:\.[\w-]+)+):\d+(?:[/?#]|$)/i.test(input);
  const explicit = scheme && !hostWithPort;
  if (explicit && !/^https?:\/\//i.test(input)) {
    throw new Error('Use um endereço HTTP ou HTTPS.');
  }

  const looksLikeHost = /^(?:localhost|[\w-]+(?:\.[\w-]+)+|\[[a-f\d:]+\])(?::\d+)?(?:[/?#]|$)/i.test(input);
  if (explicit || (!/\s/.test(input) && looksLikeHost)) {
    const url = new URL(explicit ? input : 'https://' + input);
    if (url.username || url.password) throw new Error('Use um endereço sem credenciais.');
    return { url: url.href };
  }

  return { query: input };
}

export const SEARCH_ENGINES = Object.freeze({
  orla: { label: 'Orla (SearXNG)' },
  duckduckgo: { label: 'DuckDuckGo', url: 'https://duckduckgo.com/' },
  google: { label: 'Google', url: 'https://www.google.com/search' },
  bing: { label: 'Bing', url: 'https://www.bing.com/search' },
});

export function isSearchEngine(value) {
  return typeof value === 'string' && Object.hasOwn(SEARCH_ENGINES, value);
}

export function externalSearch(engine, query) {
  if (!isSearchEngine(engine) || !SEARCH_ENGINES[engine].url) return '';
  const search = new URL(SEARCH_ENGINES[engine].url);
  search.searchParams.set('q', query);
  return search.href;
}

export function duckDuckGo(query) {
  return externalSearch('duckduckgo', query);
}

export function resolveAddress(value) {
  const target = resolveNavigation(value);
  return target.url ?? duckDuckGo(target.query);
}

// Reduce a web address to its host: no scheme, user info, port, path, query,
// fragment, leading "www." or letter case. Sub-domains are kept.
// Returns null when no host remains.
export function reduceDomain(address: string): string | null {
  let rest = address.trim();
  if (rest === '') return null;

  rest = rest.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');

  const end = rest.search(/[/?#]/);
  let authority = end === -1 ? rest : rest.slice(0, end);

  const at = authority.lastIndexOf('@');
  if (at !== -1) authority = authority.slice(at + 1);

  authority = authority.replace(/:\d*$/, '');

  let host = authority.toLowerCase().replace(/\.+$/, '');
  if (host.startsWith('www.')) host = host.slice(4);

  if (host === '' || !/^[a-z0-9.-]+$/.test(host)) return null;
  return host;
}

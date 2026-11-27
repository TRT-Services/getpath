export const librarySlug = value => {
  const text = String(value);
  const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (slug.length <= 90) return slug;
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return slug.slice(0, 78) + '-' + (hash >>> 0).toString(36);
};
export function libraryPath(item) {
  if (item.type === 'problem') return 'learn/solutions/' + librarySlug((item.number || item.id.split(':')[1]) + '-' + (item.slug || item.title)) + '/';
  if (item.type === 'concept') return 'learn/concepts/' + librarySlug(item.id.replace(/^concept:/, '')) + '/';
  return 'learn/topics/' + librarySlug(item.id) + '/';
}
export const librarySearchURL = item => '/learn/search/?' + new URLSearchParams({ q: item.title, item: item.id });

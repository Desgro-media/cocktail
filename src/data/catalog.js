// Product types, "who it's for" sections and collections.
// They are edited in the admin panel (/admin/categories) and stored in the database; the lists in
// products.js are the starting set and the fallback when the database can't be reached.
//
// Raw shape (what the API sends):
//   { categories: [{ id, name, desc }], sections: [{ id, name, desc, parent }], collections: [{ id, name, desc, banner }] }
import { CATEGORIES, SECTIONS, COLLECTIONS } from './products.js';

export const DEFAULT_CATALOG = {
  categories: CATEGORIES.map(({ id, name, desc }) => ({ id, name, desc: desc || '' })),
  sections: SECTIONS.flatMap((s) => [
    { id: s.id, name: s.name, desc: s.desc || '', parent: null },
    ...(s.children || []).map((c) => ({ id: c.id, name: c.name, desc: c.desc || '', parent: s.id })),
  ]),
  collections: COLLECTIONS.map(({ id, name, tagline, banner }) => ({ id, name, desc: tagline || '', banner: banner || null })),
};

// Everything the pages need, built from the raw lists.
export function buildCatalog(raw = DEFAULT_CATALOG) {
  const categories = raw.categories || [];
  const flat = raw.sections || [];
  const collections = raw.collections || [];

  // Top-level sections, each with its sub-sections (e.g. Kids → Kids Boys, Kids Girls).
  const sections = flat
    .filter((s) => !s.parent || !flat.some((p) => p.id === s.parent))
    .map((s) => {
      const children = flat.filter((c) => c.parent === s.id);
      return children.length ? { ...s, children } : { ...s };
    });
  const allSections = sections.flatMap((s) => [s, ...(s.children || [])]);
  // Sections a product can be put in: the ones without sub-sections.
  const sectionLinks = allSections.filter((s) => !s.children);

  const find = (list, id) => list.find((x) => x.id === id);
  return {
    raw,
    categories,
    sections,
    allSections,
    sectionLinks,
    collections,
    categoryName: (id) => find(categories, id)?.name,
    sectionName: (id) => find(allSections, id)?.name,
    collectionName: (id) => find(collections, id)?.name,
    // Does a product belong in a section? A parent section includes its sub-sections.
    inSection: (product, id) => {
      const s = find(allSections, id);
      const ids = s?.children ? [id, ...s.children.map((c) => c.id)] : [id];
      return (product.for || []).some((f) => ids.includes(f));
    },
    // The section group (parent with sub-sections) that the given section belongs to, if any.
    groupOf: (id) => sections.find((s) => s.children && (s.id === id || s.children.some((c) => c.id === id))) || null,
  };
}

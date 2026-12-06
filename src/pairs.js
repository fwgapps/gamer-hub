export const pairs = (games) => games.flatMap((from) => games.filter((to) => to !== from).map((to) => ({ from, to })));
export const pairSlug = (from, to) => `${from.slug}-para-${to.slug}`;

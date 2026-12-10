// Escape user input so it is matched literally inside a MongoDB $regex.
// Unescaped, "a(" makes the query fail with a 500 and a crafted pattern can
// burn CPU on the database (ReDoS).
export const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

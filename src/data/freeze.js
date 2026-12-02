// The generated default lookup module contains a JSON tree.
export function freezeLookupTree(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freezeLookupTree);
    Object.freeze(value);
  }
  return value;
}

/**
 * Mandatory sanitizer that strips all Markdown symbols (*, #, _, `, ~),
 * line-start list numbering/bullets/dashes, and repeated inline dashes
 * so AI responses always read as smooth, natural connected prose.
 */
export function cleanText(text: string): string {
  return (text || "")
    .replace(/[*#_`~]/g, "")
    .replace(/^[ \t]*([0-9]+[\.\-\)]|[\-\•\*\—\–])\s*/gm, "")
    .replace(/[\-\—\–]{2,}/g, " ")
    .replace(/[ \t]+[\-\—\–•]+[ \t]+/g, " ")
    .replace(/[\—•]/g, " ")
    .replace(/[ \t]{2,}/g, " ");
}

/**
 * Mandatory sanitizer that strips raw inline Markdown symbols (*, **, #, ###, _, `, ~)
 * while preserving intact http/https URLs and fenced copyable blocks (```...```).
 */
export function cleanText(text: string): string {
  const blocks: string[] = [];
  const protectedBlocks = (text || "").replace(
    /```[^\n]*\n?[\s\S]*?(?:```|$)/g,
    (match) => {
      const idx = blocks.length;
      blocks.push(match);
      return `\u0000BLOCK${idx}\u0000`;
    }
  );

  const urls: string[] = [];
  const withExpandedMdLinks = protectedBlocks.replace(
    /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/gi,
    "$1: $2"
  );

  const protectedText = withExpandedMdLinks.replace(
    /https?:\/\/[^\s<>"')\]،,]+/gi,
    (match) => {
      const idx = urls.length;
      urls.push(match);
      return `\u0000URL${idx}\u0000`;
    }
  );

  const sanitized = protectedText
    .replace(/^[ \t]*[\*\-\—\–]\s+/gm, "• ")
    .replace(/[*#_`~]/g, "")
    .replace(/[\-\—\–]{2,}/g, " ")
    .replace(/[ \t]+[\-\—\–]+[ \t]+/g, " ")
    .replace(/[ \t]{2,}/g, " ");

  return sanitized
    .replace(/\u0000URL(\d+)\u0000/g, (_m, idx) => urls[Number(idx)] || "")
    .replace(/\u0000BLOCK(\d+)\u0000/g, (_m, idx) => blocks[Number(idx)] || "");
}

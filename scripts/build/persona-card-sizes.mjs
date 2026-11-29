// The portrait is cropped with object-fit: cover inside a 1:1.67 frame.
// Individual positioning rules may also scale the image within that frame.
export function personaCardScaleRules(css) {
  const rules = [];
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, selectors, declarations] of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const customScale = declarations.match(/(?:^|;)\s*--scale\s*:\s*([\d.]+)\s*(?:;|$)/);
    const scale = declarations.match(/(?:^|;)\s*scale\s*:\s*([\d.]+)\s*(?:;|$)/);
    if (!customScale && !scale) continue;
    for (const selector of selectors.split(',')) {
      const match = /^img(\.persona-img)?\[src\*="([^"]+\.webp)"\]$/.exec(selector.trim());
      if (match) {
        rules.push({
          filename: match[2],
          specificity: match[1] ? 1 : 0,
          customScale: customScale && Number(customScale[1]),
          scale: scale && Number(scale[1])
        });
      }
    }
  }
  // Later declarations of equal specificity override earlier ones.
  return rules.sort((left, right) => left.specificity - right.specificity);
}

export function personaCardPixelRatio(filename, width, height, rules) {
  let customScale = 1;
  let scale = 1;
  for (const rule of rules) {
    if (!filename.includes(rule.filename)) continue;
    customScale = rule.customScale ?? customScale;
    scale = rule.scale ?? scale;
  }
  const coverWidth = Math.max(1, 1.67 * width / height);
  return Number((coverWidth * customScale * scale).toFixed(4));
}

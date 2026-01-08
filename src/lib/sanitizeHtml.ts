export function sanitizeHtml(input: string) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(input, 'text/html');
  const blockedTags = ['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta'];
  blockedTags.forEach((tag) => {
    doc.querySelectorAll(tag).forEach((el) => el.remove());
  });
  const walk = (node: Element) => {
    Array.from(node.attributes).forEach((attr) => {
      const name = attr.name.toLowerCase();
      const value = attr.value;
      if (name.startsWith('on')) node.removeAttribute(attr.name);
      if (name === 'href' || name === 'src') {
        if (/^\s*javascript:/i.test(value)) node.removeAttribute(attr.name);
      }
    });
    node.childNodes.forEach((child) => {
      if (child.nodeType === 1) walk(child as Element);
    });
  };
  doc.body.querySelectorAll('*').forEach((el) => walk(el));
  return doc.body.innerHTML;
}

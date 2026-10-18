export function adminHead(section: string) {
  const title = `${section} · CRO Lotto Admin`;
  const description = `Manage CRO Lotto ${section.toLowerCase()} in the administration area.`;
  return { meta: [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] };
}
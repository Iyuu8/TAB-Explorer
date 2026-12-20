export function captureSaveTabs(tabs) {
  // Determine intent before filtering out browser-internal tabs. A mixed
  // selection must never silently expand to the whole window.
  const selected = tabs.filter(tab => tab.highlighted).length > 1
  const eligible = tabs.map(tab => ({
    url: tab.pendingUrl || tab.url || "",
    title: tab.title,
    favIconUrl: tab.favIconUrl,
    active: tab.active,
    highlighted: tab.highlighted
  })).filter(tab => /^(https?|file):\/\//i.test(tab.url))
  return { selected, tabs: selected ? eligible.filter(tab => tab.highlighted) : eligible }
}

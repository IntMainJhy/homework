const paths = {
  handover: '<path fill="currentColor" fill-opacity=".15" d="M3 4h11v12H3z"/><path d="M13 8V3.5H3.5V16H8m3-4h9.5v8.5H11zM6.5 7h3M7 11l5.5 0m-2-2 2 2-2 2"/>',
  menu: '<path d="M4 6h16M4 12h12M4 18h16"/>',
  checklist: '<path fill="currentColor" fill-opacity=".12" d="M4 4h9v16H4z"/><path d="M12 20H4V4h13v5M7 8h6m-6 4h3m3 2 3 3 5-7"/>',
  inbox: '<path fill="currentColor" fill-opacity=".14" d="M3 13h5l2 3h4l2-3h5v7H3z"/><path d="M8 6H6l-3 8v6h18v-6l-3-8h-2M3 14h5l2 2.5h4l2-2.5h5M12 3v8m-3-3 3 3 3-3"/>',
  trace: '<path d="M11 20H4V3h11l3 3v3M7 7h5m-5 4h3"/><circle cx="15.5" cy="14.5" r="4.3" fill="currentColor" fill-opacity=".12"/><path d="m19 18 3 3"/>',
  archive: '<path fill="currentColor" fill-opacity=".14" d="M3 4h18v5H3z"/><path d="M3 4h18v5H3zM5 9v11h14V9m-9 4h4"/>',
  file: '<path d="M4.5 3.5H14l5.5 5.5v11.5h-15zM14 4v5h5M8 13h8m-8 3.5h5"/>',
  clock: '<path d="M4 8a8.5 8.5 0 1 1-.4 7M3 4v5h5m4-3v6l3.5 2"/>',
  chart: '<path d="M4 3.5v17h17M8 16v-4m5 4V7m5 9v-6"/>',
  sliders: '<path d="M4 6h7m4 0h5M4 12h2m4 0h10M4 18h11m4 0h1"/><rect x="11" y="4" width="4" height="4" rx="1"/><rect x="6" y="10" width="4" height="4" rx="1"/><rect x="15" y="16" width="4" height="4" rx="1"/>',
  shield: '<path fill="currentColor" fill-opacity=".1" d="m12 3 7.5 3v5.5c0 4.5-3.3 7.6-7.5 10-4.2-2.4-7.5-5.5-7.5-10V6z"/><path d="m8.5 11.7 2.5 2.5 4.5-5"/>',
  check: '<path d="m4.5 12 5 5L20 6.5"/>',
  layers: '<path fill="currentColor" fill-opacity=".12" d="m3 7 9-4.5L21 7l-9 4.5z"/><path d="m3 12 9 4.5 9-4.5M3 17l9 4.5 9-4.5"/>',
  flag: '<path d="M5 21V4m0 1h7l2 2h5l-2 6h-5l-2-2H5"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  reset: '<path d="M20 10a8 8 0 1 0-.8 6.2M20 4.5V10h-5.5"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4.5h16V16"/>',
  play: '<path fill="currentColor" fill-opacity=".15" d="M6 4.5v15l13-7.5z"/>',
  search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5.5 5.5"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  switch: '<path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/>',
};

export function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
}

const paths = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  handover: '<path d="M4 7h13m-4-4 4 4-4 4M20 17H7m4-4-4 4 4 4"/>',
  checklist: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1m-6 8 2 2 4-4m-6 7h6"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9m-9 4h4"/>',
  file: '<path d="M7 3h7l4 4v14H6V3h1Zm6 0v5h5M9 12h6m-6 4h6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  chart: '<path d="M5 4v15h15M9 15v-4m4 4V7m4 8V9"/>',
  sliders: '<path d="M4 7h7m4 0h5M4 12h2m4 0h10M4 17h11m4 0h1"/><circle cx="13" cy="7" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  shield: '<path d="m12 3 7 3v5c0 4-3 8-7 10-4-2-7-6-7-10V6l7-3Z"/><path d="m9 12 2 2 4-4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  flag: '<path d="M5 21V4h12l-2 4 2 4H5"/>',
  arrow: '<path d="M5 12h13m-5-5 5 5-5 5"/>',
  reset: '<path d="M4 11a8 8 0 1 1 2 7M4 5v6h6"/>',
  download: '<path d="M12 4v11m-4-4 4 4 4-4M5 16v4h14v-4"/>',
  play: '<path d="M8 5v14l11-7L8 5Z"/>',
};
export function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
}

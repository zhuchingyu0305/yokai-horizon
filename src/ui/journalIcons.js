// Small illustrated glyphs share one view box, so keycaps, map pins and tiles align.
const paths={
 happy:'<path d="M4 10q3-5 6 0m4 0q3-5 6 0M7 15q5 6 10 0"/>',
 sad:'<path d="M4 9q3 3 6 0m4 0q3 3 6 0M8 18q4-5 8 0"/>',
 worried:'<path d="m4 9 5-3m6 0 5 3M7 18q5-5 10 0"/><circle cx="8" cy="11" r="1"/><circle cx="16" cy="11" r="1"/>',
 surprised:'<circle cx="7" cy="8" r="2"/><circle cx="17" cy="8" r="2"/><ellipse cx="12" cy="16" rx="3" ry="4"/>',
 angry:'<path d="m3 6 6 3m6 0 6-3m-14 11q5-4 10 0"/><circle cx="8" cy="11" r="1"/><circle cx="16" cy="11" r="1"/>',
 coin:'<ellipse cx="12" cy="12" rx="8" ry="9"/><path d="m12 7 3 5-3 5-3-5z"/>',
 book:'<path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1z"/><path d="M12 6v14M5.5 8l4 1m-4 2 4 1m5-3 4-1m-4 4 4-1"/>',
 star:'<path d="m12 2 2.7 6.5 7 .8-5.3 4.6 1.5 6.9-5.9-3.6-5.9 3.6 1.5-6.9L2.3 9.3l7-.8z"/><path d="m12 6 .1 8 4.4 3"/>',
 gem:'<path d="m12 2 8 10-8 10-8-10z"/><path d="m12 5 3 7-3 7-3-7z"/>',
 daily:'<path d="M5 5h14v14H5zM8 3v4m8-4v4M5 9h14m-11 5 3 2 5-4"/>',
 check:'<circle cx="12" cy="12" r="8.6"/><path d="m7.5 12 3 3 6-6"/>',
 track:'<path d="m12 2 8 10-8 10-8-10z"/><circle cx="12" cy="12" r="2.6"/>',
 nav:'<path d="m20 3-6 18-3.5-8L3 9.5z"/><path d="m11 12 9-9"/>',
 map:'<path d="m2 5 6-2 8 3 6-2v15l-6 2-8-3-6 2zM8 3v15m8-12v15"/>',
 location:'<path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 0 1 14 0z"/><circle cx="12" cy="9" r="2.3"/>',
 fold:'<path d="m6 9 6 6 6-6"/>', mouse:'<rect x="5.5" y="2" width="13" height="20" rx="6.5"/><rect x="10.5" y="5" width="3" height="6" rx="1.5"/>',
 cook:'<path fill="#ac7860" d="M4 10h16l-1.6 8.4q-6.4 4-12.8 0z"/><path d="M2 11h3m14 0h3M4 9q8-7 16 0zM10 5h4"/><path stroke="#ffe4ba" d="M8 12v3"/>',
 talk:'<path fill="#819fa6" d="M3 5q9-4 18 0v10q-6 3-11 2l-5 4 .7-5L3 15z"/><path d="M7 8h10M7 12h6"/>',
 chest:'<path fill="#ae8056" d="M3 10q0-5 4-5h10q4 0 4 5v9H3z"/><path d="M3 11h18M7 5v14m10-14v14"/><rect fill="#eec680" x="10" y="10" width="4" height="4" rx="1"/>',
 door:'<path fill="#94765c" d="M4 21V8a8 8 0 0 1 16 0v13z"/><path d="M8 20V7l8-3v16M13 13h1"/>',
 bed:'<path d="M3 6v14m18-8v8M3 17h18"/><path fill="#78938f" d="M4 10h5l2 2h9v4H4z"/><path d="M5 8h4"/>',
 lever:'<path fill="#839793" d="M4 18h16v3H4z"/><path d="m9 18 6-12" stroke-width="3"/><circle fill="#ba8763" cx="16" cy="5" r="2.7"/>',
 sign:'<path d="M11 3v18"/><path fill="#a9845d" d="M3 5h14l4 3-4 3H3zM19 13H7l-4 2 4 3h12z"/>',
 yokai:'<path d="M12 3c-5 0-8 4-8 9 0 4 2 7 4 9l1-3 2 2 1-3 1 3 2-2 1 3c2-2 4-5 4-9 0-5-3-9-8-9z"/><circle cx="9" cy="11" r="1.3"/><circle cx="15" cy="11" r="1.3"/>',
 shrine:'<path fill="#7eaa9e" d="m12 2 4 6-4 5-4-5z"/><path d="m8 13-2 6h12l-2-6M4 21h16"/>',
};
export function glyph(key){
  const span=document.createElement('span');span.className='ui-glyph';span.setAttribute('aria-hidden','true');
  span.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.45">'+paths[key]+'</svg>';return span;
}

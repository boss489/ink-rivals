// Drawn on a common 24-unit grid so touch targets keep the same visual weight.
const shapes:Record<string,string>={
  fight:'<path d="M4 20 20 4m0 0-1 5-8 8-4-4 8-8zM4 14l6 6M9 10l-5-5 5 1 3 3m3 6 5 5m-6 0 6-6"/>',
  arrow:'<path d="m9 5 7 7-7 7"/>',
  back:'<path d="m13 5-7 7 7 7m-6-7h14"/>',
  close:'<path d="m5 5 14 14M5 19 19 5"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  book:'<path d="M12 7Q7 4 2 5v13q5-1 10 2 5-3 10-2V5q-5-1-10 2Zm0 0v13"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3zm13-1q3 4 0 8m3-11q5 7 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3zm13 0 6 6m0-6-6 6"/>',
  settings:'<path d="M4 7h6m4 0h6M4 17h10m4 0h2"/><circle cx="11" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/>',
  practice:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
  gear:'<path d="M8 3 3 6l-1 6 4-1v9h12v-9l4 1-1-6-5-3-4 6zM6 16l9-12M18 16l-7-5m-5 5h12"/>',
  shop:'<path d="M5 8h14l2 13H3zM9 10V6a3 3 0 0 1 6 0v4"/>',
  gem:'<g stroke="#a6faff" stroke-width="1.5"><path fill="#5495e8" d="M2 9 7 4h10l5 5-10 12z"/><path d="M2 9h20M12 21 8 9l4-5 4 5z" fill="#74e7f5"/></g>',
  coin:'<circle cx="12" cy="12" r="10" stroke="#fff096" fill="#ffb429" stroke-width="1.5"/><path d="m12 5 4 7-4 7-4-7z" fill="#a9500e" stroke="none"/>',
  box:'<path d="M3 7l9-5 9 5v10l-9 5-9-5zm0 0 9 5 9-5m-9 5v10m-5-17 9 5v4"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  check:'<path d="m4 12 5 5 11-11"/>',
  guard:'<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M12 1 22 5c0 10-3 14-10 18C5 19 2 15 2 5zm0 3-7 3q0 9 7 13z"/>',
  light:'<path fill="currentColor" stroke="none" d="m2 9 1-4 4-1v6h1V3l4-1v8h1V3h4v7h1V4l4 2v9l-5 4v3H7v-4l-5-3v-4h11v2H8l-1 1v2h2v-1h6V9z"/>',
  heavy:'<path fill="currentColor" stroke="none" d="M1 8 12 4l6-2 5 2-1 3-10 6-4 6-7-4 7-6zM5 20l6-5-2 7zm9-6 6-4-2 4z"/>',
  special:'<path stroke="none" fill="currentColor" d="M13 0C6 4 9 8 6 11L4 7C-2 18 7 23 10 23c-3-4 2-5 2-10 1 4 6 5 2 10 5-1 11-6 6-17l-3 5C18 7 14 6 13 0Z"/>',
  left:'<path d="M15 5 8 12l7 7" stroke-width="3.5"/>',
  right:'<path d="m9 5 7 7-7 7" stroke-width="3.5"/>',
  home:'<path d="M2 11 12 3l10 8-2-1v11h-6v-7h-4v7H4V10z"/>',
  retry:'<path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/>'
}
export const icon=(id:string)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">'+shapes[id]+'</svg>'

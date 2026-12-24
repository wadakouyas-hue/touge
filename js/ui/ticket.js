// りんごチケットのマークと、もらった時の控えめな知らせ（v0.54、yas 2026-12-24）
export const TICKET_SVG = `<svg class="tkMark" viewBox="0 0 64 40" aria-hidden="true"><path d="M3 2h58a2 2 0 0 1 2 2v10a6 6 0 0 0 0 12v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V26a6 6 0 0 0 0-12V4a2 2 0 0 1 2-2z" fill="#f6efdf"/><path d="M47 6v28" stroke="#c9bb9c" stroke-width="1.6" stroke-dasharray="3 3"/><path d="M26 14.500C22.500 11.500 15.500 13 15.500 21c0 6.500 4.300 12.500 7.500 12.500 1.200 0 1.800-.8 3-.8s1.800.8 3 .8c3.200 0 7.500-6 7.500-12.500 0-8-7-9.500-10.500-6.500z" fill="#d8322b"/><path d="M26 14.500c-.2-2.600.4-4.800 2-6.700" stroke="#6b4a2c" stroke-width="1.800" fill="none" stroke-linecap="round"/><path d="M28.300 11.200c1.200-2.800 4-3.600 6.600-3-.8 2.800-3.500 4.200-6.600 3z" fill="#3f9b4a"/><path d="M20.300 19c.5-1.600 1.500-2.400 2.800-2.700" stroke="#ffffffb0" stroke-width="1.500" fill="none" stroke-linecap="round"/></svg>`;

let timer = 0;
export function showTicket(el, n, left) {
  el.innerHTML = `${TICKET_SVG}<span>りんごチケット <b>+${n}</b><small>残り ${left}枚</small></span>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); // 続けてもらった時も初めから
  clearTimeout(timer); timer = setTimeout(() => el.classList.remove('on'), 3600);
}

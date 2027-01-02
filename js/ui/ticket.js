// りんごチケットのマークと、もらった時の控えめな知らせ（v0.54、yas 2026-12-24）
import { icon } from './ridge.js';
export const TICKET_SVG = `<i class="tkMark">${icon('apple')}</i>`;

let timer = 0;
export function showTicket(el, n, left, why = '') { // why = もらった理由（めずらしい出会い など）
  el.innerHTML = `${TICKET_SVG}<span>りんごチケット <b>+${n}</b><small>${why ? why + '・' : ''}残り ${left}枚</small></span>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); // 続けてもらった時も初めから
  clearTimeout(timer); timer = setTimeout(() => el.classList.remove('on'), 3600);
}

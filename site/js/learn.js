// learn.js: the learning layer the games share. Dotted-underlined terms get a tooltip,
// "?" buttons explain cards, and a searchable field guide dialog lists every term.
// Expects #guide, #guide-q, #guide-list, #guide-close and #b-guide in the page.
// A #howto dialog (with #b-howto, #howto-close, #howto-rules) is optional.
import { $, html, toHTML, clamp } from './utils.js';

export function learning(GLOSSARY, { onOpen = () => {} } = {}) {
  const T = (key, text = GLOSSARY[key].t) => html`<span class="term" data-term="${key}" tabindex="0">${text}</span>`;
  const I = (key) => html`<span class="info term" data-term="${key}" tabindex="0" role="button" aria-label="What is ${GLOSSARY[key].t}?">?</span>`;

  // One shared tooltip, positioned next to whatever term is hovered, focused or tapped.
  const tip = Object.assign(document.createElement('div'), { id: 'tip', role: 'tooltip', hidden: true });
  document.body.append(tip);
  let anchor = null;
  function showTip(el) {
    const g = GLOSSARY[el.dataset.term]; if (!g) return;
    if (anchor && anchor !== el) anchor.removeAttribute('aria-describedby');
    anchor = el;
    tip.innerHTML = toHTML(html`<b>${g.t}</b><span>${g.d}</span><span class="tip-more">${g.g} · open the field guide for all terms</span>`);
    tip.hidden = false;
    el.setAttribute('aria-describedby', 'tip');
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = `${clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8)}px`;
    tip.style.top = `${r.top - h - 10 > 8 ? r.top - h - 10 : r.bottom + 10}px`;
  }
  function hideTip() { anchor?.removeAttribute('aria-describedby'); anchor = null; tip.hidden = true; }
  document.addEventListener('mouseover', (e) => { const t = e.target.closest?.('.term'); if (t) showTip(t); });
  document.addEventListener('mouseout', (e) => { if (e.target.closest?.('.term') && !e.relatedTarget?.closest?.('.term')) hideTip(); });
  document.addEventListener('focusin', (e) => { const t = e.target.closest?.('.term'); t ? showTip(t) : hideTip(); });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('.term');
    if (t) { e.preventDefault(); anchor === t && !tip.hidden ? hideTip() : showTip(t); }
    else if (!e.target.closest('#tip')) hideTip();
  }, true);
  addEventListener('scroll', hideTip, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideTip();
    const t = e.target.closest?.('.info.term');
    if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); showTip(t); }
  });

  function renderGuide(q = '') {
    const needle = q.trim().toLowerCase();
    const hits = Object.values(GLOSSARY).filter((g) => !needle || `${g.t} ${g.d}`.toLowerCase().includes(needle));
    const groups = [...new Set(hits.map((g) => g.g))];
    $('#guide-list').innerHTML = toHTML(groups.length ? groups.map((grp) => html`<h3>${grp}</h3><dl>${hits.filter((g) => g.g === grp).map((g) => html`<dt>${g.t}</dt><dd>${g.d}</dd>`)}</dl>`) : html`<p class="muted">No terms match “${q}”.</p>`);
  }
  function openGuide() {
    hideTip(); onOpen();
    renderGuide($('#guide-q').value);
    $('#guide').showModal();
    $('#guide-q').focus();
  }
  $('#guide-q').addEventListener('input', (e) => renderGuide(e.target.value));
  $('#b-guide').addEventListener('click', openGuide);
  $('#guide-close').addEventListener('click', () => $('#guide').close());
  $('#guide').addEventListener('click', (e) => { if (e.target === $('#guide')) $('#guide').close(); });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-open-guide]')) openGuide(); });

  // How to play: the briefing's rules, plus the controls written in the dialog itself.
  const howto = $('#howto');
  if (howto) {
    const rules = $('#s-brief .rules');
    if (rules) {
      // Tooltips can't sit above a modal dialog, so the copied terms become plain text.
      const copy = rules.cloneNode(true);
      copy.querySelectorAll('.term').forEach((t) => { t.classList.remove('term'); t.removeAttribute('tabindex'); });
      $('#howto-rules').append(copy);
    }
    const openHowto = () => { hideTip(); onOpen(); howto.showModal(); $('#howto-close').focus(); };
    $('#b-howto').addEventListener('click', openHowto);
    $('#howto-close').addEventListener('click', () => howto.close());
    howto.addEventListener('click', (e) => { if (e.target === howto) howto.close(); });
  }

  return { T, I, openGuide };
}

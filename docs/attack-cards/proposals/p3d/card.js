const { themes: THEMES, emblem, front, back, createInspector } = globalThis.AttackCardDesign;
const CARDS = window.CARDS;

const $ = id => document.getElementById(id);
const holder = html => `<span class="holder">${html}</span>`;
const button = (c, cls, html) => `<button type="button" class="${cls}" data-code="${c.code}" aria-label="${c.name}, ${THEMES[c.theme].label}">${holder(html)}</button>`;
// the hand shows one card per category
$('hand').innerHTML = Object.keys(THEMES).map(key => CARDS.find(c => c.theme === key)).map(c => button(c, 'pick', front(c))).join('');
const grid = turned => {
  $('grid').innerHTML = Object.entries(THEMES).map(([key, t]) => {
    const cards = CARDS.filter(c => c.theme === key);
    return `<section id="${key}" style="--c:${t.color}"><h3>${emblem(t)}${t.label}<small>${cards.length}장</small></h3>
      <div class="grid${turned ? ' grid--backs' : ''}">${cards.map(c => button(c, 'cell', turned ? back(c) : front(c))).join('')}</div></section>`;
  }).join('');
};
grid(false);
$('turn').addEventListener('click', () => {
  const turned = $('turn').getAttribute('aria-pressed') !== 'true';
  $('turn').setAttribute('aria-pressed', turned);
  $('turn').textContent = turned ? '앞면 보기' : '뒷면 보기';
  grid(turned);
});

const inspector = createInspector();
document.addEventListener('click', event => {
  const source = event.target.closest('[data-code]');
  if (source) inspector.open(CARDS.find(c => c.code === source.dataset.code), source);
});

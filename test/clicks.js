// To be loaded into the open page (import('/test/clicks.js')): presses buttons and moves sliders at random, like an impatient visitor,
// and collects everything that goes wrong. monkey(files, steps, seed) → list of errors
export async function monkey(files, steps = 60, seed = 1) {
  const app = globalThis.forwardmii,
    errors = [],
    trace = [];
  let s = seed;
  const rnd = n => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) >>> 8) % n,
    any = L => L[rnd(L.length)],
    fail = app.fail,
    log = console.error,
    note = x =>
      errors.push(
        `${app.ch?.file} ${app.view.tab}: ${trace.slice(-3).join(' > ')}: ${x?.stack?.split('\n').slice(0, 3).join(' ') ?? x}`,
      );
  app.fail = note;
  console.error = x => note(x);
  const quiet = new Set([
      'open',
      'save',
      'save-all',
      'replace',
      'add-picture',
      'own-font',
      'whole-from',
      'whole-save',
      'save-dol',
      'replace-music',
      'save-music',
      'look',
      'demo',
      'more',
      'element-menu',
      'help',
      'home',
      'close',
      'item',
      'night',
      'back',
    ]),
    tick = () => new Promise(r => setTimeout(r));
  try {
    for (const f of files) {
      const [c] = await app.open([f]);
      if (!c?.editable) continue;
      for (const tab of ['icon', 'banner', 'sound', 'names', 'start', 'id']) {
        app.tab(tab);
        await tick();
        if (app.view.tab !== tab) continue;
        const N = ['icon', 'banner'].includes(tab) ? steps : 8;
        for (let i = 0; i < N; i++) {
          const side = document.getElementById('side'),
            what = rnd(10);
          try {
            if (what < 3 && N > 8) {
              const b = any([...side.querySelectorAll('#e-list [data-act=select]')]);
              trace.push('select ' + b?.dataset.k);
              b?.click();
            } else if (what < 7) {
              const b = any(
                [...side.querySelectorAll('button[data-act]:not(:disabled)')].filter(
                  x => !quiet.has(x.dataset.act) && x.dataset.act,
                ),
              );
              if (!b) continue;
              trace.push('press ' + JSON.stringify(b.dataset));
              b.click();
            } else {
              const e = any([...side.querySelectorAll('[data-in]')]);
              if (!e) continue;
              if (e.type === 'range') e.value = +e.min + (rnd(1000) / 999) * (e.max - e.min);
              else if (e.type === 'checkbox') e.checked = !e.checked;
              else if (e.type === 'radio') e.checked = true;
              else if (e.type === 'color') e.value = '#' + (0x100000 + rnd(0xefffff)).toString(16);
              else if (e.matches('select')) e.selectedIndex = rnd(e.options.length);
              else e.value = any(['12', '0', '-5', '1,5', 'abc', '', '100', 'ABCD', '300']);
              trace.push(`set ${JSON.stringify(e.dataset)} ${e.value}`);
              if (['range', 'color'].includes(e.type)) e.dispatchEvent(new Event('input', { bubbles: true }));
              e.dispatchEvent(new Event('change', { bubbles: true }));
            }
            await tick();
            app.tick(1 + rnd(3));
            if (rnd(9) === 0) {
              const a = any(['undo', 'undo', 'redo', 'play', 'frame', 'nudge', 'grow', 'step']);
              trace.push(a);
              if (app.places.has('element') || !['nudge', 'grow'].includes(a))
                await app.run_(() => app.act(a, { by: 1.05, x: 3, y: 1 }));
            }
          } catch (x) {
            note(x);
          }
          document.getElementById('menu')?.remove();
        }
      }
      app.player.stop(true);
      const over = document.querySelector('#side').scrollWidth - document.querySelector('#side').clientWidth;
      if (over > 2) note('too wide by ' + over);
      app.items.splice(app.items.indexOf(c), 1);
      app.go({ n: 'home' });
    }
  } finally {
    app.fail = fail;
    console.error = log;
  }
  return errors;
}

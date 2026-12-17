// Rückmeldung Dezember: Anki-Tage, Zeit an nicht abgehakten Blöcken, Pause vor Ende der Pomodoro-Runde, „Genauer zuordnen?“
const L = require('./lib');

L.run(async () => {
  // 1) Anki-Tage: wie die Lerntage (Sonntag frei = kein Anki), eigene Auswahl, Pausen, „Anki heute trotzdem“
  const umf = ['voll', 'voll', 'voll', 'voll', 'voll', 'halb', 'frei'];
  let seed = { meta: { config: { anki: true, ankiAb: '2026-12-01', tagesumfang: umf } },
    pausen: { p1: { von: '2026-12-22', bis: '2026-12-22', art: 'wdh', name: 'Wdh-Pause' } } };
  let p = await L.open(seed, 'sim-2026-12-20-1000', 1280); // Sonntag
  L.ok('freier Sonntag: keine Anki-Zeile', !(await p.$('[data-k=r-anki]')));
  L.expect('Anki am Tag: Sa ja, So nein, Wiederholungspause nein, Mo ja', await p.evaluate(() => ['2026-12-19', '2026-12-20', '2026-12-22', '2026-12-21'].map((d) => window.__ls.ankiAm(d))), [true, false, false, true]);
  L.expect('frei gehalten nur an Anki-Tagen', await p.evaluate(() => ['2026-12-20', '2026-12-21'].map((d) => window.__ls.ankiReserve(d))), [0, 30]);
  await L.click(p, '[data-a=startAdd]'); await L.click(p, '[data-a=addMore]');
  await L.click(p, '[data-a=ankiExtra]');
  L.ok('„Anki heute trotzdem“: Zeile da', !!(await p.$('[data-k=r-anki]')));
  L.expect('trotzdem: keine frei gehaltene Zeit', await p.evaluate(() => window.__ls.ankiReserve('2026-12-20')), 0);
  await L.go(p, 'einstellungen');
  L.has('Einstellungen: Anki-Tage', await L.text(p), 'Wie deine Lerntage');
  L.expect('Auswahl zeigt die Lerntage', await p.$$eval('[data-a=esAnkiTag]', (b) => b.map((x) => x.getAttribute('aria-pressed'))), ['true', 'true', 'true', 'true', 'true', 'true', 'false']);
  await L.click(p, '[data-a=esAnkiTag][data-i="0"]'); // Montag aus
  await L.click(p, '[data-a=esAnkiTag][data-i="6"]'); // Sonntag an
  let s = await L.store(p);
  L.expect('eigene Anki-Tage gespeichert', s.meta.config.ankiTage, [false, true, true, true, true, true, true]);
  L.expect('Mo nein, So ja', await p.evaluate(() => ['2026-12-21', '2026-12-27'].map((d) => window.__ls.ankiAm(d))), [false, true]);
  await L.click(p, '[data-a=esAnkiTageLern]');
  s = await L.store(p);
  L.expect('wieder wie die Lerntage', s.meta.config.ankiTage, null);
  await L.noHScroll(p, 'Einstellungen Anki 1280');
  await p.context().close();

  p = await L.open(seed, 'sim-2026-12-20-1000', 390);
  await L.go(p, 'einstellungen');
  await L.noHScroll(p, 'Einstellungen Anki-Tage 390 px');
  await p.context().close();

  // 2) Zeit bleibt nach dem Stopp sichtbar, auch wenn der Block nicht abgehakt ist
  seed = { bloecke: { b1: { titel: 'Fälle IPR', woche: '2026-12-14', tag: '2026-12-17', status: 'offen', quelle: 'frei', erstellt: 1, ohneThema: true } } };
  p = await L.open(seed, 'sim-2026-12-17-1000', 390);
  L.ok('ohne Zeit: kein Zeitfeld am offenen Block', !(await p.$('[data-k=r-bb1] .timechip')));
  await L.click(p, '[data-a=startT][data-art=b][data-id=b1]');
  await L.sim(p, '2026-12-17', 10 * 60 + 45);
  await L.click(p, '[data-a=stopT]');
  L.has('nach dem Stopp: Zeit an der Zeile', await L.text(p, '[data-k=r-bb1]'), '0:45');
  L.ok('noch nicht erledigt', !(await p.$eval('[data-k=r-bb1]', (e) => e.classList.contains('done'))));
  await L.click(p, '[data-k=r-bb1] .timechip');
  await L.fill(p, '#zeit-b-b1', '50');
  await L.click(p, '[data-a=saveT]');
  L.expect('Zeit von Hand am offenen Block', (await L.store(p)).bloecke.b1.zeit, 50);
  await L.noHScroll(p, 'offener Block mit Zeit 390 px');
  await p.context().close();

  // 3) Pomodoro: Pause kurz vor Ende der Runde zählt als Pause, danach neue Runde
  seed = { meta: { config: { pomodoro: true, pomoArbeit: 45, pomoPause: 5 } }, bloecke: { b1: { titel: 'Fälle lesen', woche: '2026-12-14', tag: '2026-12-17', status: 'offen', quelle: 'frei', erstellt: 1 } } };
  p = await L.open(seed, 'sim-2026-12-17-1000', 1280);
  await L.click(p, '[data-a=startT][data-art=b][data-id=b1]');
  await L.sim(p, '2026-12-17', 10 * 60 + 43);
  await L.click(p, '[data-a=uhrPause]');
  await L.sim(p, '2026-12-17', 10 * 60 + 50);
  await L.click(p, '[data-a=uhrWeiter]');
  await L.sim(p, '2026-12-17', 10 * 60 + 53);
  let bar = await L.text(p, '.timerbar');
  L.hasNot('nach der Pause keine neue Pausen-Aufforderung', bar, 'Zeit für eine Pause');
  L.has('neue Runde 2', bar, 'Runde 2');
  // ganz kurze Unterbrechung (2 min) setzt die Runde nicht zurück
  await L.sim(p, '2026-12-17', 11 * 60 + 30); // 43 + 40 = 83 min gearbeitet, Runde 2 bei 40 von 45
  await L.click(p, '[data-a=uhrPause]');
  await L.sim(p, '2026-12-17', 11 * 60 + 32);
  await L.click(p, '[data-a=uhrWeiter]');
  await L.sim(p, '2026-12-17', 11 * 60 + 38);
  bar = await L.text(p, '.timerbar');
  L.has('kurze Unterbrechung: Runde läuft weiter bis zur Pause', bar, 'Zeit für eine Pause');
  await p.context().close();

  // 4) „Genauer zuordnen?“: Einheiten an einem Oberthema mit Unterthemen oder nur an einem Gebiet
  const blk = (titel, extra) => Object.assign({ titel: titel, woche: '2026-12-14', tag: '2026-12-15', status: 'erledigt', erledigtAm: '2026-12-15', quelle: 'frei', erstellt: 1, gebiet: 'g', wdhArt: 'anki', wiederholen: false }, extra);
  seed = { themen: { g: { name: 'Schwerpunkt', eltern: null, reihenfolge: 1 }, i: { name: 'IPR', eltern: 'g', reihenfolge: 1 }, i1: { name: 'IPR I', eltern: 'i', reihenfolge: 1 },
    e1: { name: 'Einheit 1', eltern: 'i1', reihenfolge: 1 }, x: { name: 'Blatt', eltern: 'g', reihenfolge: 2 }, z: { name: 'Zivilrecht', eltern: null, reihenfolge: 2 } },
  bloecke: {
    b1: blk('IPR Einheit 2 Fälle', { thema: 'i1', erledigtAm: '2026-12-16', tag: '2026-12-16', erstellt: 1 }),
    b2: blk('IPR Einheit 1 lesen', { thema: 'i1', erstellt: 2 }),
    b3: blk('Überblick', { thema: 'i1', erstellt: 3 }),
    b4: blk('To-do', { thema: 'i1', erstellt: 4, wdhArt: 'einmalig' }),
    b5: blk('Blatt 3', { thema: 'x', erstellt: 5 }),
    b6: blk('PÜ Einheit 4', { thema: null, erstellt: 6 }),
    b7: blk('Nur Zivilrecht', { thema: null, gebiet: 'z', erstellt: 7 }),
    b8: blk('Alt', { thema: null, erledigtAm: '2026-09-01', tag: '2026-09-01', erstellt: 8 }),
    b9: blk('Morgen IPR', { thema: null, status: 'offen', erledigtAm: null, tag: '2026-12-18', erstellt: 9 }),
    b10: blk('Wdh-Einheit ohne Thema', { thema: null, erstellt: 10, wdhArt: 'app', wiederholen: true }) } };
  p = await L.open(seed, 'sim-2026-12-17-1000', 1280);
  await L.go(p, 'themen');
  await L.click(p, '[data-a=thAllG]');
  let t = await L.text(p, '[aria-label="Genauer zuordnen"]');
  L.has('Liste „Genauer zuordnen?“', t, 'Genauer zuordnen? · 7');
  L.has('nur Gebiet „Schwerpunkt“ dabei', t, 'PÜ Einheit 4');
  L.has('nur Gebiet ohne Unterthemen dabei', t, 'Nur Zivilrecht');
  L.has('offene Einheit dabei', t, 'noch offen');
  L.hasNot('Thema ohne Unterthemen nicht dabei', t, 'Blatt 3');
  L.hasNot('älter als 60 Tage nicht dabei', t, 'Alt');
  L.hasNot('Einheit aus dem Eingang nicht doppelt', t, 'Wdh-Einheit');
  // mehrere Ebenen auf einmal, Vorhandenes („IPR“) wird weiterverwendet
  await L.fill(p, '#gzn-b6', 'ipr / PÜ / Einheit 4');
  await L.click(p, '[data-a=gzNeu][data-id=b6]');
  s = await L.store(p);
  const pue = Object.keys(s.themen).find((k) => s.themen[k].name === 'PÜ');
  const e4 = Object.keys(s.themen).find((k) => s.themen[k].name === 'Einheit 4');
  L.expect('Weg angelegt: IPR (vorhanden) › PÜ › Einheit 4', [pue && s.themen[pue].eltern, e4 && s.themen[e4].eltern, Object.keys(s.themen).filter((k) => s.themen[k].name.toLowerCase() === 'ipr').length], ['i', pue, 1]);
  L.expect('Einheit hängt an Einheit 4, Gebiet bleibt', [s.bloecke.b6.thema, s.bloecke.b6.gebiet], [e4, 'g']);
  await L.click(p, '.toast [data-a=undo]');
  await p.waitForTimeout(200);
  s = await L.store(p);
  L.expect('Rückgängig nimmt alle neuen Ebenen und die Zuordnung zurück', [Object.values(s.themen).some((x) => x.name === 'PÜ'), s.bloecke.b6.thema], [false, null]);
  // ohne Auswahl: neues Unterthema direkt unter dem bisherigen Thema
  await L.fill(p, '#gzn-b1', 'Einheit 2');
  await L.click(p, '[data-a=gzNeu][data-id=b1]');
  s = await L.store(p);
  const neu = Object.keys(s.themen).find((k) => s.themen[k].name === 'Einheit 2');
  L.ok('Unterthema angelegt unter dem gewählten (IPR I)', neu && s.themen[neu].eltern === 'i1');
  L.expect('Einheit hängt am neuen Unterthema', s.bloecke.b1.thema, neu);
  L.ok('Anki-Einheit: kein App-Wiederholungsstand am Thema', !s.themen[neu].sr);
  // mit Auswahl: neues Unterthema unter dem gewählten
  await p.selectOption('#gz-b9', 'i1'); await p.waitForTimeout(150);
  L.ok('Feld zeigt, wohin das Neue kommt', (await p.getAttribute('#gzn-b9', 'placeholder')).includes('IPR I'));
  await L.fill(p, '#gzn-b9', 'Einheit 5');
  await L.click(p, '[data-a=gzNeu][data-id=b9]');
  s = await L.store(p);
  const e5 = Object.keys(s.themen).find((k) => s.themen[k].name === 'Einheit 5');
  L.expect('unter dem gewählten Unterthema angelegt, offene Einheit zugeordnet', [e5 && s.themen[e5].eltern, s.bloecke.b9.thema, s.bloecke.b9.status], ['i1', e5, 'offen']);
  // vorhandenes Unterthema wählen
  await p.selectOption('#gz-b2', 'e1');
  await L.click(p, '[data-a=gzZu][data-id=b2]');
  L.expect('vorhandenes Unterthema zugeordnet', (await L.store(p)).bloecke.b2.thema, 'e1');
  // „Passt so“
  await L.click(p, '[data-a=gzOk][data-id=b3]');
  s = await L.store(p);
  L.expect('passt so: bleibt am Oberthema', [s.bloecke.b3.thema, s.bloecke.b3.genauOk], ['i1', true]);
  L.hasNot('„Passt so“ verschwindet aus der Liste', await L.text(p, '[aria-label="Genauer zuordnen"]'), 'Überblick');
  await p.context().close();

  p = await L.open(seed, 'sim-2026-12-17-1000', 390);
  await L.go(p, 'themen');
  await L.noHScroll(p, 'Genauer zuordnen 390 px');
  await p.context().close();
});

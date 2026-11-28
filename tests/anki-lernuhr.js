// Anki als Kern der Wiederholung, Zeit je Thema, Themen-Zuordnung nach dem Timer, Lernuhr mit Pause und Pomodoro
const L = require('./lib');

L.run(async () => {
  // 1) Thema nach dem Timer zuordnen, „durchgearbeitet?“ nach dem Abhaken, Zeit je Thema
  let seed = { themen: { g: { name: 'Strafrecht', eltern: null, reihenfolge: 1 }, t1: { name: 'Mord', eltern: 'g', reihenfolge: 1 } },
    bloecke: { b1: { titel: 'Fälle lesen', woche: '2026-11-23', tag: '2026-11-27', status: 'offen', quelle: 'frei', erstellt: 1 } } };
  let p = await L.open(seed, 'sim-2026-11-27-1000', 1280);
  await L.click(p, '[data-a=startT][data-art=b][data-id=b1]');
  await L.sim(p, '2026-11-27', 10 * 60 + 40);
  await L.click(p, '[data-a=stopT]');
  L.has('nach dem Timer: Frage nach dem Thema', await L.text(p, '.frage'), 'Zu welchem Thema');
  await L.click(p, '[data-a=frageThSuche]');
  await L.fill(p, '#thb-b1-q', 'Mord');
  await L.click(p, '[data-a=saveThB]');
  let s = await L.store(p);
  L.expect('Thema am Block gesetzt, Gebiet folgt', [s.bloecke.b1.thema, s.bloecke.b1.gebiet], ['t1', 'g']);
  await L.click(p, '[data-a=tBlock][data-id=b1]');
  L.has('nach dem Abhaken: durchgearbeitet?', await L.text(p, '.frage'), 'Mord');
  await L.click(p, '[data-a=frageDurch]');
  s = await L.store(p);
  L.expect('Thema durchgearbeitet', s.themen.t1.durchAm, '2026-11-27');
  // Nächster Tag: weiterarbeiten an einem neuen Block, Zeit bleibt je Tag, das Thema zählt alles
  await L.sim(p, '2026-11-28', 9 * 60);
  await L.click(p, '[data-a=startAdd]'); await L.fill(p, '#neu-eintrag', 'Mord Fall 2');
  await L.fill(p, '#neu-thema-q', 'Mord'); await L.click(p, '[data-a=doAdd]');
  const st2 = await L.store(p); const id2 = Object.keys(st2.bloecke).find((k) => st2.bloecke[k].titel === 'Mord Fall 2');
  await L.click(p, '[data-a=startT][data-art=b][data-id="' + id2 + '"]');
  await L.sim(p, '2026-11-28', 9 * 60 + 30); await L.click(p, '[data-a=stopT]');
  L.ok('Block mit Thema: keine Frage', !(await p.$('.frage')));
  L.expect('erfasst je Tag', await p.evaluate(() => [window.__ls.erfasstAt('2026-11-27'), window.__ls.erfasstAt('2026-11-28')]), [40, 30]);
  L.expect('Zeit je Thema und Gebiet (nicht abgehakt zählt mit)', await p.evaluate(() => [window.__ls.themaZeit('t1'), window.__ls.themaZeit('g')]), [70, 70]);
  await L.go(p, 'themen');
  L.has('Themen zeigen „bisher“', await L.text(p, '#main'), 'bisher 1:10 h');
  await p.context().close();

  // 2) Lernuhr: Pause hält die Zeit an, Pomodoro färbt die Uhr (kein Ton), lange Pausen werden gelb, nie rot
  seed = { meta: { config: { pomodoro: true } }, bloecke: { b1: { titel: 'Fälle lesen', woche: '2026-11-23', tag: '2026-11-28', status: 'offen', quelle: 'frei', erstellt: 1 } } };
  p = await L.open(seed, 'sim-2026-11-28-1000', 390);
  await L.click(p, '[data-a=startT][data-art=b][data-id=b1]');
  await L.sim(p, '2026-11-28', 10 * 60 + 10);
  L.has('Pomodoro: Runde 1', await L.text(p, '.timerbar'), 'Runde 1');
  await L.sim(p, '2026-11-28', 10 * 60 + 26);
  L.has('nach 25 min: Zeit für eine Pause', await L.text(p, '.timerbar'), 'Zeit für eine Pause');
  L.ok('grün', await p.$eval('.timerbar', (e) => e.classList.contains('p-fertig')));
  await L.click(p, '[data-a=uhrPause]');
  await L.sim(p, '2026-11-28', 10 * 60 + 29);
  L.has('in der Pause: Rest der Pause', await L.text(p, '.timerbar'), 'Pause · noch');
  await L.sim(p, '2026-11-28', 10 * 60 + 33);
  L.ok('Pause zu lang: gelb', await p.$eval('.timerbar', (e) => e.classList.contains('p-ueber')));
  await L.click(p, '[data-a=uhrWeiter]');
  L.has('danach Runde 2', await L.text(p, '.timerbar'), 'Runde 2');
  await L.noHScroll(p, 'Lernuhr 390 px');
  await L.sim(p, '2026-11-28', 10 * 60 + 43);
  await L.click(p, '[data-a=stopT]');
  s = await L.store(p);
  L.expect('gezählt ohne Pause: 26 + 10 min', s.bloecke.b1.zeit, 36);
  // Lernuhr ohne Zahlen
  await p.evaluate(() => { window.__ls.test.patch('meta', 'config', { lernuhr: false, pomodoro: false }); });
  await L.click(p, '[data-a=tBlock][data-id=b1]'); await L.click(p, '[data-a=tBlock][data-id=b1]');
  await L.click(p, '[data-a=startT][data-art=b][data-id=b1]');
  L.ok('Lernuhr aus: keine Zahl oben', !(await p.$('#timer-el')));
  await p.context().close();

  // 3) Anki: Zeile jeden Tag, Zeit je Thema auf jeder Ebene (mehrmals am Tag), Wiederholungen zählen auch für Ober- und Unterthemen,
  //    je Lerneinheit Anki / einmalig / App, Liste „Noch Karten anlegen“, abhaken von Hand, Platz frei halten
  seed = { meta: { config: { anki: true, ankiAb: '2026-11-01', ankiMin: 30 } },
    themen: { o: { name: 'Öffentliches Recht', eltern: null, reihenfolge: 1 }, v: { name: 'VerwR BT', eltern: 'o', reihenfolge: 1 }, pol: { name: 'Polizeirecht', eltern: 'v', reihenfolge: 1 }, gef: { name: 'Gefahrbegriff', eltern: 'pol', reihenfolge: 1 },
      i: { name: 'IPR', eltern: null, reihenfolge: 2 } },
    bloecke: { b1: { titel: 'Gefahrbegriff lernen', woche: '2026-11-23', tag: '2026-11-25', status: 'offen', quelle: 'frei', thema: 'gef', gebiet: 'o', erstellt: 1 } },
    termine: { k1: { titel: 'Probeklausur', datum: '2026-11-20', art: 'klausur', gebiet: 'i', fehler: [{ text: 'Rücktritt vergessen' }] } } };
  p = await L.open(seed, 'sim-2026-11-25-1000', 1280);
  L.has('Anki steht in Heute', await L.text(p, '#main'), 'Wiederholung mit Anki');
  await L.click(p, '[data-a=ankiWahl]');
  await L.fill(p, '#anki-th-q', 'Polizei'); await L.click(p, '[data-a=ankiThStart]');
  L.has('Timer zeigt den Weg', await L.text(p, '.timerbar'), 'Polizeirecht');
  await L.sim(p, '2026-11-25', 10 * 60 + 20); await L.click(p, '[data-a=stopT]');
  await L.click(p, '[data-a=ankiWahl]'); await L.click(p, '[data-a=ankiStart][data-k="#"]');
  await L.sim(p, '2026-11-25', 10 * 60 + 30); await L.click(p, '[data-a=stopT]');
  await L.click(p, '[data-a=ankiWahl]');
  L.ok('zuletzt wiederholt steht zur Wahl', !!(await p.$('[data-a=ankiStart][data-k=pol]')));
  await L.click(p, '[data-a=ankiStart][data-k=pol]');
  await L.sim(p, '2026-11-25', 10 * 60 + 45); await L.click(p, '[data-a=stopT]');
  let s3 = await L.store(p);
  L.expect('Zeit je Thema, mehrmals am Tag', s3.tage['2026-11-25'].anki.zeiten, { pol: 35, '#': 10 });
  L.expect('zählt zur erfassten Zeit und nach oben', await p.evaluate(() => [window.__ls.erfasstAt('2026-11-25'), window.__ls.themaZeit('o'), window.__ls.themaZeit('i')]), [45, 35, 0]);
  await L.sim(p, '2026-11-26', 9 * 60);
  await L.click(p, '[data-a=ankiWahl]'); await L.click(p, '[data-a=ankiStart][data-k=v]').catch(() => {});
  if (!(await p.$('.timerbar'))) { await L.fill(p, '#anki-th-q', 'VerwR'); await L.click(p, '[data-a=ankiThStart]'); }
  await L.sim(p, '2026-11-26', 9 * 60 + 10); await L.click(p, '[data-a=stopT]');
  L.expect('Wiederholungen: Unterthema, Thema, Oberthema, anderes Gebiet', await p.evaluate(() => ['gef', 'pol', 'o', 'i'].map((k) => window.__ls.ankiTage(k).length)), [2, 2, 2, 0]);
  // Abhaken von Hand, nochmal tippen nimmt zurück
  await L.click(p, '[data-a=tAnki]');
  L.expect('abgehakt', (await L.store(p)).tage['2026-11-26'].anki.erledigt, true);
  await L.click(p, '[data-a=tAnki]');
  L.expect('nochmal tippen nimmt zurück', (await L.store(p)).tage['2026-11-26'].anki.erledigt, null);
  // Zeit von Hand ändern
  await L.click(p, '[data-a=openT][data-ref="a:2026-11-26~v"]'); await L.fill(p, '#zeit-a-2026-11-26\\~v', '25'); await L.click(p, '[data-a=saveT]');
  L.expect('Zeit von Hand', (await L.store(p)).tage['2026-11-26'].anki.zeiten.v, 25);
  // Frei gehalten: Freitag (voller Tag) hat 30 min weniger Platz als ohne Anki
  const cap = await p.evaluate(() => { const a = window.__ls.capacity2('2026-11-23')['2026-11-27']; window.__ls.test.patch('meta', 'config', { anki: false }); const b = window.__ls.capacity2('2026-11-23')['2026-11-27']; window.__ls.test.patch('meta', 'config', { anki: true }); return Math.round((b - a) * 60); });
  L.expect('Anki hält 30 min frei', cap, 30);
  // Lerneinheit: Voreinstellung Anki → nach dem Abhaken auf „Noch Karten anlegen“
  await L.sim(p, '2026-11-25', 20 * 60);
  await p.evaluate(() => window.__ls.test.patch('bloecke', 'b1', { tag: '2026-11-26', woche: '2026-11-23' }));
  await L.sim(p, '2026-11-26', 10 * 60);
  await L.click(p, '[data-a=tBlock][data-id=b1]');
  let s4 = await L.store(p);
  L.expect('abgehakt mit Voreinstellung Anki: keine App-Wiederholung', [s4.bloecke.b1.wdhArt, s4.bloecke.b1.wiederholen], ['anki', false]);
  L.ok('Thema nicht in der App-Wiederholung', !(await p.evaluate(() => window.__ls.srItems().some((x) => x.id === 'gef'))));
  L.has('Noch Karten anlegen', await L.text(p, '[data-k=ankioffen]'), 'Gefahrbegriff lernen');
  await L.click(p, '[data-a=ankiBOk][data-id=b1]');
  L.expect('Karten angelegt', (await L.store(p)).bloecke.b1.kartenAm, '2026-11-26');
  // Art an der Lerneinheit ändern: App startet die Wiederholung der App, einmalig beendet sie
  await L.click(p, '[data-a=bArt][data-id=b1][data-v=app]');
  L.ok('App: Thema wird in der App wiederholt', await p.evaluate(() => window.__ls.srItems().some((x) => x.id === 'gef')));
  await L.click(p, '[data-a=bArt][data-id=b1][data-v=einmalig]');
  s4 = await L.store(p);
  L.expect('einmalig', [s4.bloecke.b1.wdhArt, s4.bloecke.b1.wiederholen], ['einmalig', false]);
  L.ok('einmalig: nicht in der App-Wiederholung', !(await p.evaluate(() => window.__ls.srItems().some((x) => x.id === 'gef'))));
  // Beim Hinzufügen unter „Mehr“ wählen
  await L.click(p, '[data-a=startAdd]'); await L.fill(p, '#neu-eintrag', 'Skript drucken');
  await L.click(p, '[data-a=addMore]'); await L.click(p, '[data-a=addArt][data-v=einmalig]'); await L.click(p, '[data-a=doAdd]');
  s4 = await L.store(p);
  L.expect('beim Hinzufügen gewählt', Object.values(s4.bloecke).find((b) => b.titel === 'Skript drucken').wdhArt, 'einmalig');
  // Klausurfehler je Fehler: nach Anki → Liste unter Anki → angelegt
  await L.go(p, 'kalender'); await L.click(p, '[data-a=kTab][data-v=zahlen]');
  await L.click(p, '[data-a=klOpen][data-id=k1]'); await L.click(p, '[data-a=klAnki][data-id=k1][data-i="0"]');
  await L.go(p, 'heute');
  L.has('Fehler unter Anki', await L.text(p, '[data-k=r-anki]'), 'Rücktritt vergessen');
  await L.click(p, '[data-a=ankiFOk]');
  L.expect('Karte angelegt', (await L.store(p)).termine.k1.fehler[0].ankiAm, '2026-11-26');
  // Thema: Anki-Stand, „sitzt“ von Hand; neue Themen ohne Sonderregel
  await L.go(p, 'themen');
  L.has('Themenliste: Anki-Stand', await L.text(p, '#main'), 'Anki 2×');
  await L.fill(p, '#th-q', 'Gefahrbegriff'); await L.click(p, '[data-a=thSel][data-id=gef]'); await L.fill(p, '#th-q', '');
  L.has('Thema: Anki 2× wiederholt', await L.text(p, '[data-k=thd-gef]'), 'Anki: 2× wiederholt');
  await L.click(p, '[data-a=thSitzt][data-id=gef]');
  L.expect('sitzt von Hand', (await L.store(p)).themen.gef.sitzt, '2026-11-26');
  await L.click(p, '[data-a=thNew]'); await L.fill(p, '#th-new', 'Zivilrecht'); await L.click(p, '[data-a=thNewSave]');
  s4 = await L.store(p);
  L.ok('neues Thema ohne Sonderregel', !Object.values(s4.themen).find((t) => t.name === 'Zivilrecht').wdhOrt);
  // Einstellungen: Voreinstellung für neue Lerneinheiten
  await L.go(p, 'einstellungen');
  await L.click(p, '[data-a=esArtStd][data-v=app]');
  L.expect('Voreinstellung App', (await L.store(p)).meta.config.wdhArtStandard, 'app');
  await L.noHScroll(p, 'Einstellungen Anki');
  await p.context().close();
  p = await L.open(seed, 'sim-2026-11-25-1000', 390);
  await L.click(p, '[data-a=ankiWahl]');
  await L.noHScroll(p, 'Anki-Auswahl 390 px');
  await p.context().close();

  // 4) Woche: Anki je Tag (Spalte und Liste), abhaken in der Spalte, „Thema …“ im Wochenmenü
  seed = { meta: { config: { anki: true, ankiAb: '2026-11-01' } }, themen: { g: { name: 'Strafrecht', eltern: null, reihenfolge: 1 } },
    tage: { '2026-11-24': { anki: { erledigt: true, zeiten: { g: 25 } } } },
    bloecke: { b1: { titel: 'Fälle lesen', woche: '2026-11-23', tag: '2026-11-27', status: 'offen', quelle: 'frei', erstellt: 1 } } };
  p = await L.open(seed, 'sim-2026-11-25-1000', 1280);
  await L.go(p, 'woche');
  L.has('Spalte: Anki mit Zeit', await L.text(p, '[data-k=wc-2026-11-24]'), 'Anki0:25 h');
  L.has('kommender Tag: etwa 30 min', await L.text(p, '[data-k=wc-2026-11-27]'), 'etwa 30 min');
  await L.click(p, '[data-k=wc-2026-11-25] [data-a=wTick][data-k=a]');
  L.expect('in der Spalte abgehakt', (await L.store(p)).tage['2026-11-25'].anki.erledigt, true);
  L.ok('kommender Tag: kein Abhaken', !(await p.$('[data-k=wc-2026-11-27] [data-a=wTick][data-k=a]')));
  await L.click(p, '[data-a=wMenu][data-id=b1]'); await L.click(p, '[data-a=wThB][data-id=b1]');
  await L.fill(p, '#thb-b1-q', 'Straf'); await L.click(p, '[data-a=saveThB]');
  L.expect('Thema aus der Woche', (await L.store(p)).bloecke.b1.thema, 'g');
  await p.context().close();
  p = await L.open(seed, 'sim-2026-11-25-1000', 390);
  await L.go(p, 'woche');
  L.has('Liste: Anki im Tag', await L.text(p, '[data-k=d-2026-11-24]'), 'Anki');
  await L.noHScroll(p, 'Woche mit Anki 390 px');
  await L.go(p, 'heute');
  L.ok('Heute: Plan als eine Liste', !!(await p.$('.plan > .row')));
  await L.noHScroll(p, 'Heute ruhige Zeilen 390 px');
  await p.context().close();
});

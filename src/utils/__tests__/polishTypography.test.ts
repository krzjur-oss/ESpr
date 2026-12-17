import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { bindPolishOrphans, formatPolishReactNode } from '../polishTypography';

describe('Polish typography orphan binding & symmetric A4 margins', () => {
  it('wiąże jednoliterowe spójniki (a, i, o, u, w, z) niezależnie od wielkości liter twardą spacją \\u00A0', () => {
    expect(bindPolishOrphans('Praca w szkole i w domu')).toBe(
      'Praca w\u00A0szkole i\u00A0w\u00A0domu'
    );
    expect(bindPolishOrphans('Osiągnięcia o wysokim znaczeniu u uczniów a wyniki')).toBe(
      'Osiągnięcia o\u00A0wysokim znaczeniu u\u00A0uczniów a\u00A0wyniki'
    );
    expect(bindPolishOrphans('OPINIA O FUNKCJONOWANIU UCZNIA W SZKOLE')).toBe(
      'OPINIA O\u00A0FUNKCJONOWANIU UCZNIA W\u00A0SZKOLE'
    );
    expect(bindPolishOrphans('str. 1 z 3')).toBe('str. 1 z\u00A03');
  });

  it('obsługuje nawiasy, cudzysłowy, początek linii i łańcuchy spójników oraz jest idempotentne', () => {
    const input = 'W klasie (i poza nią) „w grupie”\nU uczniów z 5B — a także o 10:00';
    const once = bindPolishOrphans(input);
    expect(once).toBe(
      'W\u00A0klasie (i\u00A0poza nią) „w\u00A0grupie”\nU\u00A0uczniów z\u00A05B — a\u00A0także o\u00A010:00'
    );
    expect(bindPolishOrphans(once)).toBe(once);
  });

  it('nie psuje skrótów z kropką, podpunktów literowych, ukośników ani podziałów wiersza', () => {
    expect(bindPolishOrphans('a) Uczenie się\nA. Uwagi\nw. sprawa\nuzyskał/a ocenę')).toBe(
      'a) Uczenie się\nA. Uwagi\nw. sprawa\nuzyskał/a ocenę'
    );
  });

  it('transformuje poddrzewo React i wiąże spójnik przed elementem liniowym, pomijając pola formularza', () => {
    const tree = React.createElement(
      'div',
      null,
      React.createElement(
        'p',
        null,
        'Udział w ',
        React.createElement('strong', null, 'konkursach'),
        ' z ',
        React.createElement('span', null, 'matematyki')
      ),
      React.createElement('input', { defaultValue: 'tekst w polu', readOnly: true }),
      React.createElement('textarea', { defaultValue: 'akapit w polu', readOnly: true })
    );

    const html = renderToStaticMarkup(
      React.createElement(React.Fragment, null, formatPolishReactNode(tree))
    );
    expect(html).toContain('Udział w\u00A0<strong>konkursach</strong> z\u00A0<span>matematyki</span>');
    expect(html).toContain('value="tekst w polu"');
    expect(html).toContain('>akapit w polu</textarea>');
  });

  it('utrzymuje równe 20 mm marginesy lewy i prawy w arkuszach A4 (ekran i @media print)', () => {
    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const css = fs.readFileSync(cssPath, 'utf8');

    const sheetPaddingMatches = css.match(/padding:\s*14mm\s+20mm\s+11mm\s+20mm/g);
    expect(sheetPaddingMatches?.length).toBeGreaterThanOrEqual(2);
    expect(css).toContain('width: 210mm;');
    expect(css).toContain('overflow-wrap: anywhere;');
  });
});

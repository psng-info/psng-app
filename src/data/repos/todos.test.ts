import { describe, expect, it } from 'vitest';
import type { Values } from '@/domain/rows';
import { TODO_HEADER, todoValues } from '@/domain/todos/test-helpers';
import { SHEET_IDS } from '../config';
import { SheetsError, type SheetsAdapter } from '../sheets/SheetsAdapter';
import { parseCell, splitRange } from '../sheets/table';
import { parseTodos, nextTodoId } from '@/domain/todos';
import {
  addTodoNote,
  clearCreatedTodo,
  completeTodo,
  createTodo,
  restoreTodo,
  revertNote,
  revertOwner,
  revertStatus,
  setOwner,
} from './todos';

const TODAY = new Date(2026, 10, 26);

/** Fake-Adapter: hält eine Tabelle im Speicher und merkt sich alle Aufrufe. */
function fake(values: Values) {
  const calls: { kind: string; args: unknown[] }[] = [];
  let reads = 0;
  const adapter: SheetsAdapter = {
    batchGet: (id, ranges) => {
      reads++;
      calls.push({ kind: 'get', args: [id, ranges] });
      return Promise.resolve([values.map((r) => [...r])]);
    },
    updateCell: (id, a1, value) => {
      calls.push({ kind: 'cell', args: [id, a1, value] });
      return Promise.resolve();
    },
    append: (id, range, row) => {
      calls.push({ kind: 'append', args: [id, range, row] });
      return Promise.resolve(null);
    },
  };
  return { adapter, calls, reads: () => reads };
}

const col = (name: string) => String.fromCharCode(65 + TODO_HEADER.indexOf(name));

describe('completeTodo', () => {
  const values = todoValues([
    { ID: 'T01', 'To-do': 'a' },
    { ID: 'T02', 'To-do': 'b', Status: 'läuft' },
  ]);

  it('liest frisch und schreibt Status, Erledigt, Geändert per Zelle', async () => {
    const f = fake(values);
    await completeTodo(f.adapter, 'T02', TODAY);
    expect(f.calls.map((c) => c.kind)).toEqual(['get', 'cell', 'cell', 'cell']);
    expect(f.calls.slice(1).map((c) => c.args)).toEqual([
      [SHEET_IDS.todos, `'To-dos'!${col('Status')}3`, 'erledigt'],
      [SHEET_IDS.todos, `'To-dos'!${col('Erledigt')}3`, '26.11.2026'],
      [SHEET_IDS.todos, `'To-dos'!${col('Geändert')}3`, '26.11.2026'],
    ]);
  });

  it('findet die Zeile über die ID, auch wenn die Reihenfolge sich geändert hat', async () => {
    const f = fake([values[0]!, values[2]!, values[1]!]);
    await completeTodo(f.adapter, 'T02', TODAY);
    expect((f.calls[1]?.args[1] as string).endsWith('2')).toBe(true);
  });

  it('Spalten über Kopfzeilen-Namen: andere Reihenfolge, fehlendes Geändert wird übersprungen', async () => {
    const f = fake([
      ['Notiz', 'Erledigt', 'ID', 'Status'],
      ['', '', 'T09', 'offen'],
    ]);
    await completeTodo(f.adapter, 'T09', TODAY);
    expect(f.calls.slice(1).map((c) => [c.args[1], c.args[2]])).toEqual([
      ["'To-dos'!D2", 'erledigt'],
      ["'To-dos'!B2", '26.11.2026'],
    ]);
  });

  it('Zeile fehlt: row_missing mit klarer Meldung, nichts geschrieben', async () => {
    const f = fake(values);
    const err = await completeTodo(f.adapter, 'T07', TODAY).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SheetsError);
    expect((err as SheetsError).kind).toBe('row_missing');
    expect((err as SheetsError).message).toBe(
      'Zeile für T07 nicht gefunden. Neu laden und nochmal versuchen.',
    );
    expect(f.calls.every((c) => c.kind === 'get')).toBe(true);
  });

  it('schon erledigt: kein Schreibzugriff, Datum bleibt', async () => {
    const f = fake(todoValues([{ ID: 'T01', Status: 'erledigt', Erledigt: '01.11.2026' }]));
    await completeTodo(f.adapter, 'T01', TODAY);
    expect(f.calls).toHaveLength(1);
  });

  it('fehlende Spalte ID oder Status: missing_column', async () => {
    const f = fake([['To-do'], ['x']]);
    await expect(completeTodo(f.adapter, 'T01', TODAY)).rejects.toMatchObject({
      kind: 'missing_column',
    });
  });
});

describe('restoreTodo', () => {
  const values = todoValues([
    { ID: 'T01', 'To-do': 'a', Status: 'erledigt', Erledigt: '26.11.2026' },
    { ID: 'T02', 'To-do': 'b', Status: 'erledigt', Erledigt: '26.11.2026' },
  ]);

  it('liest frisch und schreibt alten Status, leeres Erledigt, Geändert', async () => {
    const f = fake(values);
    await restoreTodo(f.adapter, 'T02', { status: 'läuft', doneOn: '' }, TODAY);
    expect(f.calls.map((c) => c.kind)).toEqual(['get', 'cell', 'cell', 'cell']);
    expect(f.calls.slice(1).map((c) => c.args)).toEqual([
      [SHEET_IDS.todos, `'To-dos'!${col('Status')}3`, 'läuft'],
      [SHEET_IDS.todos, `'To-dos'!${col('Erledigt')}3`, ''],
      [SHEET_IDS.todos, `'To-dos'!${col('Geändert')}3`, '26.11.2026'],
    ]);
  });
  it('unbekannte ID: row_missing, nichts geschrieben', async () => {
    const f = fake(values);
    await expect(
      restoreTodo(f.adapter, 'T99', { status: 'offen', doneOn: '' }, TODAY),
    ).rejects.toMatchObject({ kind: 'row_missing' });
    expect(f.calls.filter((c) => c.kind === 'cell')).toHaveLength(0);
  });
});

describe('addTodoNote', () => {
  it('hängt „TT.MM.: Text“ an die bestehende Notiz, stempelt Geändert', async () => {
    const f = fake(todoValues([{ ID: 'T01', Notiz: 'Alt' }]));
    await addTodoNote(f.adapter, 'T01', ' Neu ', TODAY);
    expect(f.calls.slice(1).map((c) => [c.args[1], c.args[2]])).toEqual([
      [`'To-dos'!${col('Notiz')}2`, 'Alt\n26.11.: Neu'],
      [`'To-dos'!${col('Geändert')}2`, '26.11.2026'],
    ]);
  });

  it('leerer Text schreibt nichts', async () => {
    const f = fake(todoValues([{ ID: 'T01' }]));
    await addTodoNote(f.adapter, 'T01', '  ', TODAY);
    expect(f.calls).toHaveLength(0);
  });
});

describe('createTodo', () => {
  it('liest frisch, vergibt die nächste ID und hängt die Zeile in Kopfzeilen-Reihenfolge an', async () => {
    const f = fake(todoValues([{ ID: 'T05' }, { ID: 'T117' }]));
    const id = await createTodo(
      f.adapter,
      { 'To-do': 'Neu', Status: 'offen', Modus: 'selbst', Prio: 'B' },
      TODAY,
    );
    expect(id).toBe('T118');
    const append = f.calls.find((c) => c.kind === 'append');
    expect(append?.args[0]).toBe(SHEET_IDS.todos);
    expect(append?.args[1]).toBe("'To-dos'!A1");
    const row = append?.args[2] as string[];
    expect(row[0]).toBe('T118');
    expect(row[TODO_HEADER.indexOf('Quelle')]).toBe('App 26.11.2026');
    expect(row[TODO_HEADER.indexOf('Erfasst')]).toBe('26.11.2026');
  });

  it('sichert Formel-Anfänge in der neuen Zeile', async () => {
    const f = fake(todoValues([]));
    await createTodo(f.adapter, { 'To-do': '=1+1', 'Wartet auf': '@Anna' }, TODAY);
    const row = f.calls.find((c) => c.kind === 'append')?.args[2] as string[];
    expect(row[TODO_HEADER.indexOf('To-do')]).toBe("'=1+1");
    expect(row[TODO_HEADER.indexOf('Wartet auf')]).toBe("'@Anna");
  });

  it('ungültige Eingabe: Fehler vor jedem Zugriff', async () => {
    const f = fake(todoValues([]));
    await expect(createTodo(f.adapter, { 'To-do': '' }, TODAY)).rejects.toBeInstanceOf(SheetsError);
    expect(f.calls).toHaveLength(0);
  });
});

const OWNER_HEADER = [...TODO_HEADER, 'Owner', 'Kontext', 'Verknüpft'];
const ownerValues = (rows: Record<string, string>[]): Values => [
  OWNER_HEADER,
  ...rows.map((r) => OWNER_HEADER.map((h) => r[h] ?? '')),
];
const letter = (name: string) => String.fromCharCode(65 + OWNER_HEADER.indexOf(name));

describe('setOwner', () => {
  it('liest frisch, findet die Zeile über die ID und schreibt genau eine Zelle', async () => {
    const f = fake(ownerValues([{ ID: 'T01' }, { ID: 'T02' }]));
    await setOwner(f.adapter, 'T02', ' DM, MT ');
    expect(f.reads()).toBe(1);
    const cells = f.calls.filter((c) => c.kind === 'cell');
    expect(cells.map((c) => c.args.slice(1))).toEqual([[`'To-dos'!${letter('Owner')}3`, 'DM, MT']]);
  });

  it('Owner leeren schreibt eine leere Zelle', async () => {
    const f = fake(ownerValues([{ ID: 'T01', Owner: 'DM' }]));
    await setOwner(f.adapter, 'T01', '');
    expect(f.calls.filter((c) => c.kind === 'cell').map((c) => c.args[2])).toEqual(['']);
  });

  it('Spalte Owner fehlt: klarer Fehler, nichts geschrieben, keine Zellinhalte in der Meldung', async () => {
    const f = fake(todoValues([{ ID: 'T01', 'To-do': 'Geheim' }]));
    const err = await setOwner(f.adapter, 'T01', 'DM').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SheetsError);
    expect((err as SheetsError).message).toBe('Spalte Owner fehlt im Sheet.');
    expect((err as SheetsError).message).not.toContain('Geheim');
    expect(f.calls.filter((c) => c.kind === 'cell')).toHaveLength(0);
  });

  it('unbekannte ID: row_missing', async () => {
    const f = fake(ownerValues([{ ID: 'T01' }]));
    await expect(setOwner(f.adapter, 'T99', 'DM')).rejects.toMatchObject({ kind: 'row_missing' });
  });
});

describe('createTodo mit und ohne Spalte Owner', () => {
  it('mit Spalte: Owner = Kürzel der angemeldeten Person', async () => {
    const f = fake(ownerValues([{ ID: 'T05' }]));
    await createTodo(f.adapter, { 'To-do': 'Neu', Owner: 'DM' }, TODAY);
    const row = f.calls.find((c) => c.kind === 'append')?.args[2] as string[];
    expect(row[OWNER_HEADER.indexOf('Owner')]).toBe('DM');
    expect(row[OWNER_HEADER.indexOf('Kontext')]).toBe('');
    expect(row).toHaveLength(OWNER_HEADER.length);
  });

  it('ohne Spalte: wie bisher, Owner wird nicht geschrieben', async () => {
    const f = fake(todoValues([{ ID: 'T05' }]));
    await createTodo(f.adapter, { 'To-do': 'Neu', Owner: 'DM' }, TODAY);
    const row = f.calls.find((c) => c.kind === 'append')?.args[2] as string[];
    expect(row).toHaveLength(TODO_HEADER.length);
    expect(row).not.toContain('DM');
  });
});

/** Fake mit echtem Speicher: Zellen und Zeilen landen in `values`, `append` meldet die Zeilennummer. */
function sheet(
  values: Values,
  opts: { beforeAppend?: (v: Values) => void; failCell?: number } = {},
) {
  let cells = 0;
  const adapter: SheetsAdapter = {
    batchGet: () => Promise.resolve([values.map((r) => [...r])]),
    updateCell: (_id, a1, value) => {
      cells++;
      if (opts.failCell === cells) {
        return Promise.reject(new SheetsError('network', 'Keine Verbindung zu Google.'));
      }
      const cell = parseCell(splitRange(a1).cells);
      if (cell) (values[cell.row - 1] ??= [])[cell.col] = String(value);
      return Promise.resolve();
    },
    append: (_id, _range, row) => {
      opts.beforeAppend?.(values);
      values.push(row.map(String));
      return Promise.resolve(values.length);
    },
  };
  return adapter;
}

describe('Schreiben bei parallelen Änderungen und Teilfehlern', () => {
  it('createTodo: legt jemand gleichzeitig dieselbe ID an, bekommt unsere Zeile die nächste', async () => {
    const values = todoValues([{ ID: 'T05' }]);
    const idCol = TODO_HEADER.indexOf('ID');
    const other = (v: Values) => {
      const row = TODO_HEADER.map(() => '');
      row[idCol] = 'T06';
      v.push(row); // die andere Person war ein paar Millisekunden schneller
    };
    const id = await createTodo(sheet(values, { beforeAppend: other }), { 'To-do': 'Neu' }, TODAY);
    expect(id).toBe('T07');
    expect(values.slice(1).map((r) => r[idCol])).toEqual(['T05', 'T06', 'T07']);
  });

  it('createTodo: war unsere Zeile die erste mit der ID, bleibt sie (die andere weicht aus)', async () => {
    const values = todoValues([{ ID: 'T05' }]);
    const idCol = TODO_HEADER.indexOf('ID');
    const adapter = sheet(values);
    const append = adapter.append.bind(adapter);
    adapter.append = async (id, range, row) => {
      const n = await append(id, range, row);
      const late = TODO_HEADER.map(() => '');
      late[idCol] = 'T06';
      values.push(late); // die andere Person kam direkt nach uns
      return n;
    };
    expect(await createTodo(adapter, { 'To-do': 'Neu' }, TODAY)).toBe('T06');
    expect(values[2]?.[idCol]).toBe('T06');
  });

  it('createTodo ohne Konflikt: ID bleibt, kein zusätzlicher Schreibzugriff', async () => {
    const values = todoValues([{ ID: 'T05' }]);
    expect(await createTodo(sheet(values), { 'To-do': 'Neu' }, TODAY)).toBe('T06');
    expect(values).toHaveLength(3);
  });

  it('doppelte ID im Sheet: Abhaken schreibt nicht in irgendeine der Zeilen', async () => {
    const f = fake(todoValues([{ ID: 'T01' }, { ID: 'T01' }]));
    const err = await completeTodo(f.adapter, 'T01', TODAY).catch((e: unknown) => e);
    expect((err as SheetsError).kind).toBe('row_missing');
    expect((err as SheetsError).message).toMatch(/mehrfach/);
    expect(f.calls.every((c) => c.kind === 'get')).toBe(true);
  });

  it('doppelte ID im Sheet: auch Notiz, Owner und Rückgängig schreiben nichts', async () => {
    const f = fake(ownerValues([{ ID: 'T01' }, { ID: 'T01' }]));
    for (const run of [
      () => addTodoNote(f.adapter, 'T01', 'Notiz', TODAY),
      () => setOwner(f.adapter, 'T01', 'DM'),
      () => restoreTodo(f.adapter, 'T01', { status: 'läuft', doneOn: '' }, TODAY),
    ]) {
      await expect(run()).rejects.toMatchObject({ kind: 'row_missing' });
    }
    expect(f.calls.every((c) => c.kind === 'get')).toBe(true);
  });

  it('Teilfehler: Meldung sagt „nur teilweise gespeichert“, ohne Zellinhalte', async () => {
    const values = todoValues([{ ID: 'T01', 'To-do': 'Geheimer Inhalt' }]);
    const err = await completeTodo(sheet(values, { failCell: 2 }), 'T01', TODAY).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(SheetsError);
    expect((err as SheetsError).kind).toBe('network');
    expect((err as SheetsError).message).toMatch(/^Nur teilweise gespeichert \(1 von 3 Feldern\)/);
    expect((err as SheetsError).message).not.toContain('Geheim');
  });

  it('Fehler bei der ersten Zelle: normale Meldung', async () => {
    const values = todoValues([{ ID: 'T01' }]);
    const err = await completeTodo(sheet(values, { failCell: 1 }), 'T01', TODAY).catch(
      (e: unknown) => e,
    );
    expect((err as SheetsError).message).toBe('Keine Verbindung zu Google.');
  });

  it('zu langer Text: nichts geschrieben, klare Meldung', async () => {
    const f = fake(todoValues([{ ID: 'T01' }]));
    const err = await addTodoNote(f.adapter, 'T01', 'x'.repeat(50_001), TODAY).catch(
      (e: unknown) => e,
    );
    expect((err as SheetsError).kind).toBe('invalid');
    expect(f.calls.every((c) => c.kind === 'get')).toBe(true);
    const g = fake(todoValues([]));
    await expect(
      createTodo(g.adapter, { 'To-do': 'x'.repeat(50_001) }, TODAY),
    ).rejects.toMatchObject({ kind: 'invalid' });
    expect(g.calls.some((c) => c.kind === 'append')).toBe(false);
  });
});

/* ---------- Rückgängig: kompensierende Schreibvorgänge mit Konfliktprüfung ---------- */

const CONFLICT = 'Inzwischen im Sheet geändert. Nicht rückgängig gemacht.';
const cellAt = (values: Values, name: string, row: number): string | undefined =>
  values[row - 1]?.[TODO_HEADER.indexOf(name)];

describe('Rückgängig: Abhaken', () => {
  const start = () =>
    todoValues([
      { ID: 'T01', 'To-do': 'a', Status: 'läuft', Geändert: '01.11.2026' },
      { ID: 'T02', 'To-do': 'b' },
    ]);

  it('completeTodo liefert den Stand davor aus dem frisch gelesenen Sheet', async () => {
    const values = start();
    const prev = await completeTodo(sheet(values), 'T01', TODAY);
    expect(prev).toEqual({ status: 'läuft', doneOn: '', changed: '01.11.2026' });
    expect(cellAt(values, 'Status', 2)).toBe('erledigt');
  });

  it('schon erledigt: null, nichts geschrieben', async () => {
    const f = fake(todoValues([{ ID: 'T01', Status: 'erledigt' }]));
    expect(await completeTodo(f.adapter, 'T01', TODAY)).toBeNull();
    expect(f.calls.filter((c) => c.kind === 'cell')).toHaveLength(0);
  });

  it('Erfolg: Status, Erledigt und Geändert stehen wieder wie vorher', async () => {
    const values = start();
    const adapter = sheet(values);
    const prev = await completeTodo(adapter, 'T01', TODAY);
    await revertStatus(adapter, 'T01', 'erledigt', prev!, TODAY);
    expect(cellAt(values, 'Status', 2)).toBe('läuft');
    expect(cellAt(values, 'Erledigt', 2)).toBe('');
    expect(cellAt(values, 'Geändert', 2)).toBe('01.11.2026');
  });

  it('Konflikt: hat jemand den Status inzwischen geändert, wird nichts geschrieben', async () => {
    const values = start();
    const adapter = sheet(values);
    const prev = await completeTodo(adapter, 'T01', TODAY);
    values[1]![TODO_HEADER.indexOf('Status')] = 'geparkt';
    const f = fake(values);
    const err = await revertStatus(f.adapter, 'T01', 'erledigt', prev!, TODAY).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(SheetsError);
    expect(err).toMatchObject({ kind: 'conflict', message: CONFLICT });
    expect(f.calls.filter((c) => c.kind === 'cell')).toHaveLength(0);
  });

  it('Wieder öffnen liefert den geschlossenen Stand und lässt sich zurücknehmen', async () => {
    const values = todoValues([
      { ID: 'T01', Status: 'erledigt', Erledigt: '20.11.2026', Geändert: '20.11.2026' },
    ]);
    const adapter = sheet(values);
    const before = await restoreTodo(adapter, 'T01', { status: 'offen', doneOn: '' }, TODAY);
    expect(before).toEqual({ status: 'erledigt', doneOn: '20.11.2026', changed: '20.11.2026' });
    await revertStatus(adapter, 'T01', 'offen', before, TODAY);
    expect(cellAt(values, 'Status', 2)).toBe('erledigt');
    expect(cellAt(values, 'Erledigt', 2)).toBe('20.11.2026');
    expect(cellAt(values, 'Geändert', 2)).toBe('20.11.2026');
  });

  it('Zeile weg: row_missing', async () => {
    const f = fake(start());
    await expect(
      revertStatus(f.adapter, 'T99', 'erledigt', { status: 'offen', doneOn: '' }, TODAY),
    ).rejects.toMatchObject({ kind: 'row_missing' });
  });
});

describe('Rückgängig: Owner', () => {
  const header = [...TODO_HEADER, 'Owner'];
  const row = (id: string, owner: string) =>
    header.map((h) => (h === 'ID' ? id : h === 'Owner' ? owner : ''));
  const ownerCol = header.indexOf('Owner');

  it('setOwner liefert den alten Owner, revertOwner schreibt ihn zurück', async () => {
    const values = [header, row('T01', 'MT')];
    const adapter = sheet(values);
    expect(await setOwner(adapter, 'T01', ' LK ')).toBe('MT');
    expect(values[1]?.[ownerCol]).toBe('LK');
    await revertOwner(adapter, 'T01', ' LK ', 'MT');
    expect(values[1]?.[ownerCol]).toBe('MT');
  });

  it('Konflikt: Owner inzwischen anders, nichts geschrieben', async () => {
    const f = fake([header, row('T01', 'DM')]);
    await expect(revertOwner(f.adapter, 'T01', 'LK', 'MT')).rejects.toMatchObject({
      kind: 'conflict',
      message: CONFLICT,
    });
    expect(f.calls.filter((c) => c.kind === 'cell')).toHaveLength(0);
  });
});

describe('Rückgängig: Notiz', () => {
  it('Erfolg: alte Notiz und altes Geändert kommen zurück', async () => {
    const values = todoValues([{ ID: 'T01', Notiz: 'Alt', Geändert: '01.11.2026' }]);
    const adapter = sheet(values);
    const change = await addTodoNote(adapter, 'T01', 'Neu', TODAY);
    expect(change).toEqual({
      before: 'Alt',
      after: 'Alt\n26.11.: Neu',
      changed: '01.11.2026',
    });
    await revertNote(adapter, 'T01', change!);
    expect(cellAt(values, 'Notiz', 2)).toBe('Alt');
    expect(cellAt(values, 'Geändert', 2)).toBe('01.11.2026');
  });

  it('leerer Text: null', async () => {
    expect(
      await addTodoNote(fake(todoValues([{ ID: 'T01' }])).adapter, 'T01', ' ', TODAY),
    ).toBeNull();
  });

  it('Konflikt: hat jemand an der Notiz weitergeschrieben, nichts geschrieben', async () => {
    const values = todoValues([{ ID: 'T01', Notiz: 'Alt' }]);
    const adapter = sheet(values);
    const change = await addTodoNote(adapter, 'T01', 'Neu', TODAY);
    values[1]![TODO_HEADER.indexOf('Notiz')] = `${change!.after}\nNoch mehr`;
    const f = fake(values);
    await expect(revertNote(f.adapter, 'T01', change!)).rejects.toMatchObject({
      kind: 'conflict',
      message: CONFLICT,
    });
    expect(f.calls.filter((c) => c.kind === 'cell')).toHaveLength(0);
  });
});

describe('Rückgängig: neues To-do', () => {
  const base = () => todoValues([{ ID: 'T05', 'To-do': 'alt', Status: 'offen' }]);

  it('leert alle gefüllten Zellen der Zeile (ID zuletzt), die Zeile bleibt stehen', async () => {
    const values = base();
    const adapter = sheet(values);
    const id = await createTodo(adapter, { 'To-do': ' Poster drucken ', Bereich: 'PR' }, TODAY);
    expect(id).toBe('T06');
    await clearCreatedTodo(adapter, id, ' Poster drucken ');
    expect(values).toHaveLength(3);
    expect(values[2]!.every((c) => c === '')).toBe(true);
    expect(values[1]?.[1]).toBe('alt');
  });

  it('schreibt nur Einzelzellen und die ID als letzte', async () => {
    const values = base();
    const adapter = sheet(values);
    await createTodo(adapter, { 'To-do': 'x' }, TODAY);
    const f = fake(values);
    await clearCreatedTodo(f.adapter, 'T06', 'x');
    const cells = f.calls.filter((c) => c.kind === 'cell');
    expect(cells.length).toBeGreaterThan(2);
    expect(cells.every((c) => c.args[2] === '')).toBe(true);
    expect(cells.at(-1)?.args[1]).toBe(`'To-dos'!${col('ID')}3`);
  });

  it('Konflikt: Titel inzwischen anders, nichts geschrieben', async () => {
    const values = base();
    const adapter = sheet(values);
    await createTodo(adapter, { 'To-do': 'x' }, TODAY);
    values[2]![TODO_HEADER.indexOf('To-do')] = 'x, überarbeitet';
    const f = fake(values);
    await expect(clearCreatedTodo(f.adapter, 'T06', 'x')).rejects.toMatchObject({
      kind: 'conflict',
      message: CONFLICT,
    });
    expect(f.calls.filter((c) => c.kind === 'cell')).toHaveLength(0);
  });

  it('Zeile nicht mehr da: row_missing', async () => {
    const f = fake(base());
    await expect(clearCreatedTodo(f.adapter, 'T06', 'x')).rejects.toMatchObject({
      kind: 'row_missing',
    });
  });

  it('leere Zeilen im Sheet: parseTodos überspringt sie, nextTodoId vergibt die ID neu', async () => {
    const values = base();
    const adapter = sheet(values);
    const id = await createTodo(adapter, { 'To-do': 'x' }, TODAY);
    await clearCreatedTodo(adapter, id, 'x');
    values.push(
      [],
      TODO_HEADER.map(() => ''),
    );
    expect(parseTodos(values, TODAY).map((t) => t.id)).toEqual(['T05']);
    expect(nextTodoId(values)).toBe('T06');
  });
});

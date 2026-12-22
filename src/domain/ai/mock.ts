import { addDays, formatDate, parseDate } from '@/domain/dates';
import { emptyPlan, parsePlan, type AiPlan, type AiRequest } from './plan';

/**
 * Deterministischer Ersatz für Claude im Demo-Modus (Tests, Vorschauen). Kein Netzwerk.
 * Regeln: „erledigt/fertig“ im Text hakt ein To-do ab, sonst wird die Info als Notiz angehängt;
 * „Zoom“ bei einem Talk setzt den Schritt Raum/Zoom auf erledigt; freie Einträge werden neue To-dos,
 * außer sie beginnen mit einer To-do-ID (dann Notiz dort). Ein im Text genannter Bereich wird gesetzt, sonst der erste. Ergänzungen: „Prio A“ setzt Prio A mit Deadline in 7 Tagen,
 * „keine neuen“ lässt neue To-dos weg.
 */
export function mockPlan(req: AiRequest): AiPlan {
  const plan = emptyPlan();
  const today = parseDate(req.today) ?? new Date();

  for (const n of req.todos) {
    const set: Record<string, string> = {};
    if (/erledigt|fertig/i.test(n.note)) {
      set['Status'] = 'erledigt';
      set['Erledigt'] = formatDate(today);
    }
    plan.todo.push({ id: n.id, set, note: n.note, why: 'Info aus der Vormerkung' });
  }
  for (const n of req.people) {
    plan.hr.push({
      key: n.key,
      set: {},
      note: n.note,
      why: 'Info aus der Vormerkung',
    });
  }
  for (const n of req.talks) {
    plan.talk.push({
      key: n.key,
      set: {},
      note: n.note,
      why: 'Info aus der Vormerkung',
    });
    if (/zoom/i.test(n.note)) {
      plan.steps.push({
        key: n.key,
        step: 'Raum/Zoom',
        status: 'erledigt',
        owner: '',
        note: '',
        why: 'Zoom erwähnt',
      });
    }
  }
  const prioA = req.extra.some((e) => /prio a/i.test(e));
  const noNew = req.extra.some((e) => /keine neuen/i.test(e));
  for (const text of req.free) {
    const id = /^(T\d+)\b\s*[:,-]?\s*(.*)$/.exec(text);
    if (id?.[1] && req.context.openTodos.some((t) => t['ID'] === id[1])) {
      plan.todo.push({ id: id[1], set: {}, note: id[2] || text, why: 'Per ID zugeordnet' });
      continue;
    }
    if (noNew) continue;
    const area =
      req.context.bereiche.find((b) => text.toLowerCase().includes(b.toLowerCase())) ??
      req.context.bereiche[0];
    plan.new.push({
      set: {
        'To-do': text,
        Status: 'offen',
        Ebene: 'Schritt',
        Modus: 'selbst',
        ...(area ? { Bereich: area } : {}),
        Prio: prioA ? 'A' : 'B',
        ...(prioA ? { Deadline: formatDate(addDays(today, 7)) } : {}),
      },
      why: 'Freie Eingabe',
    });
  }
  if (req.wantReply || req.extra.some((e) => /antwort/i.test(e))) {
    plan.reply = 'Danke für deine Nachricht! Ich kümmere mich darum und melde mich kurzfristig.';
  }
  // Gleiche Prüfung wie bei einer echten Antwort.
  return parsePlan(plan);
}

import { useId, useState } from 'react';
import {
  PRIOS,
  validateNewTodo,
  type NewTodoFields,
  type NewTodoInput,
  type TodoErrors,
} from '@/domain/todos';
import { Button } from '@/ui/shadcn/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/ui/shadcn/sheet';
import { SelectField, TextField } from '@/ui/blocks/fields';

const NEW_STATUSES = ['offen', 'läuft', 'wartet', 'geparkt'] as const;

/**
 * Ebene und Modus fehlen im Formular: Ebene ist immer „Schritt“, Modus „selbst“.
 * Der Modus zählt nur in der Übergangsregel (ohne Owner), in der App steht der Owner im Vordergrund.
 */
const EMPTY: NewTodoFields = {
  'To-do': '',
  Status: 'offen',
  Ebene: 'Schritt',
  Modus: 'selbst',
  Ziel: '',
  Bereich: '',
  Prio: 'B',
  Deadline: '',
  'Wartet auf': '',
  'Delegiert an': '',
};

const opts = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));

export interface OwnerOption {
  value: string;
  label: string;
}

/** Neues To-do als Bottom-Sheet. Prüft nach den Regeln der Spezifikation, schreibt nichts selbst. */
export function NewTodoSheet({
  open,
  onClose,
  onCreate,
  goals,
  areas,
  people,
  owners,
  defaultOwner,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (fields: NewTodoInput) => void;
  goals: string[];
  areas: string[];
  people: string[];
  /** Team zur Auswahl des Owners. `null`: die Spalte Owner gibt es im Sheet noch nicht. */
  owners: OwnerOption[] | null;
  /** Kürzel der angemeldeten Person, vorausgewählt. */
  defaultOwner: string;
}) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="glass mx-auto w-full max-w-xl">
        {open && (
          <NewForm
            onCreate={onCreate}
            goals={goals}
            areas={areas}
            people={people}
            owners={owners}
            defaultOwner={defaultOwner}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function NewForm({
  onCreate,
  goals,
  areas,
  people,
  owners,
  defaultOwner,
}: {
  onCreate: (f: NewTodoInput) => void;
  goals: string[];
  areas: string[];
  people: string[];
  owners: OwnerOption[] | null;
  defaultOwner: string;
}) {
  const [f, setF] = useState<NewTodoFields>(EMPTY);
  const [owner, setOwner] = useState(defaultOwner);
  const [errors, setErrors] = useState<TodoErrors>({});
  const areaList = useId();
  const peopleList = useId();
  const set =
    <K extends keyof NewTodoFields>(k: K) =>
    (v: string) => {
      setF((prev) => ({ ...prev, [k]: v }));
      setErrors((prev) => ({ ...prev, [k]: undefined }));
    };

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const found = validateNewTodo(f);
        setErrors(found);
        if (Object.keys(found).length === 0) onCreate(owners ? { ...f, Owner: owner } : f);
      }}
    >
      <SheetHeader className="pr-10">
        <SheetTitle>Neues To-do</SheetTitle>
        <SheetDescription>
          Bekommt automatisch ID, Quelle „App“ und das heutige Erfassungsdatum.
        </SheetDescription>
      </SheetHeader>

      <TextField
        label="To-do"
        value={f['To-do']}
        onChange={set('To-do')}
        error={errors['To-do']}
        autoComplete="off"
        required
      />
      <div className="grid grid-cols-2 gap-3">
        {owners ? (
          <SelectField
            label="Owner"
            value={owner}
            onChange={setOwner}
            options={[{ value: '', label: 'Ohne Owner' }, ...owners]}
          />
        ) : (
          <TextField
            label="Delegiert an"
            value={f['Delegiert an']}
            onChange={set('Delegiert an')}
            error={errors['Delegiert an']}
            hint={errors['Delegiert an'] ? undefined : 'Spalte Owner fehlt noch im Sheet'}
            list={peopleList}
            autoComplete="off"
          />
        )}
        <SelectField
          label="Status"
          value={f.Status}
          onChange={set('Status')}
          options={opts(NEW_STATUSES)}
        />
        <TextField
          label="Deadline"
          type="date"
          value={f.Deadline}
          onChange={set('Deadline')}
          error={errors.Deadline}
        />
        <SelectField
          label="Prio"
          value={f.Prio}
          onChange={set('Prio')}
          options={[{ value: '', label: 'keine' }, ...opts(PRIOS)]}
        />
        <TextField
          label="Bereich"
          value={f.Bereich}
          onChange={set('Bereich')}
          list={areaList}
          autoComplete="off"
        />
        <SelectField
          label="Ziel"
          value={f.Ziel}
          onChange={set('Ziel')}
          options={[{ value: '', label: 'kein Ziel' }, ...opts(goals)]}
        />
      </div>
      {f.Status === 'wartet' && (
        <TextField
          label="Wartet auf"
          value={f['Wartet auf']}
          onChange={set('Wartet auf')}
          error={errors['Wartet auf']}
          list={peopleList}
          autoComplete="off"
        />
      )}
      <datalist id={areaList}>
        {areas.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
      <datalist id={peopleList}>
        {people.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      {Object.keys(errors).some((k) => errors[k as keyof TodoErrors]) && (
        <p role="alert" className="text-crit text-sm">
          Bitte die markierten Felder prüfen.
        </p>
      )}
      <SheetFooter>
        <Button type="submit">Anlegen</Button>
        <SheetClose asChild>
          <Button type="button" variant="outline">
            Abbrechen
          </Button>
        </SheetClose>
      </SheetFooter>
    </form>
  );
}

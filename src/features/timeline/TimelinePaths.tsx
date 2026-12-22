import { monthLabel } from '@/domain/dates';
import {
  layoutPaths,
  PATH_HEAD,
  PATH_ROW,
  type TimelineItem,
  type TimelinePath,
} from '@/domain/timeline';
import { tickLabel, useWidth, yearSpans } from './axisHead';
import { Entry } from './TimelineChart';
import { TimelineRows } from './TimelineRows';

/** Breite für den gemeinsamen Weg samt Abzweigungen. */
const TRUNK = 180;
const FORK = 120;
const PAD = 14;
const MIN_TRACK = 640;

interface Props {
  paths: TimelinePath[];
  selectedId: string | null;
  onOpen: (item: TimelineItem) => void;
}

/** Zeichnung ab 1024 px: links der gemeinsame Weg, je Weg eine gestrichelte Abzweigung. */
function Branches({ paths, selectedId, onOpen }: Props) {
  const [ref, measured] = useWidth();
  const { axis, lanes, height } = layoutPaths(
    paths,
    Math.max(measured - TRUNK - 2 * PAD, MIN_TRACK),
  );
  const width = TRUNK + axis.width + 2 * PAD;
  const forkY = height / 2;
  const bend = (FORK + TRUNK) / 2;
  const left = TRUNK + PAD;

  return (
    <div ref={ref} className="border-line bg-surface overflow-x-auto rounded-lg border">
      <div style={{ width }}>
        <div
          aria-hidden="true"
          className="border-line relative h-11 border-b font-mono text-[12px]"
          style={{ marginLeft: left, width: axis.width }}
        >
          {yearSpans(axis).map((y) => (
            <span
              key={y.year}
              className="border-line-strong absolute top-0 border-l pl-1 font-semibold"
              style={{ left: y.x, width: y.width }}
            >
              {y.year}
            </span>
          ))}
          {axis.months.map((m) => (
            <span
              key={m.key}
              className="text-muted absolute top-5 text-center"
              style={{ left: m.x, width: m.width }}
            >
              {tickLabel(m)}
            </span>
          ))}
        </div>
        <div className="relative mt-2" style={{ height }}>
          <svg
            aria-hidden="true"
            width={width}
            height={height}
            className="pointer-events-none absolute inset-0"
          >
            <path d={`M0 ${forkY}H${FORK}`} strokeWidth={2} className="stroke-muted fill-none" />
            {lanes.map((lane) => {
              // Mitte der ersten Ebene, dort liegen die Punkte auf der Linie.
              const y = lane.y + PATH_HEAD + PATH_ROW / 2;
              return (
                <path
                  key={lane.name}
                  d={`M${FORK} ${forkY}C${bend} ${forkY} ${bend} ${y} ${TRUNK} ${y}H${width - PAD}`}
                  strokeWidth={2}
                  strokeDasharray="6 5"
                  className="stroke-muted fill-none"
                />
              );
            })}
            <circle cx={FORK} cy={forkY} r={6} className="fill-muted" />
          </svg>
          <span
            className="text-muted absolute text-right text-[13px] leading-5 whitespace-nowrap"
            style={{ right: width - FORK, top: forkY - 26 }}
          >
            Gemeinsamer Weg
          </span>
          {lanes.map((lane) => (
            <section
              key={lane.name}
              aria-label={lane.name}
              className="absolute"
              style={{ top: lane.y, left, width: axis.width, height: lane.height }}
            >
              <h3
                className="truncate text-[13px] leading-6 font-semibold"
                style={{ height: PATH_HEAD }}
              >
                {lane.name}
              </h3>
              <div className="relative" style={{ height: lane.levels * PATH_ROW }}>
                {lane.placed.map((p) => (
                  <Entry
                    key={p.item.id}
                    placed={p}
                    selected={selectedId === p.item.id}
                    onOpen={onOpen}
                    // Deckend, damit die Linie nicht durch den Titel läuft.
                    className="bg-surface"
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Mögliche künftige Wege (Spalte `Weg`), unabhängig von den Filtern und nie Teil der Engpässe. */
export function TimelinePaths({ isDesktop, ...props }: Props & { isDesktop: boolean }) {
  const { paths, selectedId, onOpen } = props;
  const first = paths
    .flatMap((p) => p.items)
    .reduce<Date | null>((min, i) => (!min || i.start < min ? i.start : min), null);
  if (!first) return null;

  return (
    <section aria-labelledby="timeline-paths" className="mt-6 flex flex-col gap-3">
      <div>
        <h2 id="timeline-paths" className="text-[17px] font-semibold">
          Wege ab {monthLabel(first)}
        </h2>
        <p className="text-muted text-[15px]">
          Mögliche Richtungen, keine Planung. Sie zählen nicht als Engpass.
        </p>
      </div>
      {isDesktop ? (
        <Branches {...props} />
      ) : (
        paths.map((path) => (
          <section
            key={path.name}
            aria-label={path.name}
            className="border-line-strong flex flex-col gap-2 border-l-2 border-dashed pl-3"
          >
            <h3 className="font-semibold break-words">{path.name}</h3>
            <TimelineRows items={path.items} selectedId={selectedId} onOpen={onOpen} />
          </section>
        ))
      )}
    </section>
  );
}

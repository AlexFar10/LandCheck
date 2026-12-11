import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  EyeIcon,
  MapPinIcon,
  MousePointerClickIcon,
  RotateCwIcon,
  TriangleAlertIcon,
  PanelLeftCloseIcon,
  XIcon,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { Disclosure } from "@/components/Disclosure";
import { ExternalLink } from "@/components/ExternalLink";
import { SourceTag } from "@/components/SourceTag";
import { StatusBadge } from "@/components/StatusBadge";
import {
  MODELLED_ZONE,
  MODULE_NOT_ASSESSED,
  MODULES,
  isModelledZone,
  moduleTitle,
  pointStatus,
  statusMessage,
} from "./evidence";
import { groupSeries, shownIndex } from "./series";
import { displayValue, formatPlace } from "./format";
import { AREA_NOTE, EMPTY_STATUS_NOTE } from "./copy";
import type {
  CoverageStatus,
  Evidence,
  Layer,
  ZoneDetail,
  ZonesResponse,
} from "./types";

interface Props {
  evidence: Evidence;
  layers?: Layer[];
  visible?: Record<string, boolean>;
  failed?: Record<string, boolean>;
  /** The address found by address search, when that is how the point was chosen. */
  placeLabel?: string;
  /** The clicked place, for a selection without a zone. */
  place?: { lng: number; lat: number } | null;
  onRetry: () => void;
  onClear?: () => void;
  /** Hides the panel on a wide screen and keeps the place (#153). True when pressed from the
   * keyboard (Enter or Space give a click with no count). */
  onHide?: (byKeyboard: boolean) => void;
  /** Copy link and the PDF export, at the bottom of the panel (#145). */
  actions?: ReactNode;
  /** Switches a layer on, from its row in "At this place". */
  onShowLayer?: (layerId: string) => void;
  /** For a selected zone: what the other layers say about the clicked place. */
  around?: Around;
  /** The year picked in the layer panel for each series that is off (series.ts). */
  picked?: Record<string, string>;
}

/** The other layers at the place clicked inside a zone. */
export type Around =
  | { status: "loading" }
  | { status: "loaded"; response: ZonesResponse }
  | { status: "error" };

const EYEBROW =
  "text-[11.5px] font-semibold tracking-wider text-muted-foreground uppercase";
const DETAILS =
  "grid grid-cols-[108px_minmax(0,1fr)] gap-x-3 text-[13px] leading-[18px] [&>*]:border-b [&>*]:border-border-soft [&>*]:py-[7px] [&>dt]:text-[12.5px] [&>dt]:text-muted-foreground [&>dd]:min-w-0 [&>dd]:break-words";

export function EvidencePanel({
  evidence,
  layers = [],
  visible = {},
  failed = {},
  placeLabel,
  place = null,
  onRetry,
  onClear,
  onHide,
  actions,
  onShowLayer,
  around,
  picked = {},
}: Props) {
  const [offOpen, setOffOpen] = useState<Record<string, boolean>>({});
  const offContext = useMemo(
    () => ({
      open: offOpen,
      setOpen: (module: string, open: boolean) =>
        setOffOpen((prev) => ({ ...prev, [module]: open })),
    }),
    [offOpen],
  );
  return (
    <OffOpenContext.Provider value={offContext}>
    <aside
      aria-labelledby="evidence-heading"
      className="flex h-full min-h-0 flex-col bg-background"
    >
      <header className="flex h-[52px] flex-none items-center justify-between gap-2 border-b pr-3 pl-4">
        <h2 id="evidence-heading" className="text-[15px] font-semibold">
          Evidence
        </h2>
        <div className="flex items-center gap-1">
          {onHide && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Hide evidence"
                  className="max-[900px]:hidden"
                  onClick={(event) => onHide(event.detail === 0)}
                >
                  <PanelLeftCloseIcon aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Hide evidence. The place stays selected.
              </TooltipContent>
            </Tooltip>
          )}
          {evidence.status !== "idle" && onClear && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Clear selection"
                  aria-keyshortcuts="Escape"
                  onClick={onClear}
                >
                  <XIcon aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent className="flex items-center gap-2">
                Clear selection
                <Kbd className="border-white/30 bg-white/10 text-white">Esc</Kbd>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
        {evidence.status === "error" ? (
          <Alert variant="destructive" role="alert">
            <p className="flex items-start gap-2 text-sm leading-5 font-medium">
              <TriangleAlertIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              Evidence could not be loaded. Try again.
            </p>
            <Button
              variant="outline"
              className="self-start border-danger-border"
              onClick={onRetry}
            >
              <RotateCwIcon aria-hidden="true" />
              Try again
            </Button>
          </Alert>
        ) : (
          // Screen readers announce changes in here, e.g. "Loading evidence...".
          <div aria-live="polite">
            {/* A new key for new evidence, so it fades in. */}
            <div
              key={contentKey(evidence, place)}
              className="fade-in flex flex-col gap-4"
            >
              {evidence.status === "idle" && <Idle layers={layers} />}
              {evidence.status === "loading" && <Loading />}
              {evidence.status === "loaded" && (
                <>
                  <ZoneEvidence zone={evidence.zone} layers={layers} />
                  {around && (
                    <OtherLayersHere
                      around={around}
                      exclude={evidence.zone.properties.layer_id}
                      layers={layers}
                      visible={visible}
                      failed={failed}
                      picked={picked}
                      onShowLayer={onShowLayer}
                      onRetry={onRetry}
                    />
                  )}
                </>
              )}
              {evidence.status === "point" && (
                <>
                  <AreaNote label={placeLabel} />
                  <PointEvidence
                    response={evidence.response}
                    layers={layers}
                    visible={visible}
                    failed={failed}
                    place={place}
                    picked={picked}
                    onShowLayer={onShowLayer}
                  />
                </>
              )}
            </div>
          </div>
        )}
      </div>
      {/* Mockup A's two buttons. Always there, so the guide's "Share a place" step has a place
          to point at before anything is selected. */}
      <div
        data-tour="evidence-actions"
        className="flex flex-none gap-2 border-t p-4 max-[900px]:py-2.5 [&>*]:flex-1"
      >
        {actions || (
          <p className="text-[12.5px] leading-[18px] text-muted-foreground">
            Select a place to copy its link or export a PDF.
          </p>
        )}
      </div>
    </aside>
    </OffOpenContext.Provider>
  );
}

/** Says that the evidence is about the area, never about the exact property (issue #70). */
function AreaNote({ label }: { label?: string }) {
  return (
    <p className="rounded-md border-l-[3px] border-ink-2 bg-muted px-3 py-2 text-[13px] leading-5">
      {label && (
        <>
          Area around <strong>{label}</strong>.{" "}
        </>
      )}
      {AREA_NOTE}
    </p>
  );
}

function contentKey(
  evidence: Evidence,
  place: { lng: number; lat: number } | null,
): string {
  if (evidence.status === "loaded") return `zone:${String(evidence.zone.id)}`;
  if (evidence.status === "point" && place)
    return `point:${place.lng},${place.lat}`;
  return evidence.status;
}

const STEPS = [
  "Switch on the layers you want to see on the map.",
  "Click a place on the map, or search an address.",
  "Read what each source recorded there. Export it as a PDF, or copy a link for a colleague.",
];

function Idle({ layers }: { layers: Layer[] }) {
  return (
    <>
      <div className="flex flex-col items-start gap-3 pt-2 pb-1">
        <span className="inline-flex size-10 items-center justify-center rounded-lg bg-muted text-ink-2">
          <MousePointerClickIcon aria-hidden="true" className="size-5" />
        </span>
        <p className="text-[15px] leading-[22px] font-medium">
          Select a mapped area to see its evidence.
        </p>
        <ol aria-label="Start here" className="flex flex-col gap-2">
          {STEPS.map((step, i) => (
            <li
              key={step}
              className="flex items-start gap-2.5 text-[13px] leading-5 text-ink-2"
            >
              <span
                aria-hidden="true"
                className="inline-flex size-5 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] text-foreground"
              >
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </div>
      <section
        aria-label="How to read the evidence"
        className="flex flex-col gap-2.5 border-t pt-3.5"
      >
        <h3 className={EYEBROW}>How to read the evidence</h3>
        <StatusGuide layers={layers} />
      </section>
    </>
  );
}

/** What each status means, and that none of them means safe. Also on the Flood page (#146). */
export function StatusGuide({ layers = [] }: { layers?: Layer[] }) {
  // A modelled zone has its own two words, so the guide explains them when such a layer is served.
  const modelled = layers.some((layer) => isModelledZone(layer.hazard_type));
  return (
    <>
      {/* The modelled-zone badges are wider than 112 px, so with them the badge column fits its widest badge. */}
      <dl
        className={cn(
          "grid items-start gap-2.5 text-[12.5px] leading-[18px] text-ink-2",
          modelled ? "grid-cols-[max-content_minmax(0,1fr)]" : "grid-cols-[112px_minmax(0,1fr)]",
        )}
      >
        <dt>
          <StatusBadge status="observed" />
        </dt>
        <dd>The source mapped or measured something here.</dd>
        <dt>
          <StatusBadge status="not_observed" />
        </dt>
        <dd>
          Inside the source's coverage, nothing was mapped in this
          acquisition.
        </dd>
        <dt>
          <StatusBadge status="no_coverage" />
        </dt>
        <dd>Outside the source's coverage.</dd>
        <dt>
          <StatusBadge status="not_assessed" />
        </dt>
        <dd>The layer is not available here.</dd>
        {modelled && (
          <>
            <dt>
              <StatusBadge status="observed" hazardType={MODELLED_ZONE} />
            </dt>
            <dd>
              For a modelled zone, such as the 1% flood zone: this place is inside the zone the source
              modelled. It is a model, not an observation.
            </dd>
            <dt>
              <StatusBadge status="not_observed" hazardType={MODELLED_ZONE} />
            </dt>
            <dd>
              Inside the source's coverage, but outside the modelled zone. Where a source gives only its zones, as ANAR does, a place outside them shows No data.
            </dd>
          </>
        )}
      </dl>
      <p className="text-[12.5px] leading-[18px] text-ink-2">
        None of these means the area is safe.
      </p>
    </>
  );
}

function Loading() {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-muted-foreground">Loading evidence...</p>
      <div aria-hidden="true" className="flex animate-pulse flex-col gap-2">
        <div className="h-3 w-20 rounded bg-muted" />
        <div className="h-5 w-56 rounded bg-muted" />
        <div className="h-24 rounded bg-muted" />
      </div>
    </div>
  );
}

/** One zone's evidence. The PDF uses it with `printed`, which leaves out the citation and technical
 * details: the report credits each source once, at its end. */
export function ZoneEvidence({
  zone,
  layers,
  printed = false,
}: {
  zone: ZoneDetail;
  layers: Layer[];
  printed?: boolean;
}) {
  const p = zone.properties;
  const layer = layers.find((l) => l.id === p.layer_id);
  const module = moduleTitle(p.hazard_type);
  // 0 is a real measurement and is shown. Only null becomes "Not available".
  const measurement =
    p.measurement === null ? null : `${p.measurement} ${p.unit}`;
  return (
    <>
      {p.sample && (
        <Alert variant="sample" className="text-[13px]">
          SAMPLE DATA: this zone is invented for development. It is not a real
          result.
        </Alert>
      )}
      <div
        className={cn(
          "keep-with-next flex flex-col gap-2.5",
          !printed && statusCard(p.coverage_status),
        )}
      >
        <p className={EYEBROW}>{module}</p>
        <h3 className="text-[15px] leading-5 font-semibold">
          {layer?.title ?? module}
        </h3>
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={p.coverage_status} hazardType={p.hazard_type} />
          <SourceTag item={p} />
        </div>
        <p className="mt-0.5 text-[17px] leading-6 font-semibold">
          {statusMessage(p.hazard_type, p.coverage_status, p.observation_date)}
        </p>
      </div>

      <dl className={DETAILS}>
        <dt>Classification</dt>
        <dd>{displayValue(p.classification)}</dd>
        <dt>Measurement</dt>
        <dd>{displayValue(measurement)}</dd>
        {/* An observed zone's sentence already says its date. */}
        {p.coverage_status !== "observed" && (
          <>
            <dt>Date</dt>
            <dd className="font-mono text-[12.5px]">{p.observation_date}</dd>
          </>
        )}
        {layer && (
          <>
            <dt>Sensor</dt>
            <dd>{displayValue(layer.sensor)}</dd>
          </>
        )}
        <dt>Source</dt>
        <dd>
          <ExternalLink href={p.source_url}>{p.source_name}</ExternalLink>
        </dd>
      </dl>

      <section className="flex flex-col gap-1.5">
        <h4 className="text-[13px] font-semibold">What this means</h4>
        <p className="text-[13px] leading-5">{p.meaning}</p>
      </section>
      <Limitations items={p.limitations} />
      {!printed && (
        <Disclosure label="Citation and technical details">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5 rounded-lg border bg-subtle px-3 py-2.5">
              <p className="text-xs leading-[18px] text-ink-2">
                {p.attribution}
              </p>
              <CopyButton text={p.attribution} />
            </div>
            <dl className={DETAILS}>
              <dt>Zone</dt>
              <dd className="font-mono text-xs">{String(zone.id)}</dd>
              <dt>Method</dt>
              <dd className="font-mono text-xs">
                {p.method_version} · dataset {p.dataset_version}
              </dd>
            </dl>
          </div>
        </Disclosure>
      )}
    </>
  );
}

/** A layer's answer for a place where it has no zone, for the PDF. */
export function LayerWithoutZone({
  layer,
  status,
}: {
  layer: Layer;
  status: CoverageStatus;
}) {
  return (
    <>
      <div className="keep-with-next flex flex-col gap-2.5">
        <p className={EYEBROW}>{moduleTitle(layer.hazard_type)}</p>
        <h3 className="text-[15px] leading-5 font-semibold">{layer.title}</h3>
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={status} hazardType={layer.hazard_type} />
          <SourceTag item={layer} />
        </div>
        <p className="mt-0.5 text-[17px] leading-6 font-semibold">
          {statusMessage(layer.hazard_type, status, layer.observation_date)}
        </p>
      </div>
      <dl className={DETAILS}>
        <dt>Measurement</dt>
        <dd>{displayValue(null)}</dd>
        <dt>Date</dt>
        <dd className="font-mono text-[12.5px]">{layer.observation_date}</dd>
        <dt>Sensor</dt>
        <dd>{displayValue(layer.sensor)}</dd>
        <dt>Source</dt>
        <dd>
          <ExternalLink href={layer.source_url}>
            {layer.source_name}
          </ExternalLink>
        </dd>
      </dl>
      {/* Not "What this means": the text describes the layer's zones, and there is none here. */}
      <section className="flex flex-col gap-1.5">
        <h4 className="text-[13px] font-semibold">What this layer shows</h4>
        <p className="text-[13px] leading-5">{layer.meaning}</p>
      </section>
      <Limitations items={layer.limitations} />
    </>
  );
}

function Limitations({ items }: { items: string[] }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h4 className="text-[13px] font-semibold">Limitations</h4>
      <ul className="list-disc pl-[18px] text-[13px] leading-[19px] text-ink-2">
        {items.map((limitation) => (
          <li key={limitation} className="mb-1.5 pl-0.5">
            {limitation}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Copies the citation. Browsers without clipboard access just do nothing. */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => setCopied(true))
      .catch(() => {});
  };
  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-1.5 self-start"
      onClick={copy}
    >
      {copied ? (
        <CheckIcon aria-hidden="true" />
      ) : (
        <CopyIcon aria-hidden="true" />
      )}
      {copied ? "Citation copied" : "Copy citation"}
    </Button>
  );
}

/** One card per visible layer, grouped by module, and "Not assessed" for each module that has
 * no layer yet. */
function PointEvidence({
  response,
  layers,
  visible,
  failed,
  place,
  picked,
  onShowLayer,
}: {
  response: ZonesResponse;
  layers: Layer[];
  visible: Record<string, boolean>;
  failed: Record<string, boolean>;
  place: { lng: number; lat: number } | null;
  picked: Record<string, string>;
  onShowLayer?: (layerId: string) => void;
}) {
  const shown = layers.filter((layer) => visible[layer.id]);
  return (
    <>
      {place && (
        <div className="flex flex-col gap-0.5 pb-0.5">
          <span className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
            <MapPinIcon aria-hidden="true" className="size-4" />
            Selected place
          </span>
          <span className="pl-[22px] font-mono text-[12.5px]">
            {formatPlace(place)}
          </span>
        </div>
      )}
      {layers.length > 0 && shown.length === 0 && (
        <p className="text-[13.5px] leading-5">
          Switch on a layer to see its evidence here.
        </p>
      )}
      <ModulesAtPlace
        response={response}
        layers={layers}
        visible={visible}
        failed={failed}
        picked={picked}
        onShowLayer={onShowLayer}
      />
    </>
  );
}

/** Every module at a place: full cards for the layers on the map, one short row for each layer
 * that is off, so one click shows everything known there (the analyst need not switch layers on
 * one by one to find out). A module with no layer says "Not assessed". */
function ModulesAtPlace({
  response,
  layers,
  visible,
  failed,
  picked,
  onShowLayer,
  exclude,
}: {
  response: ZonesResponse;
  layers: Layer[];
  visible: Record<string, boolean>;
  failed: Record<string, boolean>;
  picked: Record<string, string>;
  onShowLayer?: (layerId: string) => void;
  /** The selected zone's layer, already shown above. */
  exclude?: string;
}) {
  const shown = layers.filter((layer) => visible[layer.id]);
  const moduleTitles = [
    ...new Set([
      ...MODULES.map((m) => m.title),
      ...layers.map((l) => moduleTitle(l.hazard_type)),
    ]),
  ];
  const modules = moduleTitles.map((title) => {
    const all = layers.filter(
      (layer) => moduleTitle(layer.hazard_type) === title,
    );
    const on = shown
      .filter(
        (layer) =>
          moduleTitle(layer.hazard_type) === title && layer.id !== exclude,
      )
      .map((layer) => ({
        layer,
        status: failed[layer.id]
          ? ("not_assessed" as const)
          : pointStatus(layer, response),
      }));
    // A layer that is off, or the year a series would show: the one picked in the layer panel,
    // else the latest. A series with a year on the map is already answered by that year's card.
    const off = groupSeries(all).flatMap((item) => {
      if (item.kind === "layer")
        return visible[item.layer.id] || item.layer.id === exclude
          ? []
          : [{ layer: item.layer, title: item.layer.title }];
      if (item.layers.some((l) => visible[l.id] || l.id === exclude))
        return [];
      const layer = item.layers[shownIndex(item, visible, picked)];
      return [{ layer, title: layer.title }];
    }).map((row) => ({ ...row, status: pointStatus(row.layer, response) }));
    return { title, all, on, off };
  });
  // The short rows carry only a badge, so the list itself says what the empty statuses mean.
  const anyEmpty = modules.some(
    ({ all, on, off }) =>
      all.length === 0 ||
      [...on, ...off].some((row) => row.status !== "observed"),
  );
  return (
    <>
      {modules.map(({ title, all, on, off }) => {
        if (all.length === 0)
          return <ModuleNotAssessed key={title} title={title} />;
        if (on.length === 0 && off.length === 0) return null;
        return (
          <section key={title} aria-label={title} className="flex flex-col gap-2">
            <h3 className={EYEBROW}>{title}</h3>
            {on.map(({ layer, status }) => (
              <LayerStatus key={layer.id} layer={layer} status={status} />
            ))}
            {off.length > 0 && (
              <OffLayers
                module={title}
                rows={off}
                onShowLayer={onShowLayer}
              />
            )}
          </section>
        );
      })}
      {anyEmpty && (
        <p className="text-[12.5px] leading-[18px] text-ink-2">{EMPTY_STATUS_NOTE}</p>
      )}
    </>
  );
}

/** Which modules have their switched-off layers listed. Kept while the analyst moves from
 * place to place, so a list opened once stays open. */
const OffOpenContext = createContext<{
  open: Record<string, boolean>;
  setOpen: (module: string, open: boolean) => void;
}>({ open: {}, setOpen: () => {} });

const STATUS_ORDER: CoverageStatus[] = [
  "observed",
  "not_observed",
  "no_coverage",
  "not_assessed",
];

/** The layers of a module that are off on the map, as one line that tallies their states
 * ("4 more flood layers: Observed 2, Not observed 2") and opens to one row each. The tally
 * counts layers; it is not a score and says nothing about safety. */
function OffLayers({
  module,
  rows,
  onShowLayer,
}: {
  module: string;
  rows: { layer: Layer; title: string; status: CoverageStatus }[];
  onShowLayer?: (layerId: string) => void;
}) {
  const { open: openModules, setOpen } = useContext(OffOpenContext);
  const open = openModules[module] ?? false;
  const noun = `${module.toLowerCase()} layer${rows.length === 1 ? "" : "s"}`;
  // A modelled zone's two states are counted apart from the same states of other layers, so
  // "Observed 1" never includes a layer whose badge says "In modelled zone" (#161).
  const tally = STATUS_ORDER.flatMap((status) =>
    [false, true].map((modelled) => ({
      status,
      hazardType: modelled ? MODELLED_ZONE : undefined,
      count: rows.filter((row) => row.status === status && isModelledZone(row.layer.hazard_type) === modelled).length,
    })),
  ).filter((t) => t.count > 0);
  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => setOpen(module, next)}
      className="group/off flex flex-col rounded-lg border bg-subtle"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 py-2">
        <CollapsibleTrigger className="-ml-0.5 inline-flex items-center gap-1 rounded px-0.5 text-[12.5px] font-medium text-ink-2 hover:text-foreground">
          <ChevronDownIcon
            aria-hidden="true"
            className="size-3.5 -rotate-90 transition-transform duration-200 group-data-[state=open]/off:rotate-0 motion-reduce:transition-none"
          />
          {rows.length} more {noun}
        </CollapsibleTrigger>
        <span className="flex flex-wrap gap-1">
          {tally.map(({ status, hazardType, count }) => (
            <StatusBadge key={`${status}:${hazardType ?? ''}`} status={status} hazardType={hazardType} count={count} />
          ))}
        </span>
      </div>
      <CollapsibleContent forceMount hidden={!open} className="reveal">
        <ul
          aria-label={`${module}: layers off on the map`}
          className="flex flex-col divide-y divide-border-soft border-t border-border-soft"
        >
          {rows.map(({ layer, title, status }) => (
            <li key={layer.id} className="flex items-center gap-2 py-1.5 pr-1.5 pl-3">
              <span className="min-w-0 flex-1 text-[12.5px] leading-[18px] text-ink-2">
                {title}
              </span>
              <StatusBadge status={status} hazardType={layer.hazard_type} />
              {onShowLayer && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 shrink-0 text-muted-foreground"
                      aria-label={`Show on map: ${title}`}
                      onClick={() => onShowLayer(layer.id)}
                    >
                      <EyeIcon aria-hidden="true" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Show on map</TooltipContent>
                </Tooltip>
              )}
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Under a selected zone: what the other layers say about the same place. */
function OtherLayersHere({
  around,
  exclude,
  layers,
  visible,
  failed,
  picked,
  onShowLayer,
  onRetry,
}: {
  onRetry?: () => void;
  around: Around;
  exclude: string;
  layers: Layer[];
  visible: Record<string, boolean>;
  failed: Record<string, boolean>;
  picked: Record<string, string>;
  onShowLayer?: (layerId: string) => void;
}) {
  return (
    <section
      aria-label="Other layers at this place"
      className="flex flex-col gap-4 border-t pt-4"
    >
      <h3 className="text-[13px] font-semibold">Other layers at this place</h3>
      {around.status === "loading" && (
        <div className="flex flex-col gap-2">
          <p className="sr-only">Loading the other layers…</p>
          {/* Shaped like the rows that replace it, so nothing jumps when they arrive. */}
          <div aria-hidden="true" className="flex animate-pulse flex-col gap-2 motion-reduce:animate-none">
            <div className="h-3 w-16 rounded bg-muted" />
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-2 rounded-lg border px-3 py-2.5">
                <div className="h-3 flex-1 rounded bg-muted" />
                <div className="h-5 w-24 rounded bg-muted" />
              </div>
            ))}
          </div>
        </div>
      )}
      {around.status === "error" && (
        <div
          role="alert"
          className="flex flex-col items-start gap-2 rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-[12.5px] text-danger"
        >
          <p className="flex items-center gap-1.5">
            <TriangleAlertIcon aria-hidden="true" className="size-3.5 shrink-0" />
            Could not load the other layers for this place.
          </p>
          {onRetry && (
            <Button
              variant="outline"
              size="sm"
              className="border-danger-border"
              onClick={onRetry}
            >
              <RotateCwIcon aria-hidden="true" />
              Try again
            </Button>
          )}
        </div>
      )}
      {around.status === "loaded" && (
        <ModulesAtPlace
          response={around.response}
          layers={layers}
          visible={visible}
          failed={failed}
          picked={picked}
          onShowLayer={onShowLayer}
          exclude={exclude}
        />
      )}
    </section>
  );
}

/** Mockup A's cards (#145): an observed answer is a filled card, a not observed one is outlined,
 * and no data or not assessed is dashed. The badge still says the status in words. */
function statusCard(status: CoverageStatus): string {
  if (status === "observed") return "rounded-xl border border-transparent bg-muted p-4";
  if (status === "not_observed") return "rounded-xl border bg-background p-4";
  return "rounded-xl border border-dashed border-input bg-background p-4";
}

/** A module that has no layer. */
export function ModuleNotAssessed({ title }: { title: string }) {
  return (
    <ModuleCard title={title} badge={<StatusBadge status="not_assessed" />}>
      {MODULE_NOT_ASSESSED}
    </ModuleCard>
  );
}

/** A module whose layers were all switched off, for the PDF (issue #117). It has no status badge:
 * the analyst left the module out, so the report says nothing about its data. */
export function ModuleSwitchedOff({ title }: { title: string }) {
  return (
    <ModuleCard title={title}>
      Not included: this module's layers were switched off for this report. This
      does not mean the area is safe.
    </ModuleCard>
  );
}

function ModuleCard({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-2 rounded-xl border border-dashed border-input p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className={EYEBROW}>{title}</h3>
        {badge}
      </div>
      <p className="text-[13.5px] leading-5 text-ink-2">{children}</p>
    </section>
  );
}

/** A layer's answer for the clicked place. Its date, source and method open on click. */
function LayerStatus({
  layer,
  status,
}: {
  layer: Layer;
  status: CoverageStatus;
}) {
  return (
    <section
      aria-label={layer.title}
      className={cn("flex flex-col gap-2", statusCard(status))}
    >
      <h4 className="text-[13px] leading-[18px] font-medium">{layer.title}</h4>
      <div className="flex flex-wrap gap-1.5">
        <StatusBadge status={status} hazardType={layer.hazard_type} />
        <SourceTag item={layer} />
      </div>
      <p className="text-sm leading-5 font-medium">
        {statusMessage(layer.hazard_type, status, layer.observation_date)}
      </p>
      <Disclosure label="Details">
        <dl className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-2 gap-y-1 text-[12.5px] leading-[18px] [&>dt]:text-muted-foreground [&>dd]:min-w-0 [&>dd]:break-words">
          <dt>Date</dt>
          <dd className="font-mono text-xs">{layer.observation_date}</dd>
          <dt>Source</dt>
          <dd>
            <ExternalLink href={layer.source_url}>
              {layer.source_name}
            </ExternalLink>
          </dd>
          <dt>Method</dt>
          <dd className="font-mono text-xs">
            {layer.method_version} · dataset {layer.dataset_version}
          </dd>
        </dl>
      </Disclosure>
    </section>
  );
}

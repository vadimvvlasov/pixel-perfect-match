import { ArrowUpRight, Building2, History, Info, Map as MapIcon, MapPin, Send } from "lucide-react";
import { useState } from "react";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { PLACES_MIN_LENGTH, usePlaces } from "@/hooks/queries";
import { useDebounced } from "@/hooks/useDebounced";
import { formatDate, ru } from "@/i18n/ru";
import { formatLatLon, type LonLat, parseCoords } from "@/lib/geo";
import { findRegions, type Region, type RegionsFile } from "@/lib/regions";
import type { Job, Place, ResultMeta } from "@/services/api";

/** How long the typing has to pause before towns are searched (Photon asks for no more than ~1 request a second). */
export const PLACES_DEBOUNCE_MS = 400;

export interface MapPaletteProps {
  open: boolean;
  onClose(): void;
  jobs: Job[];
  /** The computed cells now in the overview: a cell id can be searched among them. */
  cells: ResultMeta[];
  /** regions.json: its states and regions are searched by name, in the browser. */
  regions: RegionsFile | undefined;
  onPoint(p: LonLat): void;
  onCell(cell: ResultMeta): void;
  onRegion(region: Region): void;
  onPlace(place: Place): void;
  onJob(job: Job): void;
  onLead?(): void;
  onAbout?(): void;
}

/**
 * ⌘K: paste or type coordinates and go there, find a computed cell by id, a state or region by name (local) or a town
 * (Photon), or reopen a recent request.
 */
export function MapPalette({ open, onClose, jobs, cells, regions, onPoint, onCell, onRegion, onPlace, onJob, onLead, onAbout }: MapPaletteProps) {
  const [search, setSearch] = useState("");
  const point = parseCoords(search);
  const q = search.trim().toLowerCase();
  const cell = !point && q ? cells.find((c) => c.cell.toLowerCase().includes(q)) : undefined;
  const regionHits = point || cell ? [] : findRegions(regions, q);
  const settled = useDebounced(point || cell ? "" : search, PLACES_DEBOUNCE_MS);
  const places = usePlaces(open ? settled : "");
  const typing = q.length >= PLACES_MIN_LENGTH && !point && !cell && settled.trim().toLowerCase() !== q;
  const placeHits = !typing && places.data ? places.data : [];
  const searchingPlaces = q.length >= PLACES_MIN_LENGTH && !point && !cell && (typing || places.isFetching);
  const nothing = q && !point && !cell && !regionHits.length && !placeHits.length && !searchingPlaces && !places.isError;
  const done = (fn: () => void) => () => {
    fn();
    setSearch("");
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="w-[calc(100%-32px)] overflow-hidden p-0" aria-describedby={undefined}>
        <DialogTitle className="sr-only">{ru.search}</DialogTitle>
        <Command shouldFilter={false}>
          <CommandInput placeholder={ru.searchPlaceholder} value={search} onValueChange={setSearch} className="pr-12" />
          <CommandList className="p-2">
            {onAbout && (!q || ru.about.toLowerCase().includes(q)) && <CommandItem value="about" data-testid="palette-about" onSelect={done(onAbout)}><Info />{ru.about}</CommandItem>}
            {onLead && (!q || ru.leadCta.toLowerCase().includes(q)) && <CommandItem value="lead" data-testid="palette-lead" onSelect={() => { setSearch(""); onLead(); }}><Send />{ru.leadCta}</CommandItem>}
            {point && (
              <CommandItem value="point" onSelect={done(() => onPoint(point))}>
                <MapPin />
                {ru.go} {formatLatLon(point)}
                <ArrowUpRight className="ml-auto" />
              </CommandItem>
            )}
            {cell && (
              <CommandItem value="cell" onSelect={done(() => onCell(cell))}>
                <MapPin />
                {cell.cell}
                <ArrowUpRight className="ml-auto" />
              </CommandItem>
            )}
            {regionHits.length > 0 && (
              <CommandGroup heading={ru.searchRegions}>
                {regionHits.map(({ region, country }) => (
                  <CommandItem key={region.code} value={`region-${region.code}`} onSelect={done(() => onRegion(region))}>
                    <MapIcon />
                    {region.name_ru}
                    <span className="ml-auto text-xs text-muted-foreground">{country.name_ru}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {(placeHits.length > 0 || searchingPlaces || places.isError) && (
              <CommandGroup heading={ru.searchPlaces}>
                {placeHits.map((p, i) => (
                  <CommandItem key={`${p.name}-${p.lon}-${p.lat}`} value={`place-${i}`} onSelect={done(() => onPlace(p))}>
                    <Building2 />
                    {p.name}
                    <span className="ml-auto truncate pl-2 text-xs text-muted-foreground">{p.detail}</span>
                  </CommandItem>
                ))}
                {searchingPlaces && <p className="p-3 text-xs text-muted-foreground">{ru.searchingPlaces}</p>}
                {places.isError && !searchingPlaces && <p className="p-3 text-xs text-muted-foreground">{ru.placesFailed}</p>}
                {placeHits.length > 0 && <p className="px-3 pb-1 text-[10px] text-muted-foreground">{ru.placesCredit}</p>}
              </CommandGroup>
            )}
            {nothing && <p className="p-3 text-xs text-muted-foreground">{ru.noResults}</p>}
            <CommandGroup heading={ru.recent}>
              {jobs.map((job) => (
                <CommandItem key={job.id} value={String(job.id)} onSelect={done(() => onJob(job))}>
                  <History />
                  {job.cell ?? formatLatLon(job)}
                  <span className="ml-auto text-xs text-muted-foreground">{formatDate(job.date, true)}</span>
                </CommandItem>
              ))}
              {!jobs.length && <p className="p-3 text-xs text-muted-foreground">{ru.empty}</p>}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

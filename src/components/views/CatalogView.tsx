import { CatalogList, type CatalogListProps } from "@/components/CatalogList";
import { EstimatePanel, type EstimatePanelProps } from "@/components/EstimatePanel";
import { ru } from "@/i18n/ru";

export interface CatalogViewProps {
  estimate: EstimatePanelProps;
  catalog: CatalogListProps;
  guest?: boolean;
}

/** The «Посчитано» screen: what a region would cost («Оценка») and what is computed already, by country and region. */
export function CatalogView({ estimate, catalog, guest = false }: CatalogViewProps) {
  return (
    <>
      {guest && <p className="guest-catalog-intro" data-testid="guest-intro">{ru.guestCatalogIntro}</p>}
      <EstimatePanel {...estimate} />
      <CatalogList {...catalog} />
    </>
  );
}

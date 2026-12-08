import { CatalogList, type CatalogListProps } from "@/components/CatalogList";
import { EstimatePanel, type EstimatePanelProps } from "@/components/EstimatePanel";

export interface CatalogViewProps {
  estimate: EstimatePanelProps;
  catalog: CatalogListProps;
}

/** The «Посчитано» screen: what a region would cost («Оценка») and what is computed already, by country and region. */
export function CatalogView({ estimate, catalog }: CatalogViewProps) {
  return (
    <>
      <EstimatePanel {...estimate} />
      <CatalogList {...catalog} />
    </>
  );
}

import { Onboarding } from "@/components/Onboarding";
import { PointForm, type PointFormProps } from "@/components/PointForm";

/** The «Расчёт» screen of the side panel: how it works (until dismissed) and the request form. */
export function CalcView({ guest = false, ...props }: PointFormProps) {
  return (
    <>
      <Onboarding guest={guest} />
      <PointForm {...props} guest={guest} />
    </>
  );
}

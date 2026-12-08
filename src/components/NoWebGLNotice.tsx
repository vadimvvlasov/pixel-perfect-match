import { AlertTriangle } from "lucide-react";
import { ru } from "@/i18n/ru";

/** Instead of an empty map when the browser gives no WebGL. */
export function NoWebGLNotice() {
  return (
    <div className="webgl-notice glass" role="alert">
      <AlertTriangle />
      <h2>{ru.webgl}</h2>
      <p>{ru.webglHelp}</p>
    </div>
  );
}

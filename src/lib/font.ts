/* Bundled DM Sans (works offline in the cloud and on Windows where it isn't installed). */
import { continueRender, delayRender } from "remotion";
import url from "../fonts/DMSans.ttf";

if (typeof document !== "undefined" && !(window as unknown as { __dmsans?: boolean }).__dmsans) {
  (window as unknown as { __dmsans?: boolean }).__dmsans = true;
  const h = delayRender("DM Sans");
  const f = new FontFace("DM Sans", `url(${url})`, { weight: "100 1000" });
  f.load()
    .then((ff) => document.fonts.add(ff))
    .catch(() => undefined)
    .finally(() => continueRender(h));
}
export {};

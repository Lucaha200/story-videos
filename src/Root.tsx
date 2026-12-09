import { Composition } from "remotion";
import { loadFont } from "@remotion/google-fonts/DMSans";

loadFont("normal", { weights: ["700", "800"], subsets: ["latin"] });
import { Story } from "./Story";
import { TOTAL } from "./lib/timing";

export const RemotionRoot: React.FC = () => (
  <Composition id="Story" component={Story} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);

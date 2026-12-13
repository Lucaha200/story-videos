import { Composition } from "remotion";
import "./lib/font";
import { Story } from "./Story";
import { Stick } from "./Stick";
import { TOTAL } from "./lib/timing";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Story" component={Story} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
    <Composition id="Stick" component={Stick} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
  </>
);

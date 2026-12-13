import { Composition } from 'remotion';
import { END } from './engine/time';
import { Test } from './Test';
import { Video } from './Video';

// Video = the short (1080x1920, 30 fps). Clean = the same without captions (for re-editing). Test = a sandbox scene.
export const Root = () => <>
  <Composition id="Video" component={Video} durationInFrames={Math.ceil(END * 30)} fps={30} width={1080} height={1920} />
  <Composition id="Clean" component={Video} defaultProps={{ captions: false }} durationInFrames={Math.ceil(END * 30)} fps={30} width={1080} height={1920} />
  <Composition id="Test" component={Test} durationInFrames={120} fps={30} width={1080} height={1920} />
</>;

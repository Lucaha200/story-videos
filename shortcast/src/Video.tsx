// The whole short: the shots on the voice timing, the captions, the voice and the music.
import { loadFont } from '@remotion/google-fonts/LilitaOne';
import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { Caption } from './engine/stage';
import { captionWords, END } from './engine/time';
import { SHOTS } from './shots';
import TL from './timeline.json';
import AUDIO from './audio.json';

loadFont();
const FPS = 30;
const words = captionWords();

export const Video: React.FC<{ captions?: boolean }> = ({ captions = true }) => {
  const t = useCurrentFrame() / FPS;
  return <AbsoluteFill style={{ background: '#000' }}>
    {SHOTS.map(([Shot, start], i) => {
      const from = Math.round(start * FPS), to = i + 1 < SHOTS.length ? Math.round(SHOTS[i + 1][1] * FPS) : Math.ceil(END * FPS);
      return <Sequence key={i} from={from} durationInFrames={Math.max(1, to - from)} layout="none"><AbsoluteFill><Shot t={t} /></AbsoluteFill></Sequence>;
    })}
    {captions && <Caption words={words} />}
    {(AUDIO as any).voice && (TL as any).parts.map((p: any) => <Sequence key={p.n} from={Math.round(p.start * FPS)} layout="none">
      <Audio src={staticFile(`voice/${String(p.n).padStart(2, '0')}.mp3`)} /></Sequence>)}
    {(AUDIO as any).mix && <Audio src={staticFile('mix.wav')} />}
  </AbsoluteFill>;
};

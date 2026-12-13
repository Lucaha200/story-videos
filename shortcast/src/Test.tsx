import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Barrel, Crate, Sea, ShipDeck } from './engine/props';
import { camAt, Cloud, MOODS, Person, World } from './engine/stage';

const sailor = (c: string, hair: any = 'side') => ({ hat: 'sailor' as const, coat: 'stripes' as const, coatColor: c, hair });
export const Test: React.FC = () => {
  const t = useCurrentFrame() / 30;
  const cam = camAt([[0, [1.0, 2.2, 5.0], [-0.2, 1.4, -1], 42], [3, [1.6, 1.7, 1.2], [-0.6, 1.5, -2.5], 36]], t);
  return <AbsoluteFill>
    <World mood={MOODS.day} cam={cam} t={t}>
      <Sea t={t} y={-2.4} />
      <ShipDeck t={t} />
      <Barrel at={[-2.1, 0, -1.5]} open /><Barrel at={[-2.3, 0, -0.3]} /><Barrel at={[-1.2, 0, -2.6]} /><Crate at={[2.0, 0, -3.2]} />
      <Cloud at={[-20, 20, -70]} s={22} seed={1} /><Cloud at={[25, 26, -90]} s={26} seed={2} />
      <Person look={sailor('#2b4c9a')} pose={{ expr: 'disgust', armF: [40, 60], hold: 'spoon' }} at={[-1.0, 0, -1.2]} />
      <Person look={sailor('#a23b3b', 'tuft')} pose={{ expr: 'angry', face: -1, armF: [80, 10] }} at={[0.6, 0, -2.0]} />
      <Person look={sailor('#2f7d6a', 'none')} pose={{ expr: 'sick', green: 0.6 }} at={[-0.2, 0, -4.5]} />
    </World>
  </AbsoluteFill>;
};

import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { useVideoPlayer } from '@/lib/video';
import { Scene1 } from './video_scenes/Scene1';
import { Scene2 } from './video_scenes/Scene2';
import { Scene3 } from './video_scenes/Scene3';
import { Scene4 } from './video_scenes/Scene4';
import { Scene5 } from './video_scenes/Scene5';

export const SCENE_DURATIONS: Record<string, number> = {
  open: 6000,
  problem: 8000,
  solution: 8000,
  features: 12000,
  close: 8000,
};

const SCENE_COMPONENTS: Record<string, React.ComponentType> = {
  open: Scene1,
  problem: Scene2,
  solution: Scene3,
  features: Scene4,
  close: Scene5,
};

const SCENE_START_SEC: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  let cumulativeMs = 0;
  for (const [key, ms] of Object.entries(SCENE_DURATIONS)) {
    out[key] = cumulativeMs / 1000;
    cumulativeMs += ms;
  }
  return out;
})();

const AUDIO_SEEK_EPSILON_SEC = 0.18;

export default function VideoTemplate({
  durations = SCENE_DURATIONS,
  loop = true,
  muted = false,
  onSceneChange,
}: {
  durations?: Record<string, number>;
  loop?: boolean;
  muted?: boolean;
  onSceneChange?: (sceneKey: string) => void;
} = {}) {
  const { currentScene, currentSceneKey } = useVideoPlayer({ durations, loop });

  useEffect(() => {
    onSceneChange?.(currentSceneKey);
  }, [currentSceneKey, onSceneChange]);

  const baseSceneKey = currentSceneKey.replace(/_r[12]$/, '') as keyof typeof SCENE_DURATIONS;
  const sceneIndex = Object.keys(SCENE_DURATIONS).indexOf(baseSceneKey);
  const SceneComponent = SCENE_COMPONENTS[baseSceneKey];

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 0.45;
    const targetTime = SCENE_START_SEC[baseSceneKey] ?? 0;
    if (Math.abs(audio.currentTime - targetTime) > AUDIO_SEEK_EPSILON_SEC) {
      audio.currentTime = targetTime;
    }
    audio.play().catch(() => {});
  }, [currentSceneKey, baseSceneKey, muted]);

  return (
    <>
      <div className="relative w-full h-screen overflow-hidden bg-[#0A0F1C] font-display">
        {/* Persistent background layers */}
        <div className="absolute inset-0 pointer-events-none">
          <motion.div
            className="absolute w-[80vw] h-[80vw] rounded-full opacity-10 blur-3xl"
            style={{ background: 'radial-gradient(circle, #1677FF, transparent)' }}
            animate={{
              x: ['-20%', '20%', '-10%'],
              y: ['-20%', '30%', '10%'],
              scale: [1, 1.2, 0.9],
              opacity: [0.1, 0.2, 0.1],
            }}
            transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute w-[60vw] h-[60vw] rounded-full opacity-10 blur-3xl right-0 bottom-0"
            style={{ background: 'radial-gradient(circle, #FF7A00, transparent)' }}
            animate={{
              x: ['10%', '-20%', '0%'],
              y: ['10%', '-30%', '20%'],
              scale: [0.8, 1.3, 1],
              opacity: [0.1, 0.15, 0.1],
            }}
            transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
          />
          <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay"></div>
        </div>

        {/* Persistent midground layer */}
        <motion.div
          className="absolute w-[40vw] h-[40vw] rounded-full mix-blend-screen blur-[100px]"
          style={{ background: 'radial-gradient(circle, rgba(22, 119, 255, 0.4), transparent)' }}
          animate={{
            x: ['20vw', '60vw', '10vw', '70vw', '40vw'][sceneIndex],
            y: ['30vh', '10vh', '60vh', '40vh', '50vh'][sceneIndex],
            scale: [1, 1.5, 0.8, 1.2, 1.8][sceneIndex],
            opacity: [0.4, 0.6, 0.3, 0.5, 0.7][sceneIndex],
          }}
          transition={{ duration: 2, ease: [0.16, 1, 0.3, 1] }}
        />

        <motion.div
          className="absolute h-[2px] bg-gradient-to-r from-transparent via-[#FF7A00] to-transparent"
          animate={{
            left: ['-50%', '0%', '20%', '50%', '10%'][sceneIndex],
            width: ['200%', '100%', '60%', '20%', '80%'][sceneIndex],
            top: ['10%', '80%', '50%', '20%', '90%'][sceneIndex],
            opacity: sceneIndex === 3 ? 0.8 : 0.3,
          }}
          transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
        />

        {/* Grid pattern overlay */}
        <motion.div
          className="absolute inset-0 opacity-[0.03] pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)',
            backgroundSize: '4vw 4vw',
          }}
          animate={{ y: sceneIndex * -50 }}
          transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
        />

        {/* Scenes */}
        <AnimatePresence mode="popLayout">
          {SceneComponent && <SceneComponent key={currentSceneKey} />}
        </AnimatePresence>
      </div>

      <audio
        ref={audioRef}
        src={`${import.meta.env.BASE_URL}audio/bg_music.mp3`}
        preload="auto"
        autoPlay
        muted={muted}
      />
    </>
  );
}

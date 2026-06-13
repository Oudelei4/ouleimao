import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { sceneTransitions } from '@/lib/video/animations';

export function Scene1() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 500),   // AI 时代
      setTimeout(() => setPhase(2), 1500),  // 需求找不到人做？
      setTimeout(() => setPhase(3), 2500),  // background pulse
      setTimeout(() => setPhase(4), 5000),  // exit
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  return (
    <motion.div 
      className="absolute inset-0 flex items-center justify-center"
      {...sceneTransitions.zoomThrough}
    >
      <div className="relative z-10 flex flex-col items-center">
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.8 }}
          animate={phase >= 1 ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 50, scale: 0.8 }}
          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          className="text-[#1677FF] text-[3vw] font-bold tracking-widest uppercase mb-4"
        >
          AI 时代
        </motion.div>
        
        <div className="overflow-hidden">
          <motion.h1 
            className="text-[6vw] font-black text-white leading-tight"
            initial={{ opacity: 0, y: "100%" }}
            animate={phase >= 2 ? { opacity: 1, y: "0%" } : { opacity: 0, y: "100%" }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            需求找不到人做？
          </motion.h1>
        </div>

        {/* Accent dots */}
        <div className="absolute -inset-20 pointer-events-none">
          {phase >= 3 && [0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="absolute w-4 h-4 rounded-full bg-[#FF7A00]"
              style={{
                top: `${20 + Math.random() * 60}%`,
                left: `${10 + Math.random() * 80}%`,
              }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [0, 1.5, 0], opacity: [0, 1, 0] }}
              transition={{ duration: 2, delay: i * 0.2, ease: "easeOut" }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { sceneTransitions } from '@/lib/video/animations';

export function Scene3() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 500),   // Solution image
      setTimeout(() => setPhase(2), 1200),  // Ouleimao intro
      setTimeout(() => setPhase(3), 2000),  // Features appear
      setTimeout(() => setPhase(4), 7000),  // Exit
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  return (
    <motion.div 
      className="absolute inset-0 flex items-center"
      {...sceneTransitions.clipCircle}
    >
      <div className="w-1/2 pl-20 pr-10 z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={phase >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        >
          <div className="text-[#FF7A00] text-[1.5vw] font-bold tracking-wider mb-4 border border-[#FF7A00]/30 px-4 py-1 inline-block rounded-full bg-[#FF7A00]/10">
            全新解决方案
          </div>
          <h2 className="text-[4vw] font-black text-white leading-tight mb-4">
            欧雷猫 <br />
            <span className="text-[#1677FF]">AI 接单广场</span>
          </h2>
          <p className="text-[1.5vw] text-white/70 mb-12 max-w-xl">
            专为 AI 时代打造的供需任务撮合平台
          </p>
        </motion.div>

        <div className="grid grid-cols-2 gap-6">
          {[
            { title: "智能匹配", icon: "M13 10V3L4 14h7v7l9-11h-7z", color: "#1677FF", delay: 0 },
            { title: "透明流程", icon: "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z", color: "#FF7A00", delay: 0.2 },
            { title: "安全交易", icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z", color: "#52C41A", delay: 0.4 },
            { title: "极速交付", icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z", color: "#8B5CF6", delay: 0.6 }
          ].map((feature, i) => (
            <motion.div 
              key={i}
              className="bg-white/5 border border-white/10 p-6 rounded-2xl"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={phase >= 3 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 300, damping: 20, delay: phase >= 3 ? feature.delay : 0 }}
            >
              <svg className="w-10 h-10 mb-4" viewBox="0 0 24 24" fill="none" stroke={feature.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={feature.icon} />
              </svg>
              <h3 className="text-[1.8vw] font-bold text-white">{feature.title}</h3>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="w-1/2 h-full relative flex items-center justify-center p-20">
        <motion.div 
          className="absolute inset-0 bg-gradient-to-l from-transparent to-[#0A0F1C] z-10 pointer-events-none"
        />
        <motion.img 
          src={`${import.meta.env.BASE_URL}assets/solution.png`}
          alt="Solution"
          className="w-full object-contain max-h-[80vh] drop-shadow-2xl"
          initial={{ opacity: 0, scale: 1.2, x: 50 }}
          animate={phase >= 1 ? { opacity: 0.9, scale: 1, x: 0 } : { opacity: 0, scale: 1.2, x: 50 }}
          transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </motion.div>
  );
}
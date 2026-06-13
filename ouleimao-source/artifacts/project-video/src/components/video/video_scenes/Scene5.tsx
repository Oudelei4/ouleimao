import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { sceneTransitions, charVariants, charContainerVariants } from '@/lib/video/animations';

export function Scene5() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 500),   // Logo & Name
      setTimeout(() => setPhase(2), 2000),  // Slogan
      setTimeout(() => setPhase(3), 3500),  // Decorative UI
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  const slogan = "让 AI 需求，找到最好的答案";

  return (
    <motion.div 
      className="absolute inset-0 flex flex-col items-center justify-center bg-[#0A0F1C]"
      {...sceneTransitions.morphExpand}
    >
      <div className="relative z-10 flex flex-col items-center">
        {/* Logo Mark */}
        <motion.div
          className="w-32 h-32 rounded-3xl bg-gradient-to-br from-[#1677FF] to-[#FF7A00] flex items-center justify-center mb-8 shadow-[0_0_80px_rgba(22,119,255,0.4)]"
          initial={{ scale: 0, rotate: -180 }}
          animate={phase >= 1 ? { scale: 1, rotate: 0 } : { scale: 0, rotate: -180 }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
        >
           <svg width="60" height="60" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M2 17L12 22L22 17" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M2 12L12 17L22 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </motion.div>

        {/* Brand Name */}
        <motion.h1 
          className="text-[4.5vw] font-black text-white mb-12 tracking-tight flex items-center gap-4"
          initial={{ opacity: 0, y: 30 }}
          animate={phase >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
          transition={{ duration: 0.8, delay: 0.3 }}
        >
          欧雷猫 <span className="text-white/20 font-light">·</span> <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#1677FF] to-[#52C41A]">AI接单广场</span>
        </motion.h1>

        {/* Slogan with kinetic typography */}
        <motion.div
          variants={charContainerVariants}
          initial="hidden"
          animate={phase >= 2 ? "visible" : "hidden"}
          className="flex gap-[0.2em] text-[2.5vw] font-medium text-white/80"
        >
          {slogan.split('').map((char, index) => (
            <motion.span key={index} variants={charVariants} className="inline-block">
              {char}
            </motion.span>
          ))}
        </motion.div>

        {/* UI Accents */}
        <motion.div 
          className="absolute -inset-40 border border-white/5 rounded-full pointer-events-none"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={phase >= 3 ? { scale: 1, opacity: 1 } : { scale: 0.8, opacity: 0 }}
          transition={{ duration: 2, ease: "easeOut" }}
        />
        <motion.div 
          className="absolute -inset-60 border border-white/5 rounded-full pointer-events-none"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={phase >= 3 ? { scale: 1, opacity: 1 } : { scale: 0.8, opacity: 0 }}
          transition={{ duration: 2, delay: 0.2, ease: "easeOut" }}
        />
      </div>
    </motion.div>
  );
}
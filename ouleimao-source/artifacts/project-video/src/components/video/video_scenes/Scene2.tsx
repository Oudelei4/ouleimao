import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { sceneTransitions } from '@/lib/video/animations';

export function Scene2() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 400),   // Image enters
      setTimeout(() => setPhase(2), 1200),  // 散乱
      setTimeout(() => setPhase(3), 2000),  // 低效
      setTimeout(() => setPhase(4), 2800),  // 不透明
      setTimeout(() => setPhase(5), 7000),  // exit
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  return (
    <motion.div 
      className="absolute inset-0 flex items-center"
      {...sceneTransitions.slideLeft}
    >
      <div className="w-1/2 h-full relative flex items-center justify-center p-20">
        <motion.img 
          src={`${import.meta.env.BASE_URL}assets/problem.png`}
          alt="Chaos"
          className="w-full object-contain max-h-[80vh] drop-shadow-2xl"
          initial={{ opacity: 0, scale: 0.8, rotate: -5 }}
          animate={phase >= 1 ? { opacity: 0.8, scale: 1, rotate: 0 } : { opacity: 0, scale: 0.8, rotate: -5 }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        />
        <motion.div 
          className="absolute inset-0 bg-gradient-to-r from-transparent to-[#0A0F1C]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1 }}
        />
      </div>

      <div className="w-1/2 pl-10 pr-20 z-10">
        <motion.h2 
          className="text-[2.5vw] text-white/60 font-medium mb-12"
          initial={{ opacity: 0, x: 50 }}
          animate={phase >= 1 ? { opacity: 1, x: 0 } : { opacity: 0, x: 50 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        >
          传统外包的痛点
        </motion.h2>

        <div className="space-y-8">
          {[
            { text: "沟通散乱", desc: "需求反复横跳，无记录", phase: 2, color: "#EF4444" },
            { text: "匹配低效", desc: "找不到懂 AI 的专业人", phase: 3, color: "#F59E0B" },
            { text: "过程不透明", desc: "进度黑盒，交付无保障", phase: 4, color: "#6B7280" }
          ].map((item, i) => (
            <motion.div 
              key={i}
              className="flex items-start gap-6 bg-white/5 p-6 rounded-2xl border border-white/10 backdrop-blur-sm"
              initial={{ opacity: 0, x: 50, filter: 'blur(10px)' }}
              animate={phase >= item.phase ? { opacity: 1, x: 0, filter: 'blur(0px)' } : { opacity: 0, x: 50, filter: 'blur(10px)' }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
            >
              <div className="w-3 h-full min-h-[4vw] rounded-full" style={{ backgroundColor: item.color }} />
              <div>
                <h3 className="text-[2.5vw] font-bold text-white mb-2">{item.text}</h3>
                <p className="text-[1.5vw] text-white/60">{item.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
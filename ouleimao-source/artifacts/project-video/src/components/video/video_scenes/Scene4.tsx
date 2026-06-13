import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { sceneTransitions } from '@/lib/video/animations';

export function Scene4() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 500),   // Title
      setTimeout(() => setPhase(2), 1500),  // Step 1: 发布需求
      setTimeout(() => setPhase(3), 3500),  // Step 2: 服务方报价
      setTimeout(() => setPhase(4), 5500),  // Step 3: 选方案 & 付款
      setTimeout(() => setPhase(5), 7500),  // Step 4: 确认交付
      setTimeout(() => setPhase(6), 11000), // Exit
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  const steps = [
    { num: "01", title: "发布需求", desc: "一键提交 AI 开发诉求", color: "#1677FF", icon: "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" },
    { num: "02", title: "服务方报价", desc: "专业创作者极速响应", color: "#FF7A00", icon: "M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" },
    { num: "03", title: "托管付款", desc: "资金平台担保，安心无忧", color: "#52C41A", icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" },
    { num: "04", title: "确认交付", desc: "高质量验收，极速结算", color: "#8B5CF6", icon: "M5 13l4 4L19 7" }
  ];

  return (
    <motion.div 
      className="absolute inset-0 flex flex-col items-center justify-center p-20"
      {...sceneTransitions.wipe}
    >
      <motion.h2 
        className="text-[3.5vw] font-black text-white mb-20 text-center"
        initial={{ opacity: 0, y: -30 }}
        animate={phase >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: -30 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        高效、安全的<span className="text-[#1677FF]">核心流程</span>
      </motion.h2>

      <div className="w-full max-w-7xl flex items-center justify-between relative">
        {/* Progress Line */}
        <div className="absolute top-12 left-[5%] right-[5%] h-1 bg-white/10 rounded-full overflow-hidden">
          <motion.div 
            className="h-full bg-gradient-to-r from-[#1677FF] via-[#FF7A00] to-[#52C41A]"
            initial={{ width: "0%" }}
            animate={{ width: phase >= 5 ? "100%" : phase >= 4 ? "66%" : phase >= 3 ? "33%" : "0%" }}
            transition={{ duration: 1.5, ease: "easeInOut" }}
          />
        </div>

        {/* Steps */}
        {steps.map((step, i) => {
          const isActive = phase >= i + 2;
          return (
            <motion.div 
              key={i}
              className="flex flex-col items-center relative z-10 w-[20vw]"
              initial={{ opacity: 0, y: 50 }}
              animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 50 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
            >
              <motion.div 
                className="w-24 h-24 rounded-full flex items-center justify-center bg-[#0A0F1C] border-4 border-white/10 mb-6"
                animate={{
                  borderColor: isActive ? step.color : 'rgba(255,255,255,0.1)',
                  boxShadow: isActive ? `0 0 40px ${step.color}40` : 'none',
                  scale: isActive ? [1, 1.1, 1] : 1
                }}
                transition={{ duration: 0.5 }}
              >
                <svg className="w-10 h-10" viewBox="0 0 24 24" fill="none" stroke={isActive ? step.color : '#475569'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={step.icon} />
                </svg>
              </motion.div>
              
              <div className="text-center">
                <h3 className="text-[2vw] font-bold text-white mb-2">{step.title}</h3>
                <p className="text-[1.2vw] text-white/60">{step.desc}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
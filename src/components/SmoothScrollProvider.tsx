"use client";

import { MotionConfig } from "framer-motion";
import "lenis/dist/lenis.css";
import { ReactLenis } from "lenis/react";

export function SmoothScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <ReactLenis
        root
        options={{
          lerp: 0.1,
          smoothWheel: true,
          respectReducedMotion: true,
        }}
      >
        {children}
      </ReactLenis>
    </MotionConfig>
  );
}

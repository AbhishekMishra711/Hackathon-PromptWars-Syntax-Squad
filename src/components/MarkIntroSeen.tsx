"use client";

import { useEffect } from "react";
import { markIntroSeen } from "@/lib/introState";

export function MarkIntroSeen() {
  useEffect(() => {
    markIntroSeen();
  }, []);

  return null;
}

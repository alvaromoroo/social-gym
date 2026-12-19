"use client";

import { useEffect } from "react";

import { captureAttribution } from "@/lib/attribution";

export function AttributionCapture(): null {
  useEffect(() => {
    captureAttribution();
  }, []);
  return null;
}

import { useCallback, useState } from "react";

/**
 * Tracks left/right ghost panel open state — both shut by default.
 */
export function useGhostPanels() {
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);

  const toggleLeft = useCallback(() => {
    setLeftOpen((o) => !o);
  }, []);

  const toggleRight = useCallback(() => {
    setRightOpen((o) => !o);
  }, []);

  const closeLeft = useCallback(() => setLeftOpen(false), []);
  const closeRight = useCallback(() => setRightOpen(false), []);
  const openLeft = useCallback(() => setLeftOpen(true), []);
  const openRight = useCallback(() => setRightOpen(true), []);

  return {
    leftOpen,
    rightOpen,
    toggleLeft,
    toggleRight,
    closeLeft,
    closeRight,
    openLeft,
    openRight,
  };
}

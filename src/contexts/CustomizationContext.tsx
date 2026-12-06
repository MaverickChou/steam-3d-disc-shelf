import React, { createContext, useContext, useState } from 'react';
import {
  clearCaseOverride,
  loadCaseOverrides,
  loadRoomTheme,
  saveCaseOverride,
  saveRoomTheme,
  type GameCaseOverride,
  type RoomLightTheme,
  type RoomThemeState,
  type ShelfMaterialTheme,
} from '../services/customizationStore';
import { soundEffects } from '../services/soundEffects';

interface CustomizationContextValue {
  roomTheme: RoomThemeState;
  setShelfMaterial: (material: ShelfMaterialTheme) => void;
  setRoomLight: (light: RoomLightTheme) => void;
  sfxEnabled: boolean;
  toggleSfx: () => void;
  caseOverrides: Record<number, GameCaseOverride>;
  updateCaseOverride: (appid: number, patch: GameCaseOverride) => void;
  resetCaseOverride: (appid: number) => void;
}

const CustomizationContext = createContext<CustomizationContextValue>({
  roomTheme: { shelfMaterial: 'walnut', roomLight: 'steam' },
  setShelfMaterial: () => {},
  setRoomLight: () => {},
  sfxEnabled: true,
  toggleSfx: () => {},
  caseOverrides: {},
  updateCaseOverride: () => {},
  resetCaseOverride: () => {},
});

export const CustomizationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [roomTheme, setRoomTheme] = useState<RoomThemeState>(loadRoomTheme);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() =>
    soundEffects.isEnabled(),
  );
  const [caseOverrides, setCaseOverrides] = useState<
    Record<number, GameCaseOverride>
  >(loadCaseOverrides);

  const setShelfMaterial = (shelfMaterial: ShelfMaterialTheme) => {
    setRoomTheme((prev) => {
      const next = { ...prev, shelfMaterial };
      saveRoomTheme(next);
      return next;
    });
  };

  const setRoomLight = (roomLight: RoomLightTheme) => {
    setRoomTheme((prev) => {
      const next = { ...prev, roomLight };
      saveRoomTheme(next);
      return next;
    });
  };

  const toggleSfx = () => {
    setSfxEnabled((prev) => {
      const next = !prev;
      soundEffects.setEnabled(next);
      if (next) soundEffects.playCaseOpen();
      return next;
    });
  };

  const updateCaseOverride = (appid: number, patch: GameCaseOverride) => {
    const next = saveCaseOverride(appid, patch);
    setCaseOverrides(next);
    soundEffects.playSlideOut();
  };

  const resetCaseOverride = (appid: number) => {
    const next = clearCaseOverride(appid);
    setCaseOverrides(next);
    soundEffects.playSlideOut();
  };

  return (
    <CustomizationContext.Provider
      value={{
        roomTheme,
        setShelfMaterial,
        setRoomLight,
        sfxEnabled,
        toggleSfx,
        caseOverrides,
        updateCaseOverride,
        resetCaseOverride,
      }}
    >
      {children}
    </CustomizationContext.Provider>
  );
};

export function useCustomization(): CustomizationContextValue {
  return useContext(CustomizationContext);
}

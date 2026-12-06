import React, { createContext, useContext, useState } from 'react';
import {
  clearCaseOverride,
  loadCaseOverrides,
  loadRoomTheme,
  saveCaseOverride,
  saveRoomTheme,
  type CustomArtSlot,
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
  setCustomArt: (appid: number, slot: CustomArtSlot, file: File) => Promise<void>;
  clearCustomArt: (appid: number, slot: CustomArtSlot) => Promise<void>;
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
  setCustomArt: async () => {},
  clearCustomArt: async () => {},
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

  const setCustomArt = async (appid: number, slot: CustomArtSlot, file: File) => {
    const buffer = await file.arrayBuffer();
    let finalUrl: string | null = null;
    try {
      const res = await fetch(`/__custom_art__/${appid}/${slot}`, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'image/png' },
        body: buffer,
      });
      if (res.ok) {
        finalUrl = `/__custom_art__/${appid}/${slot}?v=${Date.now()}`;
      }
    } catch {
      // 非伴侣环境回退到 data URL
    }
    if (!finalUrl) {
      finalUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read_failed'));
        reader.readAsDataURL(file);
      });
    }
    const existingArt = caseOverrides[appid]?.customArt ?? {};
    const next = saveCaseOverride(appid, {
      customArt: { ...existingArt, [slot]: finalUrl },
    });
    setCaseOverrides(next);
    soundEffects.playCaseOpen();
  };

  const clearCustomArt = async (appid: number, slot: CustomArtSlot) => {
    try {
      await fetch(`/__custom_art__/${appid}/${slot}`, { method: 'DELETE' });
    } catch {
      // ignore
    }
    const existingArt = { ...(caseOverrides[appid]?.customArt ?? {}) };
    delete existingArt[slot];
    const next = saveCaseOverride(appid, { customArt: existingArt });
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
        setCustomArt,
        clearCustomArt,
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

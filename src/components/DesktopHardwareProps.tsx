import React from 'react';
import { triggerSteamProtocol } from '../services/steamDataService';

export interface HardwareActionToast {
  label: string;
  protocolUrl: string;
}

interface DesktopHardwareWingProps {
  side: 'left' | 'right';
  onAction?: (info: HardwareActionToast) => void;
}

/**
 * 顶层木柜桌面写实硬件摆件（无下方文字标签，纯净实体陈列）：
 * - 左侧：Steam Machine（点击进入 Steam 大屏模式）+ Steam Frame（点击启动 SteamVR）
 * - 右侧：Steam Deck OLED（点击进入 Steam 大屏模式）+ 三层立式手柄展示架（Steam Controller / Xbox 精英 2 / DualSense Edge -> 进入 Steam 手柄设置）
 */
export const DesktopHardwareWing: React.FC<DesktopHardwareWingProps> = ({
  side,
  onAction,
}) => {
  const fireProtocol = (protocolUrl: string, label: string) => {
    triggerSteamProtocol(protocolUrl);
    onAction?.({ label, protocolUrl });
  };

  if (side === 'left') {
    return (
      <div
        className="hardware-wing hardware-wing-left"
        aria-label="主机与 VR 硬件摆件"
      >
        {/* Steam Machine -> Steam 大屏模式 */}
        <button
          type="button"
          className="hardware-item hw-steam-machine"
          onClick={() =>
            fireProtocol('steam://open/bigpicture', '正在进入 Steam 大屏模式')
          }
          title="Steam Machine · 点击进入 Steam 大屏模式"
        >
          <div className="hw-visual hw-visual-machine">
            <img
              src="/hardware/steam-machine.png"
              alt="Steam Machine"
              className="hw-photo-img"
              draggable={false}
            />
          </div>
          <div className="hw-pedestal" />
        </button>

        {/* Steam Frame -> SteamVR */}
        <button
          type="button"
          className="hardware-item hw-steam-frame"
          onClick={() =>
            fireProtocol('steam://run/250820', '正在启动 SteamVR')
          }
          title="Steam Frame · 点击启动 SteamVR"
        >
          <div className="hw-visual hw-visual-vr">
            <img
              src="/hardware/steam-frame.png"
              alt="Steam Frame VR"
              className="hw-photo-img"
              draggable={false}
            />
          </div>
          <div className="hw-pedestal" />
        </button>
      </div>
    );
  }

  const openControllerSettings = (controllerName: string) => {
    fireProtocol(
      'steam://settings/controller',
      `${controllerName} · 正在打开 Steam 手柄设置`,
    );
  };

  return (
    <div
      className="hardware-wing hardware-wing-right"
      aria-label="Steam Deck 与三层立式专业手柄展示架"
    >
      {/* Steam Deck -> Steam 大屏模式 */}
      <button
        type="button"
        className="hardware-item hw-steam-deck"
        onClick={() =>
          fireProtocol(
            'steam://open/bigpicture',
            'Steam Deck · 正在进入 Steam 大屏模式',
          )
        }
        title="Steam Deck · 点击进入 Steam 大屏模式"
      >
        <div className="hw-visual hw-visual-deck">
          <img
            src="/hardware/steam-deck.png"
            alt="Steam Deck"
            className="hw-photo-img"
            draggable={false}
          />
        </div>
        <div className="hw-pedestal" />
      </button>

      {/* 三层立式专业手柄展示架 */}
      <div className="controller-tower-rack" aria-label="三层立式专业手柄展示架">
        <div className="rack-spine-pole" aria-hidden="true" />

        <div className="rack-tiers">
          {/* 顶层：Steam Controller */}
          <button
            type="button"
            className="rack-slot-btn hw-steam-ctrl"
            onClick={() => openControllerSettings('Steam Controller')}
            title="Steam Controller · 点击进入 Steam 手柄设置"
          >
            <div className="rack-cradle-arm" aria-hidden="true" />
            <div className="rack-ctrl-visual">
              <img
                src="/hardware/ctrl-steam.png"
                alt="Steam Controller"
                className="hw-photo-img"
                draggable={false}
              />
            </div>
          </button>

          {/* 中层：Xbox 精英 2 */}
          <button
            type="button"
            className="rack-slot-btn hw-xbox-elite"
            onClick={() => openControllerSettings('Xbox 精英 2')}
            title="Xbox 精英 2 · 点击进入 Steam 手柄设置"
          >
            <div className="rack-cradle-arm" aria-hidden="true" />
            <div className="rack-ctrl-visual">
              <img
                src="/hardware/ctrl-xbox-elite2.png"
                alt="Xbox 精英 2"
                className="hw-photo-img"
                draggable={false}
              />
            </div>
          </button>

          {/* 底层：DualSense Edge */}
          <button
            type="button"
            className="rack-slot-btn hw-dse"
            onClick={() => openControllerSettings('DualSense Edge')}
            title="DualSense Edge · 点击进入 Steam 手柄设置"
          >
            <div className="rack-cradle-arm" aria-hidden="true" />
            <div className="rack-ctrl-visual">
              <img
                src="/hardware/ctrl-dualsense-edge.png"
                alt="DualSense Edge"
                className="hw-photo-img"
                draggable={false}
              />
            </div>
          </button>
        </div>

        <div className="rack-base-plate" aria-hidden="true">
          <span className="rack-base-led" />
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { triggerSteamProtocol } from '../services/steamDataService';
import { useI18n } from '../i18n';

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
  const { t } = useI18n();

  const fireProtocol = (protocolUrl: string, label: string) => {
    triggerSteamProtocol(protocolUrl);
    onAction?.({ label, protocolUrl });
  };

  if (side === 'left') {
    return (
      <div
        className="hardware-wing hardware-wing-left"
        aria-label={t.hwLeftAria}
      >
        {/* Steam Machine -> Steam 大屏模式 */}
        <button
          type="button"
          className="hardware-item hw-steam-machine"
          onClick={() =>
            fireProtocol('steam://open/bigpicture', t.hwMachineToast)
          }
          title={t.hwMachineTitle}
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
            fireProtocol('steam://run/250820', t.hwFrameToast)
          }
          title={t.hwFrameTitle}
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
      t.hwControllerToast(controllerName),
    );
  };

  return (
    <div
      className="hardware-wing hardware-wing-right"
      aria-label={t.hwRightAria}
    >
      {/* Steam Deck -> Steam 大屏模式 */}
      <button
        type="button"
        className="hardware-item hw-steam-deck"
        onClick={() =>
          fireProtocol('steam://open/bigpicture', t.hwDeckToast)
        }
        title={t.hwDeckTitle}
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
      <div className="controller-tower-rack" aria-label={t.hwRightAria}>
        <div className="rack-spine-pole" aria-hidden="true" />

        <div className="rack-tiers">
          {/* 顶层：Steam Controller */}
          <button
            type="button"
            className="rack-slot-btn hw-steam-ctrl"
            onClick={() => openControllerSettings('Steam Controller')}
            title={t.hwControllerTitle('Steam Controller')}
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
            onClick={() => openControllerSettings(t.hwXboxName)}
            title={t.hwControllerTitle(t.hwXboxName)}
          >
            <div className="rack-cradle-arm" aria-hidden="true" />
            <div className="rack-ctrl-visual">
              <img
                src="/hardware/ctrl-xbox-elite2.png"
                alt={t.hwXboxName}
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
            title={t.hwControllerTitle('DualSense Edge')}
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

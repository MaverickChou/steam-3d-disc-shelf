/**
 * 100% 离线经典 Steam 绝版（Delisted）游戏 AppID 快照（仅收录确已从 Steam 商店下架的经典作品）。
 * 仅用于本地收藏室展示「OUT OF PRINT · 绝版」典藏标识，不发起任何联网查询。
 * 用户也可在任意游戏的 3D 检视页手动开启或关闭绝版标识。
 */
export const OFFLINE_DELISTED_APPIDS: ReadonlySet<number> = new Set<number>([
  // Original GTA Trilogy (Delisted upon Definitive Edition launch)
  12100, // Grand Theft Auto III (2001)
  12110, // Grand Theft Auto: Vice City (2002)
  12120, // Grand Theft Auto: San Andreas (2004)
  // Iconic Delisted Action / RPG / Shooters
  50300, // Spec Ops: The Line
  211420, // Dark Souls: Prepare to Die Edition
  224060, // Deadpool
  997070, // Marvel's Avengers
  3970, // Prey (2006)
  42650, // Blur
  33440, // Driver: San Francisco
  252950, // Rocket League (Delisted from Steam store)
  1097150, // Fall Guys (Delisted from Steam store)
  72850, // The Elder Scrolls V: Skyrim (2011 Original)
  205950, // Jet Set Radio
  34270, // SEGA Mega Drive & Genesis Classics
  // Delisted Racing Classics (Expired Music / Car Licenses)
  1293830, // Forza Horizon 4
  12840, // DiRT 2
  44320, // DiRT 3
  321040, // DiRT 3 Complete Edition
  310560, // DiRT Rally
  234630, // Project CARS
  378860, // Project CARS 2
  958400, // Project CARS 3
  44350, // GRID 2
  255220, // GRID Autosport
  12750, // GRID (2008)
  208500, // F1 2012
  223670, // F1 2013
  226580, // F1 2014
  286570, // F1 2015
  391040, // F1 2016
  515220, // F1 2017
  737800, // F1 2018
  928600, // F1 2019
  1080110, // F1 2020
  1134570, // F1 2021
  // Delisted Originals Replaced by Remasters / Definitive Editions
  261570, // Ori and the Blind Forest (Original)
  200260, // Batman: Arkham City (Original GFWL)
  35140, // Batman: Arkham Asylum (Original)
  43110, // Metro 2033 (2010 Original)
  43160, // Metro: Last Light (2013 Original)
  214560, // Mark of the Ninja (Original)
  233250, // Planetary Annihilation (Original)
  105450, // Age of Empires III (2007)
  221380, // Age of Empires II (2013 HD)
  266840, // Age of Mythology: Extended Edition
  271590, // Grand Theft Auto V Legacy
  17460, // Mass Effect (2007 Original)
  24980, // Mass Effect 2 (2010 Original)
]);

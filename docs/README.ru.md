<p align="center">
  <a href="../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <strong>Русский</strong>
</p>

# Steam 3D Disc Shelf

![Steam 3D Disc Shelf Demo](screenshots/demo.gif)

Превратите свою цифровую библиотеку Steam в реалистичную **3D-стену физических Blu-ray дисков**, встроенную прямо в верхнюю панель навигации клиента Steam через легковесный компаньон на Rust + Tauri 2.

## Скриншоты

![Steam 3D Disc Shelf Overview](screenshots/shelf-overview.jpg)

| 3D-коробка Blu-ray (спереди) | Задняя обложка | Открытая коробка и диск |
| :---: | :---: | :---: |
| ![3D Case Front](screenshots/case-front-3d.jpg) | ![3D Case Back](screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](screenshots/case-opened-disc.jpg) |

---

## Возможности

- **Нативная интеграция в клиент Steam**: добавляет вкладку **SHELF** в верхнюю панель навигации Steam с точным совпадением шрифта, высоты и стиля.
- **100% офлайн-синхронизация (без API-ключа)**: читает локальные коллекции Steam, время игры, достижения и кэш обложек напрямую с диска. Никаких внешних сетевых запросов.
- **Физическое взаимодействие с 3D-коробками**: режимы «Корешки / Обложки» и «Общая стена / По коллекциям», осмотр на 360°, открытие коробки и запуск игры по клику на диск (`steam://rungameid/<appid>`).
- **Настольные устройства и 3D-табличка профиля**: Steam Machine и Steam Deck (Big Picture), Steam Frame (SteamVR), стойка с тремя геймпадами (настройки контроллера Steam).
- **Многоязычный интерфейс (`v1.1.0`)**: встроенная поддержка **English / 简体中文 / 繁體中文 / 日本語 / 한국어** с автоопределением языка в UI, вкладке Steam и окне настроек `.exe`.

---

## Быстрый старт

1. Скачайте `steam-3d-disc-shelf-windows-x64.zip` из раздела [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases) и распакуйте архив.
2. Запустите `steam-3d-disc-shelf.exe` и нажмите **«Launch / Restart Steam with 3D Shelf»**.
3. Откройте вкладку **SHELF** в верхней панели Steam.

## License

[MIT](../LICENSE) © 2026 MaverickChou

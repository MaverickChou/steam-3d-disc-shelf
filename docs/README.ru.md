<p align="center">
  <img src="brand-logo.png" alt="SHELF Logo" width="110" style="border-radius: 22px;" />
</p>

<h1 align="center">S H E L F</h1>

<p align="center">
  <strong>STEAM 3D DISC SHELF</strong><br/>
  <em>Your digital games. Your physical collection.</em>
</p>

<p align="center">
  <a href="../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <strong>Русский</strong>
</p>

![Steam 3D Disc Shelf Demo](screenshots/demo.gif)

Превратите свою библиотеку Steam в реалистичную **3D-стену физических Blu-ray / DVD / CD дисков** с помощью полностью офлайн-приложения на Rust + Tauri 2.

> **Отказ от ответственности**: Это независимый проект с открытым исходным кодом, **не связанный с Valve Corporation или Steam**. Мы не можем гарантировать абсолютное отсутствие риска блокировки аккаунта.

## Новое в `v1.4.0`

- **Новый бренд SHELF**: обновлённый логотип и иконка приложения.
- **Масштабирование колесом мыши в 3D-просмотре**: плавный зум `0.65x – 1.9x`.
- **Свои обложки / корешки / задники**: локальное хранение в `%APPDATA%\steam-3d-disc-shelf\custom-art\`.
- **Метка удалённых из Steam игр (`OUT OF PRINT`)**: встроенный офлайн-список + ручной переключатель.
- **Панель статистики и экспорт постеров 2K/4K PNG**: время игры, процент несыгранных игр, график по годам, стена трофеев 100%, локальная оценка стоимости и экспорт постера 2K/4K.

## Двухрежимная архитектура (`v1.3.0+`)

| Параметр | Standalone Mode (По умолчанию · Рекомендуется) | Steam Integrated Mode (Опционально) |
| :--- | :--- | :--- |
| **Окно** | Отдельное окно Tauri (не изменяет интерфейс Steam) | Вкладка `SHELF` в верхней панели клиента Steam |
| **Порт отладки CEF (`127.0.0.1:8080`)** | **Выключен** | Локальный `-cef-enable-debugging` |
| **Риск по SSA** | **Минимальный** (только чтение + `steam://` URI) | **Потенциальный риск SSA** (требует подтверждения, сброс в 1 клик) |

## Скриншоты

![Steam 3D Disc Shelf Overview](screenshots/shelf-overview.jpg)

| 3D-коробка Blu-ray (спереди) | Задняя обложка | Открытая коробка и диск |
| :---: | :---: | :---: |
| ![3D Case Front](screenshots/case-front-3d.jpg) | ![3D Case Back](screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](screenshots/case-opened-disc.jpg) |

## Установка, сброс и удаление

1. Скачайте и распакуйте `steam-3d-disc-shelf-windows-x64.zip` из [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases) и запустите `steam-3d-disc-shelf.exe` (откроется независимое окно Standalone Mode).
2. Для полного отключения интеграции нажмите в настройках **«One-Click Unmount Injection, Restore Shortcut & Close CEF Port»**.
3. Для удаления закройте приложение в трее и удалите папку программы и `%APPDATA%\steam-3d-disc-shelf\`.

## License

[MIT](../LICENSE) © 2026 MaverickChou

<p align="center">
  <a href="../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.ja.md">日本語</a> ·
  <strong>한국어</strong> ·
  <a href="README.ru.md">Русский</a>
</p>

# Steam 3D Disc Shelf

![Steam 3D Disc Shelf Demo](screenshots/demo.gif)

Steam 디지털 라이브러리를 **입체 3D 실물 블루레이 디스크 컬렉션 월**로 탈바꿈시키고, 가벼운 Rust + Tauri 2 컴패니언 앱으로 Steam 클라이언트 상단 내비게이션 바에 자연스럽게 통합합니다.

## 미리보기

![Steam 3D Disc Shelf Overview](screenshots/shelf-overview.jpg)

| 3D 블루레이 케이스 앞면 | 컬렉터즈 뒷면 커버 | 케이스 개봉 및 홀로그램 디스크 |
| :---: | :---: | :---: |
| ![3D Case Front](screenshots/case-front-3d.jpg) | ![3D Case Back](screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](screenshots/case-opened-disc.jpg) |

---

## 주요 기능

- **Steam 클라이언트 네이티브 통합**: Steam CEF 디버깅 포트를 통해 상단 내비게이션 바에 네이티브 스타일의 **「선반」** 탭을 추가합니다.
- **100% 오프라인 로컬 동기화 (API 키 불필요)**: 로컬 Steam 파일에서 사용자 지정 컬렉션, 플레이 시간, 도전과제 진행도, 로컬 커버 캐시를 직접 읽어옵니다. 외부 네트워크 통신이 전혀 없습니다.
- **3D 블루레이 케이스 인터랙션**: 책등 진열 / 커버 월, 전체 게임 월 / 컬렉션별 보기 전환 지원. 케이스를 열어 디스크를 클릭하면 `steam://rungameid/<appid>`로 게임을 바로 실행합니다.
- **데스크톱 하드웨어 소품 & 3D 프로필 명판**: Steam Machine / Steam Deck(Big Picture 모드), Steam Frame(SteamVR), 3단 컨트롤러 거치대(Steam 컨트롤러 설정) 원클릭 연동.
- **5개 언어 오프라인 자동 감지 (`v1.1.0`)**: 3D 선반 UI, Steam 상단 탭, `.exe` 설정 창 전체에서 **한국어 / English / 简体中文 / 繁體中文 / 日本語**를 지원합니다.

---

## 빠른 시작

1. [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases)에서 `steam-3d-disc-shelf-windows-x64.zip`을 다운로드하고 압축을 풉니다.
2. `steam-3d-disc-shelf.exe`를 실행한 뒤 **「3D 선반 포함 Steam 시작 / 재시작」**을 클릭합니다.
3. Steam 상단 내비게이션 바에 새로 생긴 **「선반」** 탭을 클릭하세요.

## License

[MIT](../LICENSE) © 2026 MaverickChou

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
  <strong>한국어</strong> ·
  <a href="README.ru.md">Русский</a>
</p>

![Steam 3D Disc Shelf Demo](screenshots/demo.gif)

Steam 디지털 라이브러리를 **입체 3D 실물 블루레이 / DVD / CD 컬렉션 월**로 구현하는 100% 오프라인 Rust + Tauri 2 데스크톱 앱입니다.

> **면책 조항**: 본 프로젝트는 비공식 오픈소스 프로젝트이며 **Valve Corporation / Steam과 아무런 공식 관련이 없습니다**. 어떠한 경우에도 계정 제재가 절대 발생하지 않는다고 보장할 수 없습니다.

## `v1.4.0` 새로운 기능

- **새로운 SHELF 브랜드 로고**: 독립 아이콘 및 워드마크 적용.
- **3D 케이스 마우스 휠 확대/축소**: `0.65x – 1.9x` 부드러운 줌 지원.
- **사용자 지정 앞면 / 책등 / 뒷면 커버**: `%APPDATA%\steam-3d-disc-shelf\custom-art\`에 오프라인 영구 저장.
- **절판(Delisted) 게임 인식 및 스탬프**: 오프라인 목록 + 수동 지정으로 `절판 / OUT OF PRINT` 스탬프 표시.
- **컬렉션 통계 보드 & 2K/4K 포스터 PNG 내보내기**: 플레이 시간, 미플레이율, 출시 연도 분포, 100% 도전과제 트로피 월, 사용자 지정 예상 가치 및 고화질 포스터 내보내기 지원.

## 듀얼 모드 아키텍처 (`v1.3.0+`)

| 항목 | 독립 실행 모드 (기본 · 권장) | Steam 통합 모드 (선택 사항) |
| :--- | :--- | :--- |
| **실행 방식** | 독립 Tauri 창 (Steam UI 미수정) | Steam 상단바에 「선반」 탭 임베드 |
| **CEF 디버그 포트 (`127.0.0.1:8080`)** | **미사용** | 로컬 전용 `-cef-enable-debugging` 활성화 |
| **Steam 이용약관(SSA) 위험** | **매우 낮음** (읽기 전용 + 공식 URI 실행) | **잠재적 약관 위험 존재** (위험 동의 필수 · 원클릭 복원 지원) |

## 미리보기

![Steam 3D Disc Shelf Overview](screenshots/shelf-overview.jpg)

| 3D 블루레이 케이스 앞면 | 컬렉터즈 뒷면 커버 | 케이스 개봉 및 홀로그램 디스크 |
| :---: | :---: | :---: |
| ![3D Case Front](screenshots/case-front-3d.jpg) | ![3D Case Back](screenshots/case-back-3d.jpg) | ![Opened Blu-ray Case & Disc](screenshots/case-opened-disc.jpg) |

## 설치, 복원 및 제거

1. [Releases](https://github.com/MaverickChou/steam-3d-disc-shelf/releases)에서 `steam-3d-disc-shelf-windows-x64.zip`을 압축 해제하고 `steam-3d-disc-shelf.exe`를 실행하면 기본 독립 모드로 열립니다.
2. 통합 모드를 해제하려면 설정에서 **「🛡️ 원클릭 주입 해제 · 바로가기 복원 · 디버그 포트 닫기」**를 클릭하세요.
3. 완전 제거 시 트레이에서 종료 후 압축 해제 폴더와 `%APPDATA%\steam-3d-disc-shelf\`를 삭제하면 됩니다.

## License

[MIT](../LICENSE) © 2026 MaverickChou

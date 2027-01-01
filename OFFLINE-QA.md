# 오프라인 플레이 출시 점검 · 2027-01-01

기준 커밋은 `51c6740c903eec5b3fe60d6a6fab8509482ae6c7`이다. Mac의 Chrome 159.0.8154.113에서 임시 프로필과 모바일 터치 환경(568×320, 844×390)을 사용했다. 로컬 서버에서 배포용 `dist/`를 `/ink-rivals/`에 연결했다.

## 변경 사항

- 홈에서 오프라인 준비를 선택할 때 서비스 워커를 등록한다. Vite가 빌드한 HTML, JS, CSS, 폰트, 그림, 매니페스트, 음원 등 26개 파일(4,957,973바이트)의 SHA-256과 워커 코드로 버전을 정한다. 파일을 하나씩 저장하며 이전 버전과 내용이 같은 파일은 검증 후 재사용한다.
- 실행할 때 캐시 목록을 확인하고 오프라인 창을 열면 파일 내용도 다시 검사한다. 저장이 끝나기 전에는 준비 완료로 표시하지 않는다. 게임의 음원 요청과 디코딩은 첫 입력 후에 시작한다.
- 실행 중인 버전의 캐시에서 첫 화면과 해당 버전의 파일을 함께 읽는다. 새 버전은 설치가 끝나도 대기한다. 홈에서 직접 적용할 때 다른 게임 창이 열려 있으면 먼저 닫도록 안내한다. 모든 게임 창을 닫으면 브라우저가 대기 중인 버전을 적용할 수 있다.

## 확인 결과

| 항목 | 결과 |
|---|---|
| 설치 | Chrome이 해석한 앱 ID, 시작 주소와 범위가 모두 해당 출처의 `/ink-rivals/`였다. 192·512px PNG, 설치 버튼과 설치 가능 여부 오류 0건을 확인했다. |
| 첫 실행과 복구 | 첫 입력 전 게임의 음원 요청과 디코딩은 0건이었다. 잘못된 음원 응답으로 준비가 실패한 뒤 재시도했고, 다운로드를 멈춘 상태에서도 연습 메뉴가 열렸다. 캐시에서 빠진 파일과 잘못된 PNG를 감지해 복구했다. |
| 연결 해제 | Chrome을 오프라인으로 전환하고 서버 응답도 차단했다. 새로고침 후 첫 미션, 모의 구매, 조이스틱 설정과 도시 연습을 진행했다. 탭을 닫고 `index.html?offline=1`로 다시 열었을 때 v3 저장값이 같았고 v2 원본도 그대로였다. 두 버전 모두 오프라인에서 읽은 26개 파일이 각 빌드와 일치했다. 음원 11개는 기준 커밋과 바이트 단위로 같았다. |
| 업데이트 | A와 B의 JS 이름은 각각 `index-BN3HqrRo.js`, `index-BBg1C0JU.js`였다. 잘못된 B 파일에 HTTP 200을 반환해도 A가 유지됐다. 경기 중 B의 준비가 끝나도 두 번째 탭은 A로 열렸다. 다른 탭의 적용 요청은 보류됐고, 한 탭만 남긴 뒤 홈에서 적용하자 B가 열렸다. 저장값과 무관한 캐시 3개가 유지됐다. 범위 밖 주소와 목록에 없는 경로는 네트워크로 통과했다. |
| 회귀 | 단위 테스트 241개와 타입 검사, 빌드를 통과했다. 180승과 영상 30편의 해금 조건은 단위 테스트로 확인했다. 오프라인 터치 재생으로 영상 30편, 시련 12개, 격투가 9명, 스토리 첫 4전, 장봉·곡도, 지상·공중잡기와 음소거를 확인했다. |

별도 폴더에 다시 빌드한 결과는 `sw.js`를 포함해 전부 일치했다. 워커의 캐시 버전은 `ab731103d15f0d91217610b86776e27d0ed32f37f78cb6bc69f6c1c1e7880636`이다. 다음 명령으로 계산한 음원 목록의 SHA-256은 `8478a78217594970cf8ba50d6a1991b4c1649214c205a895a5b4b0df8a40ce33`이다.

```sh
git ls-files 'public/audio/*.mp3' 'public/audio/*.wav' 'public/sound/*.mp3' | xargs shasum -a 256 | shasum -a 256
```

## 재현

`npm test`, `npm run build`, `npm run verify:offline` 순으로 실행한다. 마지막 명령은 A와 제목을 바꿔 다시 빌드한 B를 같은 주소에서 교체한다. 음원별 SHA-256, 화면별 검사 결과와 스크린샷은 `.cache/offline/`에 남는다.

기존 터치 재생 검사는 `npm run preview -- --port 5196 --strictPort`를 실행한 뒤 다른 터미널에서 진행한다.

```sh
INK_OFFLINE=1 ALL_ACTS=1 npm run verify:cinematics
INK_OFFLINE=1 npm run verify:trials
INK_OFFLINE=1 INK_EVIDENCE=.cache/offline-weapons node --import tsx scripts/weapon-live.mjs
INK_OFFLINE=1 INK_EVIDENCE=.cache/offline-campaign npm run verify:campaign
INK_OFFLINE=1 INK_EVIDENCE=.cache/offline-release node scripts/release-live.mjs
```

Chrome은 매니페스트의 상대 ID `./`를 출처 루트로 해석했다. `id`를 `/ink-rivals/`로 지정한 뒤 설치 가능 여부와 오프라인 업데이트를 두 번 검증했다.

실제 휴대폰, iOS Safari, 홈 화면 설치 완료, 운영 Pages와 장기간 사용 중의 저장소 정리는 확인하지 않았다. 상점은 기존 모의 구매만 지원한다.

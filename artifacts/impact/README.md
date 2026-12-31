# INK RIVALS 타격감 비교

기준은 공개판 `1253436`이다. 같은 전투에서 소리와 그림의 차이를 확인하려면 아래 강공격 두 장과 WAV의 두 번째 소리를 비교하면 된다. 두 화면 모두 강 버튼을 누른 뒤 23틱째이며 적 체력은 69다.

| 기존 | 개선 |
|---|---|
| ![강공격 기존](before/heavy.png) | ![강공격 개선](after/heavy.png) |

발이 닿기 전에 무게를 싣고 적중할 때 발끝에 흰 중심이 맺힌다. 검은 쐐기와 금빛 원호는 타격 방향으로 퍼지고 상대 상체가 꺾인다. [첫 시안](review/heavy.png)에서는 큰 섬광이 얼굴을 가려 중심을 줄이고 긴 선을 인물 뒤에 그렸다. 배경과 두 사람을 한 번에 밀어 카메라 반동을 주되 조작부와 체력 막대는 고정했다.

## 소리 비교

[기존 WAV](audio/before.wav) · [개선 WAV](audio/after.wav) · [기존 측정값](audio/before.json) · [개선 측정값](audio/after.json)

각 파일에 **잽 → 강공격 → 가드 → 튕기기 → 던지기 → 지면 충돌 → 벽 충돌 → 묵영 필살 → 공중 초필살 → K.O.** 순서로 420ms씩 담았다. Chrome의 OfflineAudioContext에서 실제 합성 코드를 실행했다. 48kHz, 모노, 16비트 PCM이며 소리별로 크기를 맞추지 않았다. 두 파일의 10개 구간에서 PCM 피크와 합성 결과의 차이가 0.00003 미만임을 검사했다.

![같은 시간과 진폭 축으로 그린 네 타격음](audio/waveform.svg)

| 강공격 측정 항목 | 기존 | 개선 |
|---|---:|---:|
| 최대 절대 진폭 | 0.61478 | 0.62810 |
| 첫 12ms RMS | 0.25372 | 0.28638 |
| 12~90ms RMS | 0.09327 | 0.17067 |
| 저역 RMS, 150Hz 이하 | 0.07389 | 0.10639 |
| 중역 RMS, 220~4,000Hz | 0.04194 | 0.07435 |
| 고역 RMS, 4,000Hz 이상 | 0.01327 | 0.03663 |
| 최초 진폭 0.002 초과 | 0.15ms | 6.02ms |

소리의 첫머리와 몸통은 신호 시작부터, 주파수별 RMS는 요청 시점부터 150ms 동안 별도 필터로 측정했다. RMS는 구간 내 신호의 세기다. 강공격 피크가 약 2% 커지는 동안 중역 RMS는 1.77배가 됐다. 개선판의 12~90ms RMS는 잽 0.061, 두 번째 주먹 0.111, 강공격 0.171로 나뉜다.

- **기존** 발진기와 필터를 거친 잡음이 개별 출력에 연결됐다. **개선** 첫 파열음, 중역의 타격음, 아래로 떨어지는 저음과 기술별 잔향에 서로 다른 시간 곡선을 줬다. 가드는 짧고 둔하게 닫히며 튕기기에는 금속성 두 음이 남는다. 벽에는 갈라지는 소리가 이어지고 지면에는 낮은 충격과 흙이 흩어지는 소리가 난다.
- 짧은 소리 최대 8개와 충전음 한 개를 공통 컴프레서 → 감쇠 → 소프트 리미터에 연결한다. 8개가 이미 재생 중이면 새 짧은 소리는 생략한다. 컴프레서 때문에 신호가 약 5.9ms 늦게 시작한다. 터치와 기기 출력 지연은 이 측정에 포함되지 않는다.
- 개선판의 합성 시험 28건 모두 절대 진폭 1 이상인 샘플이 없었다. 고공 연계 시점에 맞춘 합성의 피크는 0.65135였다. 별도 과부하 시험에서 44ms 안에 36개를 요청하자 피크는 9.83642에서 0.81040으로, 절대 진폭 1 이상인 샘플은 2,498개에서 0개로 줄었다. 이 과부하는 평소 플레이를 재현한 수치가 아니다.
- 충전음과 필살음을 동시에 내다 음소거하거나 중단하면 28ms 뒤부터 잔여 RMS가 0이었다. 실제 브라우저에서도 음소거 중 피크 0, 재활성화 후 충전 피크 0.0684, 일시 정지 뒤 피크 0을 확인했다. 외부 음원과 음악은 쓰지 않았다.

## 같은 틱의 전투 화면

Chrome 159.0.8154.113 모바일 에뮬레이션에서 568×320, DPR 2로 촬영했다. 게임의 연습 메뉴로 들어가 터치를 보내고 브라우저 시계를 제어했다. [기존 기록](before/frames.json)과 [개선 기록](after/frames.json)의 18개 시점 모두 양쪽 체력, 자세, 연계, 구역, 전투 상태와 안내가 일치했다. 아래 표에는 위 강공격을 제외한 17쌍을 담았다.

| 장면과 틱 | 기존 | 개선 |
|---|---|---|
| 잽 · 9 | ![잽 기존](before/jab.png) | ![잽 개선](after/jab.png) |
| 두 번째 주먹 · 22 | ![두 번째 주먹 기존](before/body.png) | ![두 번째 주먹 개선](after/body.png) |
| 강공격 준비 · 17 | ![강공격 준비 기존](before/windup.png) | ![강공격 준비 개선](after/windup.png) |
| 반동 · 31 | ![반동 기존](before/recoil.png) | ![반동 개선](after/recoil.png) |
| 가드 · 56 | ![가드 기존](before/guard.png) | ![가드 개선](after/guard.png) |
| 튕기기 · 57 | ![튕기기 기존](before/parry.png) | ![튕기기 개선](after/parry.png) |
| 반격 · 46 | ![반격 기존](before/counter.png) | ![반격 개선](after/counter.png) |
| 던지기 · 41 | ![던지기 기존](before/throw.png) | ![던지기 개선](after/throw.png) |
| 필살기 · 19 | ![필살기 기존](before/super.png) | ![필살기 개선](after/super.png) |
| 띄우기 · 15 | ![띄우기 기존](before/launch.png) | ![띄우기 개선](after/launch.png) |
| 공중 밀어내기 · 75 | ![공중 밀어내기 기존](before/eject.png) | ![공중 밀어내기 개선](after/eject.png) |
| 벽 충돌 · 91 | ![벽 충돌 기존](before/wall.png) | ![벽 충돌 개선](after/wall.png) |
| 벽 돌파 · 109 | ![벽 돌파 기존](before/breach.png) | ![벽 돌파 개선](after/breach.png) |
| 공중 초필살 · 78 | ![공중 초필살 기존](before/nova.png) | ![공중 초필살 개선](after/nova.png) |
| 지면 충돌 · 98 | ![지면 충돌 기존](before/slam.png) | ![지면 충돌 개선](after/slam.png) |
| 마무리 · 245 | ![마무리 기존](before/ko.png) | ![마무리 개선](after/ko.png) |
| 동작 줄이기 · 23 | ![동작 줄이기 기존](before/reduced.png) | ![동작 줄이기 개선](after/reduced.png) |

다섯 격투가의 필살기 화면도 남겼다. [묵영 · 흑류 돌진](play/dojo/ultimate-ink.png) / [비연 · 섬광 삼연권](play/dojo/ultimate-swift.png) / [석갑 · 철벽 분쇄](play/dojo/ultimate-titan.png) / [장우 · 관통 일섬](play/dojo/ultimate-reed.png) / [하늘 · 낙하 비상격](play/dojo/ultimate-kite.png)

## 브라우저와 회귀 검사

프로덕션 빌드를 로컬 `/ink-rivals/`에서 열었다. 별도 Chrome 프로필로 테스트했고 기존 사용자 저장은 건드리지 않았다. [기존 런타임](before/runtime.json)과 [개선 런타임](after/runtime.json)은 844×390에서 좌우 59px, 하단 21px 안전 영역을 가정해 측정했다. 실시간 측정 중 화면 캡처를 하지 않았다.

| 장면 | 기존 표본 수 · 중앙값 · 95백분위 | 개선 표본 수 · 중앙값 · 95백분위 |
|---|---|---|
| 가드와 필살 | 213 · 16.7ms · 16.7ms | 213 · 16.7ms · 16.8ms |
| 고공 추격부터 벽 너머까지 | 150 · 16.7ms · 16.8ms | 149 · 16.7ms · 16.7ms |

두 구간 모두 최대 프레임 간격은 16.8ms였다. 첫 구간에서 출력으로 연결한 횟수는 10회에서 1회로 줄었고 분석기의 관측 피크는 0.621에서 0.640으로 바뀌었다. [콘솔 오류도 검사한 추가 실행](after/recheck.json)에서 두 구간 모두 95백분위가 16.8ms였다. 실제 GPU 그리기 시간이나 휴대폰의 지속 성능은 이 수치로 판단할 수 없다.

- [실시간 전투](play/live.json)에서 승패, 재도전, 장비와 재접속을 확인했다. [두 조작 방식](play/dojo/live.json)에서 하단 3타, 공중 6타, [방향 패드 8타](play/dojo/dpad-eight.png), [조이스틱 8타](play/dojo/joystick-eight.png), 막힘, 잡기 성공·실패·풀기와 기술 재사용을 확인했다. [공중 제어](play/live-air.json)와 [충전·고공전·벽·K.O.](play/sky/live.json)도 실시간 터치로 진행했다.
- [새 프로필](play/dojo/completion.json)로 시계와 초기 난수를 고정하고 실제 버튼에 터치를 보냈다. 4챕터, 미션 36개, 격투가 5명, 장착기 12개와 재접속을 검증했다. 기록된 신뢰 이벤트 4,776개 중 복수 터치 이벤트가 329개다. [무구매 캠페인 재검증](play/campaign-replay.json)에서 각 승리 시 남은 체력은 51, 45, 80, 7이었다.
- [작은 화면과 기존 v1 저장·모의 구매](play/mobile-report.json), [스틱 배치](play/sizes/report.json), [터치 기록](play/touch-events.json)을 확인했다. 가로 568×320, 667×375, 844×390, 932×430과 세로 320×568, 390×844를 사용했다.
- 타입 검사, 단위 테스트 143개와 프로덕션 빌드가 통과했다. 런타임 재검사와 18개 시점 재촬영에서 콘솔 오류, 페이지 예외, HTTP 실패와 외부 요청이 검출되지 않았다. 실기기, 모바일 Safari, 스피커·이어폰 청취, 장시간 발열은 확인하지 못했다. WAV와 파형은 기계적으로 검증했다.

## 참고한 원리

[Mariel Cartwright의 GDC 발표](https://media.gdcvault.com/GDC2014/Presentations/Cartwright_Muriel_Animation_Bootcamp_Fluid.pdf)의 준비 자세와 실루엣, 순간 자세를 오래 보이는 기법과 [Arc System Works 인터뷰](https://www.unrealengine.com/developer-interviews/how-guilty-gear--strive--hits-an-ultra-combo-with-groundbreaking-visuals-and-gameplay?lang=en-US)의 동작에 맞춘 장면 설계를 참고했다. 이 게임에서는 타격 순간에만 짧게 선을 붙들고 입력 시간을 그대로 뒀다. 사용자가 제시한 [사쿠라이의 영상](https://www.youtube.com/watch?v=OdVkEOzdCPw)은 제목만 확인했으며 세부 수치를 인용하지 않았다.

[Capcom의 격투 음향 안내](https://blog.playstation.com/2023/04/20/street-fighter-6-showcase-new-gameplay-details-future-fighters-revealed-and-demo-launched/)에서 소리로 전투 정보를 구분하는 원리와 [전투 개발자 해설](https://blog.playstation.com/2022/10/04/game-developers-explain-what-makes-god-of-war-2018s-combat-tick/)에서 저역 충격과 높은 공격음의 역할을 참고했다. 여기서는 튕기기와 가드의 소리를 구별하고 약·강에 따라 저음이 남는 시간을 바꿨다. 수치, 그림, 합성 코드는 이 프로젝트에서 직접 만들었다.

## 재현

Node.js 24와 Chrome이 있는 환경에서 다음 순서로 진행한다. 프리뷰는 별도 터미널에서 유지한다.

```sh
npm run typecheck
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 5197 --strictPort
```

```sh
export BASE_URL=http://127.0.0.1:5197/ink-rivals/
export INK_EVIDENCE=.cache/impact-play
node --import tsx scripts/impact.mjs after
node scripts/impact-audio.mjs before
node scripts/impact-audio.mjs after
node scripts/runtime.mjs
npm run verify:live
npm run verify:air
npm run verify:sky
npm run verify:mobile
npm run verify:joystick
npm run verify:campaign
node scripts/dojo-live.mjs
node --import tsx scripts/dojo.mjs
```

화면 비교는 저장된 기준 기록을 읽어 `after/`를 갱신한다. `impact.mjs before`는 반드시 기존 빌드가 열려 있을 때만 쓴다. 소리 비교는 Git에 있는 `1253436:src/sound.ts`와 현재 파일을 읽어 `audio/`를 갱신한다. 나머지 재실행 결과는 위 환경 변수의 경로에 쓴다.

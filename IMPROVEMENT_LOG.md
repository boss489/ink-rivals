# INK RIVALS 검증 및 개선 기록

## 2026년 12월 30일 · 1253436 기반 타격감 개선

- 기존 빌드에서 가드와 튕기기의 인상이 비슷하고 타격 중심이 손발에서 벗어나는 장면을 확인했다. 효과 위치를 관절 자세에서 읽고, 타격 방향에 맞춰 피격 자세와 카메라가 반응하게 했다. 첫 시안은 강공격과 필살기가 얼굴을 가려 앞쪽 섬광을 줄이고 긴 선을 뒤로 보냈다. 다시 촬영한 18개 시점에서 체력, 자세, 전장, 연계와 안내 문구가 기존 기록과 일치했다.
- 기존 음원은 발진기와 잡음이 비슷한 시간에 사라졌다. 타격 첫머리와 몸통, 저음, 여운에 각각 다른 길이와 음색을 주고 출력을 한 곳에서 제한했다. 헛침 신호와 WAV 순서도 점검했다. 강공격의 중역 RMS가 0.04194에서 0.07435로 바뀌었다. 컴프레서를 거치며 오프라인 신호 시작이 약 5.9ms 늦어졌다.
- 단위 143개, 타입 검사, 빌드 통과. Chrome 모바일 터치로 두 조작 방식의 8타, 고공전과 벽 돌파, 잡기, 음소거와 충전 중 일시 정지를 확인했다. 고정 시계로 새 프로필의 4챕터와 미션 36개를 완료하고 5인 필살기와 12개 장착기를 재검증했다. 기존 v1 프로필, 모의 구매와 재접속도 확인했다.
- [화면 18쌍, WAV와 파형, 측정 한계 및 재현 방법](artifacts/impact/README.md). 실물 휴대폰과 사람의 청취 평가는 진행하지 않았다.

## 2026년 12월 30일 · 5064bf8 기반 고공전과 벽 돌파

[조작법](README.md#고공-콤보를-처음-해-본다면) · [설계 근거와 수치](GAME-DESIGN.md) · [신규 실시간 검증](scripts/skybreak.mjs) · [고정 시점 재생](scripts/sky-frames.mjs)

### 플레이와 수정 과정

1. 변경 전 Chrome에서 [공중 4타](artifacts/skybreak/before/live-combo.png)와 [지상 필살 반격](artifacts/skybreak/before/moves/special.png)을 재생했다. 단풍의 체력은 각각 86에서 43, 49로 줄었다. 기존 추격은 일반 점프 높이에서 끝났다. 기가 부족하면 버튼으로 잔량만 확인할 수 있었다. [이전 입력 기록](artifacts/skybreak/before/live-air.json)
2. 기존 ↑약 동작을 유지하고 ↑기술로 시작하는 분기를 추가했다. 상승 타격이 닿기 직전에 약을 누르면 입력이 사라지는 경우를 고쳤다. 가까운 상대를 추격할 때 처음에 뒤로 밀리던 움직임도 수정했다. 눌러 둔 필살 버튼은 충전이 끝나도 공격을 저절로 내지 않는다.
3. 첫 실시간 재생에서 [벽에 닿은 상대의 머리](artifacts/skybreak/review/first-split.png)가 잡기 버튼과 포개졌다. 공중에서 옆으로 날아가는 순간부터 눕는 자세의 폭을 반영했다. 벽의 넓은 면도 낮은 난간과 좁은 기둥으로 나눴다. [수정한 충돌 화면](artifacts/skybreak/regression/sky/568-wall.png)과 [돌파 직후](artifacts/skybreak/regression/sky/568-crossing.png)에서 두 인물과 버튼 간격을 확인했다. 서로 다른 좌우 벽을 함께 그려 화면 중심을 지날 때 벽이 바뀌는 현상도 없앴다.
4. 충전 중 양손 사이의 빛을 게이지에 맞춰 키우고 [연습장](artifacts/skybreak/regression/dojo/568-drills.png)에 기 0 훈련과 벽 근접 훈련을 추가했다. 첫 검사에서는 반격 피해를 정지 상대에게 기대했다. 기본 필살의 피해 31과 반격 37을 구분하고, 정지 상대의 남은 체력 55를 기준으로 재검증했다. [조작법](artifacts/skybreak/regression/dojo/568-guide.png) · [충전](artifacts/skybreak/regression/sky/joystick-charge.png) · [완충](artifacts/skybreak/regression/sky/dpad-ready.png)

### 최종 검사

- Node.js 24에서 `npm run typecheck`, `npm test`, `npm run build` 통과. 기존 117개와 [충전·공중전 15개](tests/sky.test.ts), [벽 충돌 6개](tests/boundary.test.ts)를 합쳐 138개가 통과했다. 양쪽 벽, 다단 공격의 마지막 타격, 사거리, 가드 파괴, 피격과 잡기, 늦은 입력, 착지 후 무적, 전환 도중 이동과 재사용 시간, KO 때 중복 판정을 검사했다.
- Chrome 159.0.8154.113 모바일 에뮬레이션에서 로컬 프로덕션 주소 `http://127.0.0.1:5196/ink-rivals/`를 열었다. `verify:sky`, `verify:mobile`, `verify:joystick`, `verify:air`, `verify:live`, `verify:campaign`, `verify:review`와 `verify:dojo`를 구성하는 세 스크립트가 통과했다. 개인 브라우저 프로필과 저장소를 사용하지 않았다.
- [실시간 터치](artifacts/skybreak/regression/sky/live.json)는 방향 패드 568×320, 조이스틱 844×390에서 진행했다. 두 입력 방식에서 각각 338개와 350개의 브라우저 신뢰 이벤트를 기록했다. 짧은 탭, 충전 중 취소·가드·정지·회전, 재시작, 완충 후 손을 떼고 다시 탭해 기 100 → 0, 가드와 헛침을 확인했다. 고공 4타 후 상대의 남은 체력은 강 44, 벽차기 45, 초필살 29였다. 세 곳의 새 구역에서 전투가 이어졌고 충돌과 이동에 추가 피해가 없었다.
- [고정 시점 32건](artifacts/skybreak/regression/sky/frames.json)은 568×320, 844×390과 동작 줄이기를 켠 667×375, 932×430에서 검사했다. 매번 59틱 장타 → 75틱 벽차기 → 97틱 균열 → 116틱 이동 → 152틱 정원을 비교했다. 재시작 후 78틱 초필살, 102틱 착지, 다음 공중 4타로 253틱 KO 및 승리까지 확인했다. [공중 장타](artifacts/skybreak/regression/sky/844-palm.png) · [초필살](artifacts/skybreak/regression/sky/844-nova.png) · [균열](artifacts/skybreak/regression/sky/844-floor.png) · [동작 줄이기](artifacts/skybreak/regression/sky/667-wall.png)
- [실시간 기존 연계](artifacts/skybreak/regression/dojo/live.json)는 두 입력 방식 모두 하단 3타, 공중 6타, 착지 8타 후 상대 체력 53, 31, 23이었다. 잡기 성공·풀기·실패, 기술 A와 B, 재사용 제한과 장착 교체도 확인했다. [첫 승리·다시 불러오기·패배·재경기](artifacts/skybreak/regression/touch-events.json)는 브라우저 기본 시간에서 검사했다.
- [무구매 4챕터](artifacts/skybreak/regression/campaign-replay.json)와 [미션 36개](artifacts/skybreak/regression/dojo/completion.json)는 새 프로필에서 시계와 난수 시드를 고정해 실제 터치로 재생했다. 네 승리 때 플레이어 체력은 51, 45, 80, 7로 시뮬레이션과 일치했다. 5인의 고유기·잡기·필살기와 12개 장착기가 모두 적중했다. 게임 내 재화로 나머지 기술 10개를 구입한 뒤 1,655코인, 80결정, 모의 영수증 0건을 포함해 새로고침 전후 프로필이 같았다.
- [레이아웃 66건](artifacts/skybreak/regression/dojo/layout.json)과 [모바일 회귀](artifacts/skybreak/regression/mobile-report.json)에서 작은 화면, 가상 안전 영역, DPR 제한, 320×568과 390×844 세로 회전 안내, 이전 v1 저장과 조작 설정, 모의 구매 취소·실패·성공·중복 방지를 확인했다.
- [실행 간격 측정](artifacts/skybreak/regression/runtime.json)은 844×390에 좌우 59px, 아래 21px 여백을 적용했다. 일반 대련 213개와 고공 추격부터 장벽 돌파까지 151개의 애니메이션 프레임 간격은 각각 중앙값 16.7ms, 95백분위 16.7ms, 최대 16.8ms였다. 지상 강공격으로 벽을 깨는 도중 900ms 일시정지해도 이동을 재개한 뒤 상대의 체력은 69로 유지됐다. Web Audio 출력 신호와 음소거 후 출력 연결이 추가되지 않는 것도 확인했다.

실제 휴대폰의 터치 지연, 발열, 장시간 성능과 스피커 음질은 측정하지 않았다. 검사 범위는 로컬 빌드까지다. 저장 키와 버전, GitHub Pages 경로와 워크플로를 유지했다. 원격 푸시, PR, 배포는 진행하지 않았다.

## 2026년 12월 30일 · c1f05eb 기반 격투가와 미션 도장

[조작법](README.md) · [참고한 공식 자료와 설계 판단](GAME-DESIGN.md) · [검사 스크립트](scripts/dojo.mjs)

### 플레이하면서 바꾼 부분

1. 수정 전 568×320 Chrome에서 상대 체력이 86에서 급강하 한 번에 64, [기본 공중 4타](artifacts/dojo/before/live-combo.png)에 41이 됐다. [이전 입력 기록](artifacts/dojo/before/live-air.json)과 전투 코드를 함께 확인했다. 낮은 자세에서는 쓸기 뒤 선택지가 적었고, 점프 뒤 첫 타격으로 공중 공격이 끝났다. 가드를 굳힌 상대에게 잡기를 쓸 수도 없었다.
2. 잽과 하단을 출발점으로 삼고, 어퍼컷을 맞힌 뒤 공중에서 약을 더 누르면 착지하며 잽을 내도록 했다. 강을 누르면 바로 내리찍는다. 연계 허용 구간 끝에 누른 짧은 후속기가 맞아도 타수가 새로 세어지는 경우가 있어 경직 시간을 보완했다. 여러 타가 있는 동작은 첫 타격의 전진량을 다시 더하지 않는다. 상대가 깨어난 직후에는 잡기와 추가 타격을 제한한다.
3. 첫 화면 검토에서 [도장 설명](artifacts/dojo/pass1/568-missions.png)에 입력 순서가 빠져 [버튼 순서와 다음 동작](artifacts/dojo/regression/dojo/568-missions.png)을 따로 표시했다. 작은 화면에서 던져진 상대의 머리가 잡기 버튼 뒤로 들어가 카메라 여백과 다운 동작을 고쳤다. [잡기 도중](artifacts/dojo/regression/dojo/shoulder.png)과 [바닥에 닿은 순간](artifacts/dojo/regression/dojo/throw.png)을 다시 확인했다.
4. 풀 수 있는 15틱과 버튼 강조 시간을 맞추고 늦은 입력을 구별했다. 낙성각이 끝나도 약으로 이어 가라고 하던 안내는 [특수기별 피드백](artifacts/dojo/regression/dojo/joystick-meteor.png)으로 바꿨다. 코인·결정 구매와 모의 상품 구매의 버튼 식별자가 겹치던 문제도 수정했다.
5. 재생 검증 중 빌드와 전투 코드가 달라 체력이 일치하지 않아 다시 빌드했다. 이후에도 철벽전과 묵영 미션이 기록보다 먼저 끝났다. 16ms씩 누적한 시간과 한꺼번에 뺀 시간의 소수점 오차 때문에 일부 입력이 한 틱 빨랐다. [재생기](scripts/chapters.mjs)도 브라우저처럼 매 프레임 시간을 누적하도록 바꾸고, 결과가 뜨면 남은 입력을 메뉴로 보내지 않게 했다. 최종 재생에서 36개 미션 모두 기록 길이와 양쪽 체력이 일치했다.

### 확인한 결과

로컬 프로덕션 빌드를 Chrome 159 모바일 에뮬레이션에서 열었다. 미리보기는 127.0.0.1의 5193 포트와 /ink-rivals/ 경로를 사용했다. 모든 브라우저 검사는 독립 임시 프로필로 실행했다.

| 검사 | 관찰한 결과 |
|---|---|
| npm test / npm run typecheck / npm run build | [117개 통과](artifacts/dojo/tests.txt), 실패·건너뜀 0개. 타입 검사와 프로덕션 빌드 통과 |
| [실시간 도장](artifacts/dojo/regression/dojo/live.json) | 568×320 방향 패드와 844×390 조이스틱에서 하단 3타 후 상대 체력 53, 공중 6타 후 31, 착지 8타 후 23. 각각 체력 86에서 시작했다. 가드에는 잽 피해 0, 잡기 성공 시 16. 멀리서 잡기 실패, 잡혔을 때 가드만 하면 체력 90, 잡기 풀기 성공 시 100 |
| [캠페인](artifacts/dojo/regression/campaign-replay.json) | 새 프로필·맨손·기본 패시브로 구매 없이 4승. 최종 체력은 차례로 51, 45, 80, 7. 첫 보상 510코인·50결정 확인. [보스 반격](artifacts/dojo/regression/boss-parry.png)과 [최종 승리](artifacts/dojo/regression/clear-4.png) |
| [실시간 첫 경기](artifacts/dojo/regression/touch-events.json) | 방향 패드와 [조이스틱](artifacts/dojo/regression/live.json) 모두 승리. 장비 구매와 새로고침 복원, 무입력 패배·재경기 확인 |
| [도장 전수 재생](artifacts/dojo/regression/dojo/completion.json) | 고정 시계와 시드 1로 실제 터치 대상에 입력. 브라우저가 기록한 포인터·터치 이벤트 4,760건의 isTrusted를 확인했다. 캠페인 4승 뒤 36개 미션 달성. [첫 보상](artifacts/dojo/regression/dojo/reward.png)과 같은 미션 재도전 시 중복 지급 없음, [실패 결과](artifacts/dojo/regression/dojo/failed.png) 확인. 5명의 고유기·잡기·필살기, 장착기 12종 적중. 모의 영수증 0개, 전 기술 구매 후 1,655코인·80결정. 해제 및 B 배치 후 재시작해 [36개 완료](artifacts/dojo/regression/dojo/all.png)와 저장값 확인 |
| [화면 검사](artifacts/dojo/regression/dojo/layout.json) | 새 메뉴·조작부 66개 화면 상태. 가로 568×320, 667×375, 844×390, 932×430. 가상 안전 영역 좌우 34 또는 59px, 하단 21px. [최소 폭에서의 연계 안내](artifacts/dojo/regression/dojo/568-safe-mission.png)와 [조작부](artifacts/dojo/regression/dojo/568-safe-fight.png) 확인 |
| [저장과 모바일 회귀](artifacts/dojo/regression/mobile-report.json) | 세로 320×568, 390×844 회전 안내와 복귀, DPR 상한 2, 멀티터치·취소·앱 전환, 기존 v1 보유품·패시브·재화·챕터·영수증·조작 설정, 모의 구매 취소·실패·성공·중복 확인 |
| [실행 중 측정](artifacts/dojo/regression/runtime.json) | 844×390에서 화면 갱신 간격 213회 표본, 중앙값 16.7ms와 95백분위 16.8ms. 합성 효과음 출력 신호 확인, 음소거 후 새 오디오 연결 0개 |

### 전투 밸런스와 범위

같은 입력 간격과 반응 지연을 조합한 시드 시뮬레이션에서 각 전술을 챕터당 140번 실행했다. 접근 후 공격만 했을 때는 140·135·40·0승, 가드도 사용했을 때는 140·140·93·100승이었다. 다섯 격투가의 장비와 특수기 슬롯을 비운 120전에서도 격투가와 챕터의 조합 20개마다 적어도 한 번 이겼다. 이 수치는 자동화한 전술에 한정된다. 실제 초보자의 승률은 측정하지 않았다.

실제 휴대폰의 터치 지연·발열·지속 프레임·스피커 음질은 확인하지 않았다. 실제 결제와 서버 검증은 구현 범위에서 제외했다. 이번 변경은 로컬에서만 검증했다.

## 2026년 12월 29일 · 482b28e 기반 가상 조이스틱

홈의 **설정 → 왼손 조작**에서 방향 패드와 조이스틱을 선택한다. 선택한 버튼과 사용법이 즉시 바뀌고, 경기 시작 시 배치가 고정된다. 이전 v1과 새 프로필의 기본은 방향 패드다. 저장 키, 보상, 장착 효과, 전투 수치와 오른손 버튼은 유지했다.

### 구현과 화면 검토

1. 기존 방향 패드와 같은 자리에 원형 베이스를 놓았다. 처음 누른 손가락 하나가 스틱을 움직이고 다른 손가락은 기존 가드와 공격 입력을 사용한다. 스틱 반경의 24%를 벗어나면 방향을 인식하고 16% 안쪽에서 중립으로 돌아온다. 위쪽 입력에는 별도 최소 높이를 두고 방향에 진입하고 나오는 각도를 달리해 얕은 드래그에서 점프가 나가는 것을 줄였다. 노브 중심의 최대 이동량은 베이스 반경의 55%다.
2. [첫 화면](artifacts/joystick/pass1/jump.png)에서 노브가 원 가장자리의 방향 표시를 가렸다. [수정 후](artifacts/joystick/jump.png)에는 노브에도 인식한 방향을 그린다. ↘ → ↓ → ↘ 한 번의 드래그에서 회피가 잘못 나가는 현상도 재현했다. 중앙 복귀 또는 손을 뗀 다음에만 다시 좌우 탭을 인정한다. 한 틱 사이에 끝나는 짧은 대각선 입력은 점프 방향만 기록하고 이동을 누른 상태로 남기지 않는다.
3. 568×320에 좌우 34px, 하단 21px의 가상 안전 영역을 적용하자 [코치 안내와 약 버튼](artifacts/joystick/pass1/safe.png)의 사각 경계가 약 2.5px 겹쳤다. 두 조작부 사이의 폭에 따라 안내 위치와 줄바꿈을 바꿨다. [같은 조건에서 다시 촬영](artifacts/joystick/sizes/568x320-safe.png)해 왼쪽 6.0px, 오른쪽 6.05px의 간격을 확인했다.

### 실행과 증거

Chrome 159.0.8154.113의 Playwright 모바일 에뮬레이션에서 로컬 프로덕션 `/ink-rivals/`로 접속했다. 개인 정보가 없는 임시 프로필만 사용했다. [단위 테스트 55개](artifacts/joystick/unit.txt), `npm run typecheck`, [프로덕션 빌드](artifacts/joystick/build.txt)를 통과했다.

| 검사 | 관찰한 결과 |
|---|---|
| [실시간 조이스틱](artifacts/joystick/live.json) | 568×320에서 8방향과 중앙, 얕은 상향 이동, 바깥으로 드래그, [하단 가드](artifacts/joystick/guard.png), 세 번째 접점, 개별 해제, 전체 취소를 확인했다. 포커스 이탈과 문서 숨김은 이벤트로 모사했다. 중단·재시작 후 이전 손가락을 옮겨도 입력이 되살아나지 않았다. |
| 실시간 전투 | [전진 두 번 탭으로 회피](artifacts/joystick/dodge.png)하고 이동 중 ↗로 뛰어 [급강하](artifacts/joystick/dive.png)를 맞혔다. 상대 체력은 86 → 64, 플레이어는 100을 유지했다. 스틱을 유지한 채 [캠페인 첫 승리](artifacts/joystick/stick-victory.png) 후 입력이 풀리고 90코인을 받았다. [방향 패드로 전환](artifacts/joystick/dpad.png)하고 새로고침한 뒤에도 2장 진입과 코인을 확인했다. |
| [조이스틱 32개 화면 상태](artifacts/joystick/sizes/report.json) | 568×320, 667×375, 844×390, 932×430에서 선택 전후, 조작법, 중립, 앉기, 회전 후 정지, 재개, 안전 영역을 확인했다. 스틱 지름은 순서대로 약 145, 169, 176, 194 CSS px다. 작은 두 화면은 좌우 34px, 큰 두 화면은 59px, 하단은 모두 21px를 모사했다. |
| [모바일 회귀 58개 화면 상태](artifacts/joystick/mobile-report.json) | 320×568, 390×844 세로 안내와 가로 네 크기, 회전, DPR, 기존 방향 패드, 모의 구매 취소·실패·성공·중복을 확인했다. 기존 v1에서 [방향 패드](artifacts/joystick/v1-boss.png)로 열고 첫 변경으로 [조이스틱](artifacts/joystick/v1-joystick.png)을 선택해도 진행·재화·장비·기술·스킨·영수증이 보존됐다. 기술 슬롯이 없던 초기 v1도 검사했다. |
| 기존 전투 회귀 | 방향 패드로 [실시간 첫 승리](artifacts/joystick/victory.png), 장비 구매와 재로딩, 패배와 재경기, [실시간 공중 4타](artifacts/joystick/live-combo.png)를 확인했다. [고정 시계 터치 재생](artifacts/joystick/campaign-replay.json)에서는 새 프로필로 장비와 구매 없이 네 챕터를 이기고 510코인과 결정 50개를 받았다. |

실물 휴대폰의 손맛과 운영체제 제스처 간섭, iOS Safari 동작, 장시간 발열과 성능은 미검증이다. 로컬 검증에 한정했고 커밋, 푸시, 배포를 실행하지 않았다. 이전 캡처와 기록은 아래에 보존했다.

---

## 2026년 12월 29일 · 94c2306에서 시작한 점프와 앉기 개편

macOS의 Chrome 159.0.8154.113을 Playwright로 실행했다. 프로덕션 빌드를 로컬 `/ink-rivals/`에서 열어 홈부터 터치했다. 기존 자료는 그대로 두고 이번 증거를 [artifacts/air](artifacts/air/)에 모았다. 테스트마다 별도 브라우저 프로필을 사용했다.

### 변경 전 플레이

844×390, DPR 3에서 실제 시간으로 첫 대결에 승리했다. 남은 체력은 74였다. 강철 붕대를 장착하고 새로고침한 뒤 패배와 재시작도 확인했다. [입력 기록](artifacts/air/before/touch-events.json) · [첫 타격](artifacts/air/before/first-hit-live.png) · [승리](artifacts/air/before/victory.png)

기존 `Match`는 가로 간격과 프레임으로 적중을 정했고, 방향 두 개와 손가락마다 하나의 행동을 받았다. 기존 60Hz 시뮬레이션과 공격별 준비·활성·회복, 관절 렌더러, 입력 예약과 장착 효과를 유지했다. 오른손 버튼 수를 유지하면서 왼손 방향, 상대 높이, 공격 타점에 따라 선택이 달라지도록 했다.

### 반복 검토와 수정

1. **작은 화면과 점프 구도**. 새 방향 패드에서 568×320의 → 버튼이 묵영의 뒷발을 덮었다. 전투 시작과 회전 때 패드 경계를 읽어 시야를 맞추고, 높이와 두 사람의 간격에 따라 배율을 제한했다. 같은 시점의 [기존 화면](artifacts/air/before/base-568-duel.png) · [첫 구현](artifacts/air/after/pass1-568-duel.png) · [수정 결과](artifacts/air/after/after-568-duel.png)에서 확인할 수 있다.
2. **타격 순간과 가독성**. [기존 후려차기](artifacts/air/before/base-568-hit.png)와 [새 후려차기](artifacts/air/after/after-568-hit.png)를 대결 시작 터치 후 같은 2,688ms에 촬영했다. 필살기의 긴 파편이 상대 얼굴까지 덮여 바깥 파동과 긴 파편을 인물 뒤로 옮기고 접점의 흰 섬광을 줄였다. [초기 필살기](artifacts/air/after/pass1/special.png) · [집중](artifacts/air/after/moves/special-charge.png) · [돌진](artifacts/air/after/moves/special-rush.png) · [타격](artifacts/air/after/moves/special.png) · [잔파](artifacts/air/after/moves/special-wave.png) · [보스전 마지막 일격](artifacts/air/after/finish-4.png)
3. **반복 공격과 사거리**. 초기에 쓸기와 급강하만 반복하는 전략이 강했다. 같은 시작 기술을 읽고 해당 높이를 막거나 튕기도록 바꿨다. 실시간 연계에서는 첫 두 주먹만 맞고 어퍼컷이 빗나간 경우가 있었다. 시작 지점에서 34틱 전진하면 간격 약 109로 사거리 106인 어퍼컷은 빗나갔고 35틱 전진하면 맞았다. [단위 테스트](tests/combat.test.ts)로 두 경우를 고정했다. 접근 시간을 595ms로 맞추고 표시된 체력을 보고 다음 공격을 넣었을 때 세 차례 연속 4타가 들어갔다.

### 실제 시간과 고정 시계 검증

| 검사 | 결과와 증거 |
|---|---|
| 568×320 실제 시간, 연습 | [앉아 막기](artifacts/air/after/live-low.png) → 두 접점 취소 → 재시작 → [오른쪽에서 ↗로 밀기](artifacts/air/after/live-jump.png) → [급강하](artifacts/air/after/live-dive.png)로 86에서 64 → 착지. 다시 시작해 [공중 4타](artifacts/air/after/live-combo.png)로 86 → 76 → 67 → 55 → 41. [마지막 실행](artifacts/air/after/live-air.json)에 양손 입력, 접점 좌표, 체력과 시간이 있다. |
| 844×390 실제 시간, 캠페인 | [첫 승리](artifacts/air/after/victory.png) 때 체력 87, 코인 90, 결정 10. 강철 붕대 해금·장착·재로딩 후 [패배](artifacts/air/after/defeat.png), 재시작 시 100 대 86. [기록](artifacts/air/after/touch-events.json)의 포인터·터치 이벤트 136개 모두 브라우저가 생성했고 두 접점 동시 입력이 있었다. |
| 고정 시계, 연습 | [빗나간 쓸기](artifacts/air/after/moves/sweep-miss.png)는 86 유지, [적중](artifacts/air/after/moves/sweep.png)은 72. 늦은 급강하는 후려차기에 끊겨 13 피해. [약 3타](artifacts/air/after/moves/spin.png) 후 상대 54, [어퍼컷](artifacts/air/after/moves/uppercut.png)에서 [공중 킥](artifacts/air/after/moves/air-combo.png)까지 4타 후 41, 필살기 반격 후 49. |
| 고정 시계, 제비 | [잽 아래로 숙여](artifacts/air/after/moves/duck-jab.png) 체력 100 유지. 공중 킥에 맞으면 59 → 47, [뒤로 회피](artifacts/air/after/moves/evade-air.png)하면 59 유지. [대공 어퍼컷](artifacts/air/after/moves/anti-air.png)으로 상대 96 → 82. 쓸기를 [서서 막으면](artifacts/air/after/moves/high-guard-loses.png) 47 → 37, [점프](artifacts/air/after/moves/jump-sweep.png) 또는 [하단 가드](artifacts/air/after/moves/block-sweep.png) 시 47 유지. |
| 고정 시계, 전 챕터 | [새 프로필로 진행한 터치 재생](artifacts/air/after/campaign-replay.json)에서 기본 장비와 기술로 4승. 남은 체력은 51, 47, 80, 7. [최종 승리](artifacts/air/after/clear-4.png) 후 510코인, 결정 50, 영수증 0건. 연환각과 서리 장착 뒤 새로고침해 370코인과 결정 0, 두 슬롯을 확인했다. |

[기술별 입력 자료](artifacts/air/after/moves/input.json)는 시계를 프레임 단위로 진행해 같은 공격에 대한 대응을 비교한 27장이다. 제비 단독 비교는 테스트 프로필에 1장 클리어 상태를 넣었다. 전 챕터 재생은 새 프로필에서 시드 1로 승리 입력을 찾아 게임 버튼을 터치했다. 두 검사 모두 게임 내부 전투 상태를 덮어쓰지 않았다. 실제 시간 플레이에서는 시계와 난수를 바꾸지 않았다.

### 회귀 범위

- [단위 테스트 47개](artifacts/air/after/unit-tests.txt), `npm run typecheck`, [프로덕션 빌드](artifacts/air/after/build.txt) 통과. 벽에 몰아넣고 어퍼컷을 반복하는 112개 조건에서 연타는 최대 2타였다. 무장비 1,120경기에서 공격 위주와 가드 추가 전략의 승수는 각 140회 중 단풍 140/140, 제비 125/126, 철벽 40/90, 적월 0/104였다. 같은 조건에 대한 전략 비교이며 사람의 승률을 뜻하지 않는다.
- [모바일 검사](artifacts/air/after/mobile-report.json)에서 320×568, 390×844 세로와 568×320, 667×375, 844×390, 932×430 가로의 58개 화면 상태를 통과했다. 가로 전투 패드 8개의 중심 터치와 취소, 최소 44 CSS px, 겹침과 잘림, DPR 상한 2, 회전·포커스 이탈·숨김 복구를 확인했다. [화면 모음](artifacts/air/after/screens/) · [568 조작 안내](artifacts/air/after/after-568-guide.png) · [보스 반격](artifacts/air/after/boss-parry.png)
- [모의 상점](artifacts/air/after/purchase.png)의 구매 취소·실패·성공과 재로딩 후 중복 거부를 확인했다. 4장 클리어, 장비·기술·외형 전량 보유, 모의 영수증 2건을 담은 별도 v1 테스트 데이터로 장착 유지, 교체, 재로딩과 [보스전 진입](artifacts/air/after/v1-boss.png)을 확인했다. 기술 슬롯이 없는 초기 v1도 검사했다. 저장 키, 상품, 재화와 보상 규칙은 그대로다.
- [실행 계측](artifacts/air/after/runtime.json)에서 844×390의 브라우저 프레임 간격 213건은 중앙값과 95백분위가 각각 16.7ms였다. 가상 안전 영역은 좌우 59px, 아래 21px로 확인했다. Web Audio 출력이 측정됐고 음소거 뒤 추가 연결은 0건이었다. 배경 음악과 외부 음원은 없다.
- 실제 iPhone·Android의 터치감, iOS Safari, 스피커 음질, 장시간 발열·성능은 미검증이다. 실행·검증 범위는 로컬 하위 경로다. 이번 변경은 커밋, 푸시, 배포하지 않았다.

---

## 초기 버전 검증 기록

2026년 12월 29일 · macOS · Node.js 24.21.0 · Chrome 159.0.8154.113 · Playwright 모바일 에뮬레이션

로컬 프로덕션 진입점은 [게임 미리보기](http://127.0.0.1:4173/ink-rivals/)다. 모바일 검사와 실시간 플레이는 새 브라우저 프로필을 사용했다. 스크린샷은 CSS 픽셀 단위로 저장했고 실제 캔버스 버퍼 크기는 별도로 기록했다.

## 1차 · 거리와 공격 선택

**관찰** — 초반 자동 대전에서 약공격만 반복하는 전략이 지나치게 강했다. 가까이에서 긴 발차기를 끝까지 펴자 발이 상대 몸을 지나갔다. 첫 상대에게 아무 입력을 하지 않으면 약 11초 만에 패배해 조작을 익힐 시간이 짧았다.

**수정** — 같은 시작 기술을 반복하면 상대가 튕겨 내거나 사거리 끝에서 강공격으로 응수한다. 가드, 기다리기, 다른 기술로 리듬을 바꿀 수 있다. 첫 상대의 공격 배율을 낮추고 쉬는 시간을 늘렸다. 발이 닿을 거리에서는 다리를 펴고, 근접하면 팔꿈치를 접거나 무릎을 쓰도록 타격 자세를 보간했다. 피격 자세는 충돌이 일어난 다음에 젖혀진다.

**재검사** — 첫 타격은 입력이 없을 때 93번째 틱에 들어온다. 가만히 있을 때 패배까지 약 17초가 걸렸다. 단위 테스트에서 활성 구간의 마지막 기회, 한 동작의 중복 피해, 히트스톱 중 예약, 거리 임곗값, 방어·회피와 보스 2단계를 확인했다.

[전투 테스트](tests/combat.test.ts)에서 네 시드, 일곱 입력 주기, 다섯 반응 지연, 두 전략과 네 상대를 조합해 장비 없이 총 1,120회 대전했다. 공격 위주 전략도 거리에 맞춰 약·강·필살기를 고른다. 가드 전략은 상대가 공격을 준비할 때 공격 입력을 멈추고 가드를 시도한다.

| 상대 | 공격 위주 승리 | 가드 추가 승리 |
|---|---:|---:|
| 단풍 | 140 / 140 | 140 / 140 |
| 제비 | 100 / 140 | 118 / 140 |
| 철벽 | 15 / 140 | 88 / 140 |
| 적월 | 0 / 140 | 127 / 140 |

공격 위주 전략에는 반응 지연 변수가 영향을 주지 않아 일부 조건이 반복된다. 표는 두 입력 전략의 회귀 비교다. 사람의 승률이나 난이도 만족도를 추정하는 자료로 쓰지 않는다.

## 2차 · 작은 화면과 두 손가락 입력

**관찰** — 568×320과 844×390에서 필살기와 강공격 원이 겹쳤다. 상점의 버튼은 글자와 배경이 모두 어두웠고, 재화 표시가 홈 캐릭터의 머리에 닿았다. 실시간 검사의 첫 시도에서는 Chrome에 손을 뗀 손가락 대신 남은 손가락의 좌표를 보내서 약공격의 새 포인터 입력이 생기지 않았다.

**수정** — 필살기를 가드 위로 옮기고 강공격의 높이를 낮췄다. 모의 구매 버튼의 배경과 상단 정렬을 수정하고 홈 로고와 인물의 크기 및 위치를 조정했다. 검사 코드에서 손가락 ID별 시작과 종료를 분리했다. 실제 게임의 터치 핸들러를 거치도록 유지했다.

**재검사** — [두 손가락을 누르는 장면](artifacts/two-thumbs.png)과 [이벤트 기록](artifacts/touch-events.json)에서 이동 중 공격이 들어가는 것을 확인했다. 마지막 실시간 실행에서 포인터·터치 이벤트 168건의 `isTrusted`가 모두 참이었고 두 접점이 동시 활성화된 `touchstart`가 39건이었다.

| 고정 화면 | 초기 | 첫 개선 | 최종 |
|---|---|---|---|
| 568 홈 | [초기](artifacts/review/before-568-home.png) | [1차](artifacts/review/pass1-568-home.png) | [최종](artifacts/review/after-568-home.png) |
| 568 대결 | [초기](artifacts/review/before-568-duel.png) | [1차](artifacts/review/pass1-568-duel.png) | [최종](artifacts/review/after-568-duel.png) |
| 844 피격 | [초기](artifacts/review/before-844-hit.png) | [1차](artifacts/review/pass1-844-hit.png) | [최종](artifacts/review/after-844-hit.png) |
| 844 상점 | [초기](artifacts/review/before-844-shop.png) | [1차](artifacts/review/pass1-844-shop.png) | [최종](artifacts/review/after-844-shop.png) |

[비교 스크립트](scripts/review.mjs)는 같은 화면 크기와 DPR 2에서 브라우저 시계를 고정한다. 홈은 폰트 준비 뒤 1,104ms, 대결과 피격은 시작 버튼 터치 뒤 각각 1,216ms, 2,688ms에 캡처한다. 각 단계마다 화면 두 크기에서 여덟 장씩 남겼다. 초기와 첫 개선의 이미지는 검토 당시 구현의 스냅샷이다.

## 3차 · 피드백과 진행

**관찰** — 근접 타격이나 파쇄격을 튕겨 낼 때 판정 문구가 눈을 가렸다. 초기 연습 안내는 시간이 지나면 사용자가 성공하지 못한 동작도 지나쳤다. 첫 빌드는 한글 가변 폰트 한 파일에 약 2.06MB를 썼다.

**수정** — 피해와 반격 문구를 머리 위에 고정하고 보스의 직전 가드 구간과 체력 절반 이하의 광폭 상태를 표시했다. 헛침, 거리, 방어, 연타에 따라 연습 안내가 달라진다. 필살기 입력이 너무 이르면 현재 기를 보여 준다. 장비 화면에 기공 반격과 연환각을 추가했으며 전투 중 조작은 늘리지 않았다. 로컬 한글 폰트는 두 굵기의 배포용 서브셋으로 바꿔 합계 약 544KB로 줄였다.

**재검사** — [반격](artifacts/strike.png), [파쇄격 예고](artifacts/boss.png), [직전 가드 성공](artifacts/boss-parry.png), [작은 화면 연습](artifacts/screens/568x320-practice.png), [기술 장착](artifacts/skill.png)을 검토했다. 고정 시점 타격 검사에서 전진 512ms 뒤 잽이 닿지 않아 피해 없음이 확인됐다. 전진을 640ms로 늘리자 같은 잽이 반격으로 적중해 상대 체력이 86에서 76으로 줄었다.

## 최종 검증

| 검사 | 결과 |
|---|---|
| `npm run typecheck`, `npm test`, `npm run build` | 타입 검사 통과, 35건 통과, Vite 프로덕션 빌드 성공 |
| `npm run verify:review` | 568×320과 844×390의 고정 시점 캡처 16장 갱신 |
| `npm run verify:mobile` | 여섯 크기에서 58개 화면 상태의 버튼 경계·가림·겹침·내용 넘침 검사 통과. 터치 미지원 데스크톱의 안내도 확인 |
| `npm run verify:live` | 실제 시간 첫 전투 승리, 장비 해금과 재로드, 패배와 재경기 통과 |
| `npm run verify:campaign` | 저장값을 미리 넣지 않고 네 챕터를 연속 클리어. 보상과 기술·외형 장착, 재로드 확인 |
| `node scripts/runtime.mjs` | 게임 오디오 신호, 음소거 후 출력 연결 수, 안전 영역 모사와 화면 갱신 간격 확인 |

### 실시간과 고정 시계의 구분

- **실시간** — 844×390, DPR 3에서 기본 브라우저 시계와 Chrome 터치 이벤트로 [홈](artifacts/home.png) → [챕터 선택](artifacts/campaign.png) → [전투](artifacts/first-hit-live.png) → [승리](artifacts/victory.png)를 진행했다. 체력, 위치, 난수, 틱을 바꾸지 않았다. 앞선 실행에서는 체력 87, 마지막 실행에서는 68이 남았다. 마지막 실행은 조작 시작부터 결과창 확인까지 약 10.86초였다. 코인 90개와 결정 10개를 받고 [강철 붕대](artifacts/equipment.png)를 장착한 뒤 재로드했을 때 코인 10개와 장착이 유지됐다. [패배](artifacts/defeat.png) 후 새 보상 없이 재경기 체력이 초기화됐다.
- **전 챕터 재생** — [기록](artifacts/campaign-replay.json)의 입력은 고정 시드 1에서 공격 주기 14틱, 반응 지연 9틱으로 생성했다. 브라우저의 16ms 애니메이션 프레임과 60Hz 전투 시계를 맞춰 실제 버튼에 터치를 보냈다. 새 프로필에서 무장비·기본기·무구매로 이긴 뒤 체력이 각각 [51](artifacts/clear-1.png), [57](artifacts/clear-2.png), [24](artifacts/clear-3.png), [21](artifacts/clear-4.png)로 시뮬레이션과 일치했다. 코인 510개와 결정 50개 중 140코인과 결정 50개를 써 연환각과 서리를 장착하고 재로드했다.
- **경기장 촬영** — 위 진행 검사와 별개로 촬영용 프로필 하나에는 3장 완료 상태를 넣었다. [노을 고개](artifacts/arena-1.png), [빗속의 도심과 제비](artifacts/arena-2.png), [같은 경기장의 철벽](artifacts/arena-3.png), [월식의 성채](artifacts/arena-4.png)에서 실제 대결 시작 화면을 촬영했다. 보스 파쇄격은 직전 가드로 막아 체력 100을 유지했다.
- **상점** — [상점](artifacts/shop.png)에서 [취소와 실패](artifacts/purchase.png) 후 재화와 구매 건수가 늘지 않았다. 성공 시 첫걸음 팩이 한 번만 지급됐고 재로드 뒤 재선택도 막혔다. 두 번째 상품과 [외형 장착](artifacts/skin.png)까지 확인했다. 동일 거래 재전달, 다른 거래 ID의 같은 SKU, 손상된 저장과 쓰기 실패는 단위 테스트에서도 검증했다.

### 화면과 입력 복구

| CSS 크기 | 기기 DPR | 캔버스 버퍼 | 화면 |
|---|---:|---|---|
| 320×568 | 2 | 세로에서는 렌더 중단 | [회전 안내](artifacts/screens/320x568-rotate.png) |
| 390×844 | 3 | 세로에서는 렌더 중단 | [회전 안내](artifacts/screens/390x844-rotate.png) |
| 568×320 | 2 | 1136×640 | [홈](artifacts/screens/568x320-home.png) · [전투](artifacts/screens/568x320-fight.png) |
| 667×375 | 2 | 1334×750 | [홈](artifacts/screens/667x375-home.png) · [전투](artifacts/screens/667x375-fight.png) |
| 844×390 | 3 | 1688×780 | [홈](artifacts/screens/844x390-home.png) · [전투](artifacts/screens/844x390-fight.png) |
| 932×430 | 3 | 1864×860 | [홈](artifacts/screens/932x430-home.png) · [전투](artifacts/screens/932x430-fight.png) |

[화면 검사 데이터](artifacts/mobile-report.json)에 화면별 버튼 수와 캔버스 크기를 기록했다. 가로 네 크기에서 6개 조작부를 모두 눌렀고, 두 접점 취소 후 눌림이 남지 않았다. 세로로 시작한 두 크기에서는 연습 중 회전 복귀 시 일시 정지를 확인했다. 포커스 이탈과 문서 숨김은 이벤트를 모사했다. [안전 영역 검사](artifacts/screens/simulated-insets.png)는 좌우 59px, 아래 21px을 CSS로 적용했다.

### 성능과 범위

[실행 계측](artifacts/runtime.json)은 844×390에서 가드와 필살기를 쓰는 동안 브라우저 애니메이션 콜백 간격 213개를 측정했다. 중앙값 16.7ms, 95백분위 16.8ms였다. Web Audio 출력 분기에서 0이 아닌 파형을 확인했고 음소거 후 추가 출력 연결은 0개였다. 실제 스피커로 듣는 음질이나 휴대폰의 GPU 성능 측정은 포함하지 않는다.

실물 iPhone·Android, Safari, 장시간 발열, OS 제스처 간섭, 스토어 결제·환불·서버 검증, GitHub 원격 및 Pages 실배포는 검증하지 않았다. 이 작업에서 만든 것은 프로젝트 내부의 로컬 게임과 배포 준비 파일이다.

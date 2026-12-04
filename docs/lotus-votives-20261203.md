# 연꽃형 인등 적용

사용자가 검토용 이미지의 연꽃형 인등 적용을 승인했다. 기존 M2 / Epic #1 / Implementation #22(인등전) 후속, 개인 공간 전시의 기존 시각 표현과 연결하고 M4 #64의 통합 검수에 대응한다. 별도 Issue·Milestone·목표 날짜·기존 완료 상태는 변경하지 않는다. 예상 구현 S, 검수·게시 대기 별도.

## 범위와 완료 조건

- 목재 선반·인등 자리 12개·자리 ID와 좌표/회전은 그대로 유지한다. 기존 계란형 몸체와 금속 뚜껑을 회녹색 도자기 받침/잎 모양 뒷판, 두 겹의 밝은 연꽃잎, 황금빛 중심등으로 교체한다.
- AI 시안이나 사용자 사진을 배경에 붙이지 않고 실제 3D 형상으로 구현한다. 사진 속 실명·검토 이미지의 가상 이름을 실제 슬롯에 복사하지 않는다.
- 기존 슬롯 응답의 설치 상태로 점등·소등을 구분한다. 미설치 자리에도 도자기 형태를 두고 중심등은 소등한다. 기존 슬롯 선택·소유 강조·이름표 상세 안내를 유지한다.
- 선반 아래 이름표는 기존 공개 슬롯 응답의 이름/문구만 표시한다. 빈자리·예약 상태는 기존 용어로 구분하며, 공개 정보가 없어지면 이름표도 갱신한다. 긴 문구는 기존 선택 팝업에서 전체를 읽는다.
- 하단 선반 턱(.84m 깊이)과 위 선반(.70m 깊이)에 맞춰 이름표가 앞면에 드러나도록 구분 배치한다. 개인 공간의 전시본에도 같은 모델을 적용하고 기존 소유 아이템·배치 상태는 유지한다.
- 도자기·꽃잎·중심등의 기하와 재질은 Scene 내에서 공유하고 이름표는 1024×512 atlas 한 개를 공유한다. 개인 공간 배치 해제 시 이름표 칸을 반환한다. 인등별 PointLight·입자 시스템·프레임별 애니메이션은 추가하지 않는다. 기존 낮/밤 변경 때 재질만 갱신한다.
- 가격·결제 로직, 기존 추모등·봉헌초 모델은 변경하지 않는다. 기존 Mac 임시 터널이 갱신되어 주소 상수만 현재 접속 주소에 맞췄다.

## 검증 방법

PC Chrome 1440×900·모바일 WebKit 393×852에서 실제 3D 렌더의 낮/밤·형태 확대·점등/소등을 확인한다. 확대 이미지는 QA 카메라로 촬영하며 실제 서비스의 카메라 제한을 변경하지 않는다. 독립 시험 브라우저에서 기존 슬롯 응답에 공개 이름 1개, 이름 없는 점등 1개를 가진 통제된 기록을 주입해 검수한다. 예약·결제는 실행하지 않는다.

12개 자리·공유 기하·이름표 atlas·추가 조명 없음, 실제 이름표 메쉬의 마우스/터치 선택, 공개 이름 제거 반영, 개인 공간 인등 배치·복귀를 확인한다. 개인 공간에서 18회 재배치 후 활성 인등 1개와 atlas 1개가 유지되는지도 확인한다. 모의 환경 검수는 실기기 온도/배터리 실측을 대신하지 않는다.

검수 코드: scripts/check-lotus-votives.mjs. 결과와 실제 렌더: evidence/lotus-votives-20261203/. 초기 진단과 최종 검수는 디렉터리로 구분 보존한다.

## 로컬 검수 결과

- 원본 단위 검사 142건, 체험판 단위 검사 81건과 두 소스 TypeScript·배포 빌드 통과.
- final/ 및 resource-check/: PC Chrome·모바일 WebKit 모두 12개 모델, 2개 점등/10개 소등의 통제 기록, 이름표 실제 메쉬 클릭/터치와 상세 문구, 공개 이름 제거 반영, 개인 공간 인등 전시·사찰 복귀 통과.
- 도자기 기하 공유 1개, 이름표 atlas 1개, 추가 인등 조명 0개 확인. 개인 공간 18회 재배치 후 활성 인등 1개·atlas 1개 유지.
- 낮/밤·형태 확대·선택·개인 공간의 실제 WebGL 캡처를 보존한다. 검수용 공개 이름은 가상값이며 실제 서비스 데이터가 아니다. 초기 진단에서 아래 선반 턱에 가려진 이름표를 앞쪽으로 보정했고 꽃잎 음영·야간 가시성을 보완했다.
- 기존 WebKit SDK protocol fallback 진단은 별도 기록하며, 실기기 발열·온도 측정은 수행하지 않았다.

## Reference-shape correction (2026-12-03)

User requested a closer match to the approved concept. This remains within existing #22 scope; no new Issue or status change.

- Replaced spherical white beads with closed, cupped petals in two overlapping rings.
- Rounded bowl with rolled scalloped rim; thick concave circular backplate with fan ribs.
- Warm celadon glaze with one shared 32px-per-face reflection cube; no reflection cameras or additional lights.
- Two-tier amber bud, luminous heart, one shared 64px halo texture; uses existing temple GlowLayer without an additional render pass.
- Reduced nameplate width. Existing 12 slots, IDs, occupied/unoccupied states, public names, picking and private display retained. Pricing/payment unchanged.

Validation: trial unit tests 81 passed; canonical and trial TypeScript/build passed. Chrome 1440x900 and WebKit 393x852 passed day/night renders, physical nameplate mouse/touch selection, cleared public name, private display return and 18 replacements. 12 models, one shared ceramic geometry, one label atlas, one glaze cube and one halo texture; zero extra lotus lights. Private replacements leave one model/atlas. No physical-device thermal measurements.

Actual rendering evidence: evidence/lotus-votives-reference-20261203/final/. Controlled test names are fictional. The approved concept is not pasted as a game texture.

## Approved size adjustment (2026-12-03)

Following user approval, the shared votive body is uniformly scaled to 75 percent, including the glow geometry. Nameplate width/height are 88 percent of the prior model to retain readability. Body contact height is preserved with a 3mm lift; nameplates retain their shelf-front depth to remain visible and selectable. All 12 slot coordinates, occupancy/ownership logic and private display behavior remain unchanged. No new Issue/status change; follows existing #22 scope.

Both source builds passed. PC Chrome and mobile WebKit rendering, real nameplate click/touch, public-name removal and 18 private replacements/return passed (evidence/lotus-size-20261203/final/). Known WebKit SDK protocol fallback is recorded separately; no physical-device heat measurement. Initial root evidence records a stale temporary tunnel failure; the endpoint was updated from the running supervisor status and its health returned HTTP 200 before the successful rerun. Pricing/payment unchanged.

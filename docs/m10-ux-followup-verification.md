# M10 사찰 방문 UI·UX 검수

검수일 2026-12-15 KST. 로컬 시험 환경과 분리된 시험 데이터베이스를 사용했다.

| 진행 순서 | Implementation Issue | 검수 결과 |
| --- | --- | --- |
| 1 | [#115](https://github.com/hjunnnS/meta-temple/issues/115) | 모바일 세로·가로 화면에서 지도 이동 버튼이 스크롤 영역 밖과 화면 안에 유지됐다. 소원방 입구 목록의 첫 항목에 가까운 입구 표시가 나타났다. |
| 2 | [#117](https://github.com/hjunnnS/meta-temple/issues/117) | 신규 계정의 연화 부족 안내와 최소 시험 충전 상품을 확인했다. 봉헌초 신청에 7연화를 시험 충전하고 3연화를 차감했으며 내 계정에 잔액 4연화와 신청한 자리의 설치가 확인됐다. |
| 3 | [#120](https://github.com/hjunnnS/meta-temple/issues/120) | 봉헌 예약과 소원방 입장에 서로 다른 로그인 제목이 표시됐다. 시험 이메일 인증 뒤 같은 봉헌 신청을 재개하거나 선택한 소원방에 입장했다. 봉헌 5종에서 이전 단계로 이동할 때 선택 자리와 입력 문구가 유지됐다. |
| 4 | [#118](https://github.com/hjunnnS/meta-temple/issues/118) | 첫 입장 안내가 닫힌 뒤 대웅전 바로가기가 나타났다. 모바일에서 안내 버튼에 초점이 있으면 자동 닫기가 멈췄고, 메뉴에서 직접 다시 연 안내는 유지됐다. |
| 5 | [#119](https://github.com/hjunnnS/meta-temple/issues/119) | 로컬 Colyseus에 연결하고 브라우저를 오프라인으로 전환했다. 재연결 상태, 지연 시 축약 표시와 펼침 안내, 온라인 복귀 후 방문자 수 표시를 확인했다. |
| 6 | [#116](https://github.com/hjunnnS/meta-temple/issues/116) | 지도에서 쉼터로 이동한 뒤 의자를 눌러 앉았으며 주문창은 직접 열었을 때만 표시됐다. 소원방의 화면 내 복귀 버튼을 누르면 진입했던 입구로 돌아갔다. |

- `npm run check`에서 에셋 검사, 자동 테스트 148개, TypeScript 검사 및 빌드를 통과했다.
- `scripts/check-m10-reception-flow.mjs`는 Chrome PC 1440×900, Chromium 모바일 터치 390×844, WebKit iPhone 14 Pro 모사에서 통과했다. 모바일 지도는 844×390 가로 화면도 확인했다. WebKit 모사에서 Colyseus WebSocket 진단 메시지 3건이 기록됐고 연결 복구는 통과했다.
- `scripts/check-m9-yeonhwa-ui.mjs`는 Chrome PC와 Chromium 모바일에서 시험 충전, 차감, 설치, 계정 잔액 확인을 통과했다.
- 모바일은 브라우저 모사에서 확인했다. 실기기 Safari의 장시간 접속과 발열은 후속 검수 범위다. 실제 결제와 공개 배포는 검수 범위에서 제외했다.

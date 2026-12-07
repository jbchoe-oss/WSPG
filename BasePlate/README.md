# BasePlate — Base Plate 설계 검토 (FEM)

브라우저에서 바로 실행되는 베이스플레이트·앵커볼트 설계 프로그램입니다. `index.html`을 열면 됩니다.

## 구성
- `index.html` — 입력 화면(탭), 결과 패널, DG1 간이계산
- `fem.js` — 판 FEM 해석 (MITC4 Mindlin 판요소, 압축전용 콘크리트 스프링, 인장전용 앵커 스프링, 강체 기둥, 리브 보요소)
- `design.js` — FEM 결과 기반 설계 검토 (지압, 판 휨, 리브 휨·전단·LTB·용접, 앵커 강재·Pullout·Breakout·Side-face blowout·Pryout·전단 Breakout, 상호작용)
- `report.js` — A4 계산서(INPUT DATA, Summary, 등고선, 상세 결과, 부록), 평면·입면·단면도

## 적용 기준
KDS 14 20 20, KDS 14 31 10, KDS 14 20 54:2021 / AISC 360-22, AISC DG1, ACI 318-19 Ch.17

## 기둥 단면
H형강, 채널, 앵글

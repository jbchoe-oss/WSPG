# PEDAS 기초 철근 설계 — 역설계 재구성 & 검증 보고서

확대기초 휨철근(TopX·TopY·BottomX·BottomY) 설계 알고리즘을 PEDAS_FDN_P의 `DesignCodeCalculation_KCI.RebarCheck`에서 역설계하여 오프라인 계산기(`PEDAS_Rebar_Calculator.html`)로 재구성하고, **실제 PEDAS DB 결과와 8/8 완전 일치**를 확인했다.

## 1. 추출한 알고리즘 (KCI/KDS Ver.2)

`DesignCodeCalculation_KCI.RebarCheck(..., M, fc, fy, Reduc_Bend(φ), b, h, d, AsMinRatio, AsMaxRatio, ...)`:

```
Rn   = round( M·1e6 / (φ·fc·b·d²), 4)
ω    = round( (1 − √(1 − 4·0.59·Rn)) / (2·0.59), 4)
ρ    = round( ω·fc/fy, 4)
As,flex = round( ρ·b·d / 100, 2)          [cm²]
As,min  = AsMinRatio·b·h / 100             [cm², ρmin=0.002]
As,4/3  = round( 1.33333·As,flex, 2)
AsReq   = max( As,min, As,flex, As,4/3 )   [PEDAS num22]
AsMax   = AsMaxRatio·b·d / 100             [KDS Ver.2; Ver.1은 AsMaxRatio/2·b·d]
```

- **유효깊이 d** = h − 피복 − n·db (1차층 n=0: TopX·BottomX, 2차층 n=1: TopY·BottomY).
  - DB AsMax로 역산한 d와 완전 일치: TopX=540, TopY=518, BottomX=450, BottomY=428 (h=600, cover 60/150, D22).
- **φ(Reduc_Bend)** = `Code_KCI.Tension_fi` = 0.85 (KCI/KDS 휨 강도감소계수).
- **4/3 규칙**: 최소철근을 초과하지 않아도 되는 완화조건을 `max(…, 4/3·As,flex)`로 반영 (num19).
- FootingRebarAnalysisType=True → 온도철근옵션으로 하부 flexure 최소철근은 분리, AsMax는 ρmax·b·d(÷2 안 함).

## 2. 검증 결과 — 실제 PEDAS DB와 8/8 EXACT

검증 기준: NEA Piperack PR-2 프로젝트 `.pfn` → `TB_FDN_CACL_RESULT.ResultJsonRebar`, FDN 396
(KCI/KDS Ver.2, f'c=27 MPa, fy=400 MPa, 3100×3100×600 확대기초, D22@200).

| 위치 | Mu (kN·m) | d (mm) | As,flex | AsReq 계산 | **AsReq DB** | AsMax 계산 | **AsMax DB** | 지배 |
|---|---|---|---|---|---|---|---|---|
| Top X | 43.54 | 540 | 2.16 | 12.0 | **12.0** ✓ | 115.56 | **115.56** ✓ | min |
| Top Y | 71.21 | 518 | 4.14 | 12.0 | **12.0** ✓ | 110.85 | **110.85** ✓ | min |
| Bottom X | 132.02 | 450 | 9.00 | 12.0 | **12.0** ✓ | 96.30 | **96.30** ✓ | min |
| Bottom Y | 148.59 | 428 | 10.27 | 13.69 | **13.69** ✓ | 91.59 | **91.59** ✓ | 4/3·flex |

- **AsReq 4/4 일치, AsMax 4/4 일치 → 8/8 EXACT.**
- AsUsed(D22@200 = 387.1 × 1000/200 /100 = 19.36 cm²)도 DB `AsUsed=19.36`과 일치, 전 위치 OK(rebarResult=7).
- 핵심 재현 포인트: PEDAS의 **중간값 반올림 순서**(Rn/ω/ρ 4자리, As 2자리)를 그대로 따라야 BottomY=13.69가 정확히 재현됨(미반올림 시 13.91로 1.6% 오차 발생).

## 3. 적용 범위 / 한계
- **휨철근 설계 전용** (상·하부 X·Y 4방향). 사용철근·간격으로 AsUsed 산정, AsReq·AsMax 판정.
- **전단(1방향/2방향 펀칭)·정착·균열** 은 외부 반력(STAAD/FEM) 및 별도 알고리즘 기반 → 본 모듈 미포함.
  (단, DB에는 `Check_OneWayShear 249.090≤321.512`, `Check_TwoWayShear_Pedestal 720.505≤3095.753` 등 실측값이 있어 향후 전단 모듈 검증에 활용 가능.)
- Mu는 설계폭 b(기본 1 m)당 극한모멘트 입력. 지반반력→Mu 산정은 안정성 계산기 또는 STAAD 결과 사용.
- ACI/EURO/BS/IS/SNiP 코드는 미구현(동일 구조의 `*_RebarCheck_Footing`로 확장 가능).

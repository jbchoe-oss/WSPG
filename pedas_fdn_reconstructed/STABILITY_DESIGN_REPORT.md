# PEDAS 기초 안정성 검토 — 역설계 재구성 보고서

얕은기초(독립·확대기초)의 **전도(Overturning)·활동(Sliding)·지반지지력(Soil Bearing)** 검토 알고리즘을 PEDAS_FDN_P 엔진에서 역설계하여 오프라인 계산기(`PEDAS_Stability_Calculator.html`)로 재구성했다.

## 1. 추출한 알고리즘 (PEDAS_FDN_P.decompiled.cs)

### 1.1 전도 — `OverturningCheck`
- 하중중심에서 기초 4변까지의 거리 `num`(−X), `num2`(+X), `num3`(−Y), `num4`(+Y)를 계산 (편심 반영).
- **MX 방향**(Y축 전도): `MX<0 → arm=num3`, `MX≥0 → arm=num4`. `SF = Fzb·arm / |MX|`.
- **MY 방향**(X축 전도): `MY<0 → arm=num`, `MY≥0 → arm=num2`. `SF = Fzb·arm / |MY|`.
- `Fzb ≤ 0`(부상)이면 NG. `SF < overturningFactor`(기본 1.5)이면 NG. 모멘트=0이면 SF=9999(해당없음).

### 1.2 활동 — `SlidingCheck_OneDirection_Fx`
- `R = Pn·μ + Pp(수동토압) + 링월저항`.
- 수동토압 `Pp = 0.5·Kp·γs·B·((Hf+Hs)² − Hs²)·Kp발현율`.
- `SF = R / |Fx|` (각 방향별). `SF < slidingFactor`(기본 1.5)이면 NG.

### 1.3 지반지지력 — `SoilBearingCkeck_AllPointMomentList`
- 탄성(강체)식: `σ = Fz/A + MX/Ix·y + MY/Iy·x` (2축 동시).
- 사각형: `Ix = Lx·Ly³/12`, `Iy = Ly·Lx³/12`. 4모서리 응력 중 `σmax ≤ qa`, `σmin ≥ 0`(인장/부상 없음).
- 원형/링: `σ = Fz/A ± √(MX²+MY²)/I·(OL/2)`.

## 2. 재구성 계산기 모델

| 항목 | 구현 |
|---|---|
| 수직하중 Fzb | `FZ + Wfooting + Wpedestal + Wsoil − U(부력)` |
| Wfooting | `A·H·γc` |
| Wpedestal | `bx·by·hp·γc` |
| Wsoil(상재토) | `(A − bx·by)·(Df−H)·γs` |
| 부력 U | 지하수위 입력 시 `A·(침수깊이)·9.81` |
| 저면 모멘트 보정 | `MXb = MX + FY·(H+hp)`, `MYb = MY + FX·(H+hp)` |
| 전도 | 비대칭 저항암(편심 ex, ey 반영), `SF = Fzb·arm/|Mb|` |
| 활동 | `R = Fzb·μ + Pp`, `Pp = 0.5·Kp·γs·B·(Df²−(Df−H)²)·Kp%` |
| 지지력 | 탄성 2축, 4모서리 σ, 핵(e≤L/6) 이탈 시 부상 경고 |

## 3. 검증 상태 (중요 · 정직한 고지)

- 수치 검증용으로 제공된 `.pfn`(NEA Piperack PR-2) 프로젝트는 **말뚝기초(pile foundation)** 였다.
  `TB_FDN_CACL_RESULT`의 `Check_Shallow_Sliding/OverTurning/SoilBearing` 값이 모두 `9999`/`N/A`로,
  얕은기초 안정성 검토가 수행되지 않은 프로젝트이므로 **이 DB로는 전도·활동·지지력 수치 대조가 불가**하다.
- 따라서 본 모듈은 **역설계 알고리즘 그대로 구현 + 자체 손계산 정합성 확인** 수준으로 검증했다.
  (예: Fzb=1082.5 kN, σavg=120.3 kPa, σmax=204.7 kPa → qa=200 초과 NG 등 모두 수계산 일치.)
- 완전 수치 검증을 위해서는 **얕은기초(독립기초) .pfn 프로젝트** 1건이 추가로 필요하다.
- 반면 동일 DB의 **1방향/2방향 전단·철근 설계**(`Check_OneWayShear`, `Check_TwoWayShear`, `ResultJsonRebar`)에는
  실제 Actual/Allowable 수치가 있어 **Stage 3(철근·전단 설계)** 검증에 활용 가능하다.

## 4. 적용 한계
- **얕은기초 강체법 전용.** 말뚝기초·FEM(유연)기초 반력은 PEDAS가 외부 STAAD로 산출 → 오프라인 재현 불가.
- 수동토압은 저면 아래 삼각형 분포 간이식. 보수적 설계 시 Kp 발현율 0 권장.
- 지진·동하중·침하(Settlement)·SNiP 조항은 미구현(해당 프로젝트에서도 미사용/N/A).

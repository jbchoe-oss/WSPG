# PEDAS_FDN — 기초/주각 물량 산출 엔진 역설계 리포트

**대상:** `BM_Claculator.dll` (어셈블리 `BM_Claculator`, v1.0.0.0, .NET Framework 4.7.2, x86/AnyCPU)
**SHA‑256:** `a5e659e861860d894094293833b184feb03b4defb7c9fc0a49389fdafc802c0e`
**MVID:** `4ead7f33-a394-4c86-95d0-9ad778f53800`
**방법:** REA(Reverse Engineer Anything)로 어셈블리를 **실행하지 않고** 정적 분석 → 메타데이터(타입/필드/메서드/상수) + CIL 명령어를 추출해 공식 복원. 모든 수치 연산은 `System.Decimal` + `Math.Round(x, 3, ToEven)`(은행가 반올림).

> ⚠️ **범위**: 이 DLL은 **기초(Footing) + 주각(Pedestal)의 물량 산출**(콘크리트·거푸집·그라우트·버림) 엔진입니다.
> 14번 도면의 **베이스플레이트 응력설계(CASE 1/2/3, fc·fa·T, 앵커인장)는 이 DLL에 없습니다** — 별도 DLL(미제공)에 있을 것으로 보입니다.

---

## 1. 구조 (네임스페이스 `BMCalculator`)

```
Models.Foundation            ← 최상위: BaseFooting 1개 + List<BasePedestal>
  .TotalCalculator() → ClaculatorResult { Concrete, Formwork, Grout, Subbase }

Base.BaseFooting  (추상)      ← Footings.{Rectangle, Octagon, Ring}Footing
Base.BasePedestal (추상)      ← Pedestals.{Rectangle, Octagon, Ring, Pocket}Pedestal

Enum.ShapeType   = OCT, REC, RNG, RNG_12, RNG_16
Enum.EquipmentType = Structure, VerticalVessel, HorizontalVessel, HeatExchanger,
                     Tank, VibratingMachine, Package, MultiPointLoading, PipeSleeper
Enum.GroutType   = NON(0), MORTAR(1), EPOXY(2)
FormulaCollection            ← 상수 + Round() + IncludeGrout()
```

### 입력 필드
- **BaseFooting**: `Length(L)`, `Width(W)`, `Thickness(Th)`, `Shape`, `GroutThickness(GT)`, `CrushStoneThickness`, `LeanConcreteThickness`, `ScreedThickness`, `SubBaseEdge(SBE)`, `IncludeGrout`, `IncludeSubBase`
- **BasePedestal**: `Length`, `Width`, `Thickness`, `Shape`, `GroutThickness`, `HP`, `HS`, `IncludeGrout`
  - PocketPedestal += `pocketWidth/Length/Height/Grout`
  - RingPedestal   += `HS`, `HGR`, `HP1`
- **원형(Ring)**: `Length = 외경`, `Width = 내경` 으로 해석 → 면적 = π/4·(L²−W²)

---

## 2. 상수 (`FormulaCollection..cctor` 에서 복원)

| 상수 | 원본 계산식(CIL) | 값 | 의미 |
|---|---|---|---|
| `OCT_CORRECTION_VALUE_M3` | `2 × (√2 − 1)` | **0.8284271247** | 팔각 **면적**계수: A = 2(√2−1)·W² |
| `OCT_CORRECTION_VALUE_M2` | `8 × (√2 − 1)` | **3.3137084990** | 팔각 **둘레**계수: P = 8(√2−1)·W |
| `RNG_CORRECTION_VALUE` | `decimal(…,scale14)` | **3.14159265358979 (=π)** | 원형 |
| `DECIMAL_PLACES` | `3` | **3** | 반올림 자리수 |
| `*_MinLargeScaleCount` (7종) | `decimal(25,…,3)` | **0.025** | 장비별 그라우트 자동포함 임계(25 mm) |
| `MultiPointLoading / PipeSleeper` | `decimal(25)` | **25** | (사실상 미포함) |

`FormulaCollection.Round(x) = Math.Round(x, 3)` / `IncludeGrout(eq, t)`: 장비종류별 `t ≥ 0.025`(대부분) 비교로 그라우트 포함 여부 결정.

---

## 3. 기초판(Footing) 공식 — 복원 결과

표기: `L,W,Th,GT,SBE`, 잡석=CST, 버림=LCT, 고름=SCT. `R()`=3자리 반올림.

### 3.1 사각 (Rectangle)
```
Concrete   = R( L·W·(Th − GT) )
GroutFW    = R( (L+W)·2·GT )
Formwork   = R( [IncludeGrout?GroutFW:0] + (L+W)·2·(Th−GT) + [IncludeSubBase?SubBaseFW:0] )
SubBaseFW  = R( (W+2·SBE + L+2·SBE)·2·(CST+LCT+SCT) )        ← IncludeSubBase 분기 없음(항상 합산)
Grout(gt)  = gt=NON?0 : R( ((W·L) + (W−2GT)(L−2GT))/2 · GT )
CrushStone = (W+2SBE)·(L+2SBE)·CST          (※ 반올림 안 함)
Lean       = (W+2SBE)·(L+2SBE)·LCT
Screed     = (W+2SBE)·(L+2SBE)·SCT
```

### 3.2 팔각 (Octagon) — W = 대변거리(across flats)
```
Concrete   = R( W²·(Th−GT)·OCT_M3 )
GroutFW    = R( W·OCT_M2·GT )
Formwork   = R( [grout] + (W·OCT_M2·Th − GT) + [subbase] )   ⚠ 특이점 ① 아래
SubBaseFW  = IncludeSubBase ? R( (W+2SBE)²·(CST+LCT+SCT)·OCT_M2 ) : R(0)
Grout(gt)  = gt=NON?0 : R( (W²·OCT_M3 + (W−2GT)²·OCT_M3)/2 · GT )
CrushStone = (W+2SBE)²·CST·OCT_M3
Lean/Screed= (W+2SBE)²·{LCT|SCT}·OCT_M3
```

### 3.3 원형 (Ring) — L = 외경, W = 내경
```
Concrete   = ((L²−W²)/4)·π·Th            ⚠ 반올림 안 함. 링주각이 있고 HP1=0이면 Th→(Th−주각GT)
GroutFW    = (링주각 & HP1=0) ? R((L+W)·π·주각GT) : R((L+W)·π·GT)
Formwork   = R( (L+W)·π·(Th−GT) )        ⚠ 특이점 ② 그라우트·버림 거푸집 무시
SubBaseFW  = IncludeSubBase ? R( ((L0−L1)/4)·(CST+LCT+SCT)·OCT_M2 ) : R(0)
             L0 = W + (2SBE)·W + 2SBE,  L1 = L + (2SBE)·L + 2SBE   ⚠ 특이점 ③ (원본 식 그대로)
CrushStone = (((L+2SBE)² − (W−2SBE)²)/4)·π·CST
Lean/Screed= (((L+2SBE)² − (W−2SBE)²)/4)·π·{LCT|SCT}
```

---

## 4. 주각(Pedestal) 공식 — 복원 결과

```
팔각  Concrete = R( W²·(Th−GT)·OCT_M3 )
      Formwork = R( [grout] + W·OCT_M2·(Th−GT) )
사각  Concrete = R( L·W·(Th−GT) )
      Formwork = R( [grout] + (L+W)·2·(Th−GT) )
포켓  Concrete = R( L·W·(Th−GT) − (pW+pG)(pL+pG)·pH )
      Formwork = R( [grout] + (L+W)·2·Th + ((pL+pG)+(pW+pG))·2·pH )
원형  Concrete = HP1<0 ? 0 : R( HPA부 + HS부 )
      HPA부 = (HP−HS)<0?0 : R( (L²−W²)/4·π·(HP−HS) )
      HS부  = HS<0?0 : R( (L²−W²)/4·π·(HP−GT) )
      Formwork = R( [grout] + (L+W)·π·Th )

Grout(gt): 팔각 R((W²·OCT_M3 + (W−2GT)²·OCT_M3)/2·GT) · 사각/포켓 R((WL+(W−2GT)(L−2GT))/2·GT) · 원형 R((L²−W²)/4·π·GT)
GroutFW:   팔각 R(W·OCT_M2·GT) · 사각 R((L+W)·2·GT) · 원형 R((L+W)·π·GT) · 포켓 R(((L+W)·2 + ((pL+pG)+(pW+pG))·2)·GT)
```

주각 물량은 `Foundation.AddOrUpdatePedestalVolume`에서 `Round(값,3)` 후 합산됩니다.

---

## 5. ⚠ 원본 PEDAS 고유 동작(버그로 보이나 그대로 재현함)

1. **팔각 기초 거푸집**: `W·OCT_M2·Th − GT` — (Th−GT)에 곱하지 않고 Th에 곱한 뒤 GT를 뺌(길이−면적 혼용). *팔각 **주각** 거푸집은 올바르게 `×(Th−GT)`.*
2. **원형 기초 거푸집**: 그라우트·버림 거푸집을 계산만 하고 버리며 측면적만 반환.
3. **원형 기초 콘크리트 / 잡석·버림·고름 물량**: 반올림하지 않음(다른 콘크리트 물량은 3자리 반올림).

복원 계산기는 이 세 동작을 **원본 CIL과 1:1로 일치**시켰습니다. 실제 PEDAS 출력과 비교해 다르면 알려주세요 — 즉시 맞추겠습니다.

---

## 6. 검증 (손계산 대조)

사각기초 3×3, Th=0.6, GT=0.05 + 사각주각 0.8×0.8, Th=0.5, GT=0.05, SBE=0.1, 잡석0.1/버림0.05:
- 콘크리트 = 9×0.55 + 0.64×0.45 = 4.95 + 0.288 = **5.238 ㎥** ✓
- 거푸집 = (0.6+6.6+1.92) + (0.16+1.44) = 9.12 + 1.60 = **10.720 ㎡** ✓
- 그라우트 = 0.435 + 0.028 = **0.463 ㎥** ✓
- 버림 = 1.024+0.512+0 = **1.536 ㎥** ✓

계산기(`PEDAS_Foundation_Calculator.html`)가 위와 정확히 일치.

---

*분석: REA 정적분석(어셈블리 미실행). 토큰은 위 SHA‑256/MVID에 한해 유효.*

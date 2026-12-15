# PEDAS 베이스플레이트 설계 (CASE 1/2/3) — 역설계 레퍼런스

강재 베이스플레이트 + 앵커볼트 설계 로직을 PEDAS 프로그램에서 역설계한 결과입니다.
`PEDAS_BasePlate_Calculator.html`(오프라인·로그인 불필요)에 그대로 구현되어 있습니다.

## 출처 (역설계 대상)

| 어셈블리 | 역할 |
|---|---|
| `ColumnBase.dll` | 핵심 솔버: 볼트군 탄성해석, CASE 1/2/3 지압·인장, 각종 검토 |
| `PEDAS_ANB_P.dll` | ANB(Anchor Bolt) 모듈 UI·리포트, CASE 분류 |

`.NET` 관리코드 → `ilspycmd`로 C# 디컴파일 후 수식 추출. (벤더 독점코드이므로 소스 자체는 비공개, 수식·알고리즘만 정리)

핵심 클래스/메서드:
- `ColumnBase.ReactionValues` — 볼트군 탄성해석 (`ComputeMxMy`)
- `ColumnBase.Calculation.Calculation_Reaction` — CASE 1/2/3 지압분포 solve (`GetY`, `GetA`)
- `ColumnBase.Calculation_BasePlate.{ConcreateBearingPressureCheck, AnchorBoltDesign_TensionCheck, AnchorBoltDesign_ShearCheck, AnchorBoltDesign_CombinedTensionAndShear, BasePlateThickness}`

## 좌표/단위 규약

- 길이 mm, 힘 kN, 모멘트 kN·m, 응력 MPa(N/mm²), 면적 mm².
- 볼트 위치 (x,y)는 베이스플레이트 도심 기준 mm.
- 반력 FZ는 **압축 +**. 볼트력이 음수면 인장.
- 솔버 내부에서 좌표는 `round(x/1000, 3)` (m 단위, 소수 3자리)로 사용.

## 1. 볼트군 탄성해석

각 앵커볼트 i의 축력 (P/n ± Mc/I 방식):

```
ΣX² = Σ (xᵢ/1000)²,   ΣY² = Σ (yᵢ/1000)²
mx_i = FZ/n + |MX|/ΣY² · (yᵢ/1000)      ← Y방향 검토
my_i = FZ/n + |MY|/ΣX² · (xᵢ/1000)      ← X방향 검토
mr_i = FZ/n + |MX|/ΣY²·y + |MY|/ΣX²·x   ← Biaxial
```

- `Nt` = 음수(인장) 볼트 수, `T_bolt` = Σ(인장볼트력), `C` = Σ(압축볼트력).
- 원형 배치(수직용기)는 볼트를 `시작각 + 360/N·i` 각도, 반경 `BCD/2`에 배치 후 동일.

## 2. CASE 1/2/3 분류 및 지압분포 (`Calculation_Reaction`)

편심 `e = |M|/FZ · 1000` (mm), kern `= D/6` (D=검토방향 플레이트 길이, W=직각방향 폭).
`A1` = 인장볼트군 유효 레버암(인장볼트 좌표의 면적가중 도심거리, `GetA`).

### CASE 3 — 전인장 (FZ < 0 또는 전볼트 인장 Nt=n)
```
T  = |FZ| + M / ((A1+A2)/1000)
fp = 0
```

### CASE 1 — 전압축 (e ≤ D/6)
```
fp = (FZ·1000 + 6·M·1e6 / D) / (W·D)      [= P/A + M/S]
T  = 0   (앵커인장 없음, 전면 지압)
```

### CASE 2 — 부분압축 (e > D/6) : 지압길이 Y를 3차방정식으로 solve
```
k1 = 3·(e − D/2)
n  = Es/Ec,   As = Nt·Aa
k2 = 6·n·As/W · (A1 + e)
k3 = −k2·(D/2 + A1)
Y  : Y³ + k1·Y² + k2·Y + k3 = 0   (Newton-Raphson, Y₀=max(D,W)−50, 100회)

if Y < 1 :  fp = 0, T = 0
else :
  T  = FZ · (−D/2 + Y/3 + e) / (D/2 − Y/3 + A1)
  fp = 2·(FZ + T)·1000 / (min(Y,D)·W)
```

`GetY` Newton 솔버: 초기값 `max(D,W)−50`에서 100회 반복, 마지막 3회(97·98·99)가 소수1자리까지 일치하면 수렴값 사용, 아니면 초기값.

## 3. 콘크리트 지압 검토 (`ConcreateBearingPressureCheck`)

```
A1_area = Lx·Ly (베이스플레이트),  A2_area = dx·dy (페데스탈)
Bearing 계수:  LRFD φ=0.65,  ASD Ω=2.31

LRFD:  허용 = min( 0.65·0.85f'c·√(A2/A1),  0.65·1.7f'c )
ASD :  허용 = min( 0.85f'c·√(A2/A1)/2.31,  1.7f'c/2.31 )

판정:  fp ≤ 허용
```

## 4. 앵커볼트 인장/전단/조합 (`AnchorBoltDesign_*`)

앵커로드 공칭강도: `fnt = 0.75·Fu`, `fnv = 0.40·Fu` (Fu=볼트 인장강도).
인장·전단 계수: LRFD φ=0.75, ASD Ω=2.0.

```
인장:  Tn = fnt·(Aa·Nt_flange + Aa_web·Nt_web) × (φ 또는 /Ω),   판정 T ≤ Tn
전단:  V = Fx(또는 Fy, 합력),  Vn = fnv·(Aa·Nv) × (φ 또는 /Ω),   판정 V ≤ Vn
조합(AISC):
  frv = V·1000 / ΣAa
  f'nt = 1.3·fnt − fnt/(φ·fnv)·frv  (LRFD)
       = 1.3·fnt − Ω·fnt/fnv·frv    (ASD)
  Tn' = min(f'nt, fnt)·ΣAa × (φ 또는 /Ω)
```

## 5. 베이스플레이트 두께 (`BasePlateThickness`)

```
두께 계수:  LRFD φ=0.9,  ASD Ω=1.67
캔틸레버 i = (D − 0.8·d)/2  또는  (D − 0.95·d)/2    (d=기둥 치수, 페데스탈 방향별)
Y = min(Y, D)

Mplc = i²·fp·(3Y − i)/(6Y)        (압축측, 지압에 의한 휨)
u    = |인장볼트 도심| − d/2
Mplt = T·u                         (인장측, 앵커인장에 의한 휨)

treq = √( 4·max(Mplc, Mplt) / (φ·fy) )   (LRFD)
     = √( 4·max(Mplc, Mplt)·Ω / fy )      (ASD)

판정:  t_provided ≥ treq
```

## 설계 상수 요약

| 항목 | LRFD (φ) | ASD (Ω) |
|---|---|---|
| 콘크리트 지압 Bearing | 0.65 | 2.31 |
| 베이스플레이트 두께(휨) | 0.90 | 1.67 |
| 앵커 인장·전단·조합 | 0.75 | 2.0 |
| 필릿용접 FilletWeld | 0.75 | 2.0 |
| 휨강도 FlexuralStrength | 0.90 | 1.67 |
| 웨브 전단 | 1.0 | 1.5 |

- 기본값: Es = 200,000 MPa, Ec = 23,500 MPa(f'c=25 기준), f'c 기본 25 MPa.
- 앵커로드: `fnt=0.75Fu`, `fnv=0.40Fu`. (F1554 Gr.36 Fu≈400, Gr.55 Fu≈517, Gr.105 Fu≈862 MPa)
- 볼트 인장응력면적 Aa: AISC `Aa = π/4·(d − 0.9743·pitch)²` 또는 규격표(M16=157 … M48=1470 mm²).

## 한계 / 검증

- 본 모듈은 **PEDAS 코드의 직접 재구성**(근사 아님). 볼트군·CASE·지압·인장/전단은 라인 단위로 일치.
- `A1`(유효 인장 레버암)은 균일볼트 가정하에 인장볼트 도심거리로 산출 — PEDAS `GetA`의 플랜지/웨브 구분·비대칭 중심 보정은 균일볼트 대칭배치에서 동일하나, 혼합볼트(플랜지≠웨브 면적)·비대칭 배치에서는 차이가 날 수 있음.
- 두께 캔틸레버는 보수적으로 `0.8d` 기준 사용.
- **수치 검증**: PEDAS ANB 리포트(앵커볼트 검토서) 또는 계산서 ATTACHMENT-3의 워크드 예제가 있으면 1:1 대조 가능. (현재 .pfn은 FDN 프로젝트라 베이스플레이트 결과 미포함)

## 다음 단계 (예정)

1. ✅ 베이스플레이트 CASE 1/2/3 (본 모듈)
2. ⬜ 기초 안정성 — 전도·활동·지지력 (`PEDAS_FDN_P`), .pfn DB `TB_FDN_RESULT` 검증
3. ⬜ 기초 철근 설계 — 휨·전단·펀칭 (`CalcRebar`, `br.Rebar`)

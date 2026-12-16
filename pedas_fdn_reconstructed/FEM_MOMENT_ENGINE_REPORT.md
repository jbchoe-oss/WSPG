# PEDAS 기초 모멘트 산정부(FEM_Foundation) 역설계 보고서

> 대상: `FEM_Foundation.exe` + `PEDASFEM.dll` + `zFem.dll` + `Frame3D.dll`
> 범위: 기초(Mat/독립/말뚝캡) 설계모멘트·전단력 산정 알고리즘
> 작성: 역설계 분석 결과(수식·구조·데이터 흐름). 벤더 바이너리/소스는 포함하지 않음.

---

## 0. 요약 (한 장 결론)

PEDAS의 기초 "모멘트 산정부"는 **2계층 구조**다.

| 계층 | 모듈 | 역할 |
|---|---|---|
| **① 해석 엔진** | `Frame3D.dll` (Huensystem) | 변위법 선형정적 FEM. Winkler 탄성지반 스프링 포함. `Model.Solve()` 로 K·u=F 를 풀어 **반력/변위** 산출 |
| **② 설계 엔진** | `PEDASFEM.Matrix` | 기초를 **설계 스트립**으로 분할 → 엔진 반력으로 **전단력·휨모멘트 다이어그램**을 전진적분 → **임계단면 설계모멘트** 추출 |
| (데이터) | `zFem.dll` | 모델/하중/결과 자료구조(조인트·판·판응력 MX/MY). 판 휨해석(Flexible) 결과 컨테이너 |
| (UI) | `FEM_Foundation.exe` | 메시/옵션/결과 렌더링 (DevExpress + Eyeshot 3D) |

핵심 산정식은 고전적 **보-on-탄성지반 / 강성 스트립법 (ACI 336 · CRSI)** 이며,
반력 분포만 Frame3D FEM 으로 정밀화한 하이브리드다.

---

## 1. 전체 데이터 흐름

```
[장비하중 Fz·M @ 페데스탈]  [기초 치수 Lx·Ly·hf]  [지반 elasticity·Density]  [말뚝배치 pileArray]
            │                        │                      │                       │
            └──────────────┬─────────┴──────────────────────┴───────────────────────┘
                           ▼
        PEDASFEM.Matrix.Calculation_Shallow(...)  /  Calculation_Pile(...)
                           │
          ┌────────────────┴───────────────────┐
          ▼                                     ▼
   K_Reac_Method_New( SupportArray, Dir )   (스트립을 1D 보로 모델링)
          │   Frame3D.Model → Solve()           
          ▼                                     
   support/soil/pile 반력 분포 (dblMax_Reac_List, aryFinalshear, PileArray)
          │
          ▼
   Shear_Force_Moment()  /  _Pile()  /  _Single()      ← 전단력 다이어그램 (전진적분)
          │
          ▼
   모멘트 = Σ(좌측 반력 × 팔)  [정역학 폐형식]          ← 휨모멘트 다이어그램 (dM/dz=V 정합)
          │
          ▼
   FindaryCritPtMomentCheck() / FindaryCritPtShearCheck()  ← 임계단면 추출
          │
          ▼
   GetResult() → Matrix.Result { Max/Min Moment, DgnMoment, CantilMoment, CantilShear, ... }
          │
          ▼
   [Rebar 설계]  Mbot(+, 하부철근) · Mtop(−, 상부철근)  ×  X/Y 방향
```

---

## 2. 해석 엔진 — `Frame3D.dll` (Huensystem)

### 2.1 성격
- 네임스페이스 `Frame3D`, 수반 `MathLib`. 클래스명 난독화(예: `wRTb1IuVbmv73rTZ67`)되었으나 **공개 API 는 표준 FEM**.
- 라이선스 문자열: `"Huensystem Co., LTD [sjc832uasd#&@]"` (국산 상용 프레임 FEM 엔진).

### 2.2 요소/노드 모델
| 클래스 | 의미 |
|---|---|
| `SuperNode(index, x, y, z)` | 6 자유도 절점. `dof1~6constraint`(bool) 로 구속 지정 |
| `FiniteElement` (abstract) | 요소 기반 |
| `FrameSuperElement : FiniteElement` | 보 요소. **`WinklerStiffnessY`, `WinklerStiffnessZ`** = 탄성지반(스프링) 강성 |
| `ShellSuperElementTriangular : FiniteElement` | 판/쉘 요소. **`Spring_X/Y/Z_local_Stiffness_per_Area`** = 면적당 지반스프링 (Mat 판 해석) |
| `FrameElementSection` | 단면 `b, h, A, Iy=b·h³/12, Iz=h·b³/12, It` |
| `Material` | `E = elasticity×1e6`, `G`, `Density` |
| `FloorDiaphragm`, `LoadCombination`, `GeometricNonLinearCase` | 강막·조합·기하비선형 |

### 2.3 솔버 파이프라인 (`Model.Solve()` → `AnalysisInfo` enum 로 확정)
```
StartingAnalysis
 → CreatingAnalysisModel
 → CalculatingElementMatrices          (요소 강성행렬 ke)
 → AssemblingGlobalStiffnessMatrix     (직접강성법: K = Σ Tᵀ ke T)
 → ReversingGlobalStiffnessMatrixForLinearStaticAnalysis   (K 분해/역행렬)
    └ (특이 시) ErrorReversingGlobalStiffnessMatrixModelUnstable  ← 모델 불안정
 → CalculatingLinearStaticAnalysisResults                  (u = K⁻¹F, 반력·부재력)
 → AnalysisCompleted
```
> 즉 **변위법(직접강성법) 선형정적 해석**. 모달/응답스펙트럼/시간이력/기하비선형 경로도 보유(기초설계는 선형정적만 사용).
> 요소 강성·조립·분해의 실제 IL 은 난독화되어 수치 코드까지는 복원하지 않았으나, **정식화는 표준(교과서) 변위법**이다.

### 2.4 탄성지반(Winkler) 모델링
- 보 스트립: 요소마다 `WinklerStiffnessY/Z` 부여 → 분포 스프링 `k = ks · b` (ks=지반반력계수, b=스트립폭).
- Mat 판: 쉘 요소마다 `Spring_Z_local_Stiffness_per_Area = ks` → 면적 스프링.
- 지반반력계수 ks 는 `elasticity`(지반 탄성계수) 로부터 환산.

---

## 3. 설계 엔진 — `PEDASFEM.Matrix`

### 3.1 진입점
```csharp
// 얕은(직접/Mat) 기초
Result Calculation_Shallow(
    string _Direction,            // "X-Moment" / "Y-Moment"
    int    _Method,               // ShearMomentMethod
    double EffectiveDepth,        // 유효깊이 d
    double _lx, double _ly,       // 기초 평면치수
    List<PedestalInformation> _distX_List, _distY_List,  // 페데스탈(기둥) 위치·하중
    double _dblMax_Reac_X_Left, _Right, _Ring,           // X방향 지반반력(좌/우/링)
    double _dblMax_Reac_Y_Left, _RIght, _Ring,           // Y방향
    double _Density, double _elasticity, double _hf);    // 콘크리트밀도·지반탄성·기초두께

// 말뚝기초 (캡)
Result Calculation_Pile(
    string _Direction, bool IsCantil, bool IsRing, int _Method, bool _UserStrip,
    bool isDiagram, double EffectiveDepth, double _lx, double _ly,
    List<PedestalInformation> _distX_List, _distY_List,
    double[6] max_reac..., double[,] pileArray,          // 말뚝 위치·반력 [i,0]=위치, [i,1]=반력
    double Size_Strip, double _edge, double[] _armLen,
    bool isMaxLC, DataView _dtv, Tuple<int,Dictionary<string,double>> Stress,
    double _Density, double _elasticity, double _hf,
    bool _isCRSI, bool isPCD, List<Tuple<double,double>> PCDInfo);
```

### 3.2 모멘트 산정법 — `enum ShearMomentMethod`
| 값 | 코드명 | 의미(복원) |
|---|---|---|
| 0 | `Method_A` | **균등/선형 지반반력법** — 스트립 하부에 등분포(또는 편심시 사다리꼴) 지반반력. 페데스탈 Fz 는 집중하중 |
| 2 | `Method_B` | **말뚝+페데스탈 이산점법** — 말뚝반력(pileArray)과 페데스탈 Fz 를 이산점에서 처리 |
| 1 | `Method_C` | **말뚝반력 전용법** — 말뚝반력만 이산점에서 적용 |
| 3 | `Method_User` | 사용자 스트립(User Strip) — B 와 동일 경로, 폭 사용자지정 |
| 5 | `Method_Block` | **강체블록법** — 양단 고정(dof 구속) 블록 반력분포 |

### 3.3 반력 분포 — `K_Reac_Method_New(SupportArray, Direction)`
스트립을 **폭 1 m 보**로 모델링해 Frame3D 로 반력 산출:
```csharp
material.E       = elasticity × 1e6;     material.Density = Density/9.8;   material.G = 11538461;
section.b = 1.0; section.h = hf;         section.Iy = b·h³/12;            section.Iz = h·b³/12;
// 절점: 스트립 축(z=0..Total_Leng)상에 페데스탈/말뚝/지지점 위치마다 SuperNode 생성
// Method_Block → 양단 전 DOF 구속(dof1~5), 그 외 → 자유(지반스프링이 지지)
// Model.Solve() → 각 지지점 반력 = 지반/말뚝 반력 분포
```
- `K_Reac_Method_Single` : 단일 캔틸레버(좌/우) 반력, `K_Reac_Method_New_NotEqual` : 비대칭 스트립.

### 3.4 전단력 다이어그램 — `Shear_Force_Moment()` (심장부)
스트립 축 `z` 를 `0 → Total_Leng` 까지 **`sglStep` 간격 전진**하며 전단력을 누적:

```
전단력 누적 기본식 (단위폭):
  V(z_k) = V(z_{k-1})  −  sglStep · q_reac(z_k)          (지반반력 q 를 적분)

집중점(페데스탈) 통과 시 — 계단 변화:
  V⁺ = V⁻ − Fz_pedestal                                  (아래로 작용하는 기둥하중)

말뚝점(pileArray) 통과 시:
  V⁺ = V⁻ + R_pile                                       (위로 작용하는 말뚝반력)
```

메서드별 분기(실측):
- **Method_A**: `Each_Shear[k] = Each_Shear[k−1] − sglStep·Reac(z)`, 페데스탈 위치에서 `aryFinalshear` 계단 추가.
- **Method_B/User**: 각 z 에서 `num8 = Σ(말뚝반력) − Σ(스트립전단) − Σ(페데스탈 Fz)` 를 모아 계단 반영.
- **Method_C**: 말뚝반력만 `num11` 로 모아 반영.
- **Method_Block**: `dblMax_Reac_List` 의 (위치→반력) 테이블을 그대로 적분.

### 3.5 휨모멘트 다이어그램 — 정역학 폐형식(실측)
모멘트는 전단력의 수치적분이 아니라 **각 단면 z 좌측 자유물체의 정역학 폐형식**으로 산정한다.
즉 `M(z) = Σ(좌측 모든 작용력 × 팔길이)` 이며, 분포 지반반력은 블록별 닫힌식으로 적분:

```
등분포 반력 q (길이 z):     M(z) = −( q·z )·( z/2 )                   // 합력 q·z, 팔 z/2
                              (코드 4627:  (0 − z·dblMax_Reac_Right)·(z/2) )

삼각(선형변화) 반력:         M(z) = −( ½·base·h )·( base/3 )           // 합력=면적, 팔 base/3
                              (코드 4643:  (0 − (L−z)·item2/2)·((L−z)/3) )

사다리꼴/다구간 반력:        좌측블록 + 링(ring)블록 중첩              // (코드 4672, 4676)
                              M = −[ A_left·(z − a/2) + A_ring·(z − a − b/2) + … ]

페데스탈/말뚝 집중반력 R_i:   M(z) += ± R_i·( z − pos_i )              // (코드 4699+ num29/num31…)
```

- 부호규약: 위로 작용하는 지반반력은 음(−) 모멘트 기여, 아래로 작용하는 기둥하중은 양(+) 기여.
- `dblMax_Reac_Left/Right/Ring` = 스트립 양단·링(중앙대) 최대 지반반력, `aryEachLeng[0,i]` = 구간장.
- `Plot_EachPoint_Dgn_Value()` 가 각 점의 설계값을 플롯/저장하고,
  부호에 따라 **정(+)모멘트(하부인장 → 하부철근)** / **부(−)모멘트(상부인장 → 상부철근)** 로 분리.

> 참고: 전단력(§3.4)은 전진적분(스텝 누적)으로, 모멘트(§3.5)는 폐형식 정역학으로 산정하는
> **혼합 방식**이다. 두 결과는 `dM/dz = V` 로 서로 정합한다.

### 3.6 임계단면 추출 — `FindaryCritPtMomentCheck` / `FindaryCritPtShearCheck`
- **모멘트 임계단면**: 기둥(페데스탈) 전면(face) — ACI 규정. 그 위치의 M 을 설계모멘트로 채택.
- **전단 임계단면**: 1방향 전단은 d, 2방향(punching)은 d/2 떨어진 위치.
- 결과를 `aryCritPtMomentCheck`, `aryCritPtShearCheck` 에 저장.

### 3.7 캔틸레버 설계 — `Main_Procedure_CANTIL2` → `Shear_Force_Moment4Cantil` → `Extrack_Max_Value4CANTIL`
기초 돌출부(edge cantilever)에 대해 좌/우 각각 전단·모멘트 산정 후 최대값 추출:
`aryDgnShearLeft/Right`, `aryDgnMomentLeft/Right` → `CantilShear`, `CantilMoment`.
(현재 복원판 STABILITY 모듈의 캔틸레버 근사식이 바로 이 단계를 단순화한 것.)

### 3.8 CRSI 옵션 — `CheckMultiPile_CRSI`, `CRSIOption`
CRSI(Concrete Reinforcing Steel Institute) 방식: 다중말뚝캡에서 전단/모멘트 임계위치
(`ShearLocation` = Top/Bottom/Left/Right)와 값을 별도 산정해 `PedestalInfo_CRSI` 에 저장.

---

## 4. 결과 구조 — `Matrix.Result` (설계로 넘어가는 값)

| 필드 | 의미 |
|---|---|
| `X_Strip_Pedestal`, `Y_Strip_Pedestal` | 방향별 스트립-페데스탈 정보 |
| `Max_Moment[3]`, `Min_Moment[3]` | 정/부 최대모멘트 (설계모멘트) |
| `DgnMoment` (List<double[,]>) | 임계단면 설계모멘트 분포 |
| `CantilShear`, `CantilMoment` | 캔틸레버 전단·모멘트 |
| `Each_Shear_Result`, `Each_Moment_Result` | 전 구간 SFD/BMD |
| `MaxShear_at_Point`, `MaxMoment_at_Point` | 점별 최대 |
| `Max_Reac_Left/Right/Ring` | 최대 지반반력 |
| `LeftPileReaction`, `RightPileReaction`, `PileArrayResult` | 말뚝반력 |
| `PedestalInfo_CRSI` | CRSI 임계값 |

이 `Max_Moment` / `DgnMoment` 가 **Rebar 설계(휨철근 AsReq)** 의 입력(Mbot-X/Y, Mtop-X/Y)이 된다.

---

## 5. `zFem.dll` — 판 휨해석(Flexible) 결과 자료구조

Mat 기초를 **판(Plate) FEM** 으로 풀 때의 결과 컨테이너:
- `zFemPlate` (J1~J4 4절점 판요소), `zFemPlateProp`(두께/지반스프링).
- `zFemPlateStress` : 코너별 `m_dVal1~4[14]` — 14 성분(FXX,FYY,FXY, **MXX,MYY,MXY**, VXX,VYY, 주응력 등). `Set_Coner_Value(double[56])` = 4코너×14.
- `zFemResult.m_PlStrLc / m_PlStrCo / m_PlStrMax` : 하중케이스별/조합별/최대 판응력.
- `zFemSupport_Foundatioin` : 기초(Winkler 스프링) 지지.
- UI(`Form_FEM`)는 `PlateStreeType.MX/MY`, `PlateStreeMax.MX_Max/Min, MY_Max/Min` 로 등고선 렌더링.

> **강성법(Rigid, 스트립)** = `PEDASFEM.Matrix` 경로(설계모멘트 산정),
> **연성법(Flexible, 판 FEM)** = `zFem`+`Frame3D` 쉘 경로(판응력 MX/MY 등고선).
> 두 경로 모두 지반은 Winkler 스프링.

---

## 6. 복원판 반영 — 구현 완료 (`PEDAS_FEMStrip.html`)

본 역설계를 바탕으로 오프라인 복원판에 **독립 재구현한 스트립 FEM 솔버**를 구현했다
(표준 변위법·공개 정식화만 사용, 벤더 바이너리/난독화 코드 미복제).

### 6.1 구현한 해석 방법 ↔ PEDAS ShearMomentMethod 매핑
| 복원판 Method | PEDAS 대응 | 엔진 |
|---|---|---|
| **A — Shallow (BEF Winkler)** | Method_A (소일 분포반력) | Hermite 보요소 + Winkler 정합행렬 `kf=ks·b`, `K·u=F` 직접해(Gauss) |
| **A — Shallow (Rigid 선형압)** | Method_A (강성/선형압) | 사다리꼴 지반압 → 좌측 힘의 모멘트 폐형식(§3.5) |
| **B — Pile Cap (말뚝+소일 FEM)** | Method_B/User | BEF 소일스프링 **+ 말뚝 점스프링 `kp`** 동시 조립(FEM) |
| **C — Pile Cap (말뚝전용 강성군)** | Method_C | 강성 말뚝군 `R_i=Fz/n ± M·e_i/Σe²` → 정역학 SFD/BMD(소일 무시) |

### 6.2 구현 범위
1. **1D 보-on-탄성지반 스트립 솔버**: n요소 Hermite 보 + Winkler 기초 정합행렬 조립,
   Gauss 소거 직접해 → 변위·반력·요소단부력 → SFD(요소력) / BMD.
2. **다중 페데스탈**: 임의 개수 기둥(위치·Fz·Mx·My)을 스트립 축에 투영해 절점하중/절점모멘트로 적용.
3. **말뚝배치(pileArray)**: Method C 강성 말뚝군 반력식, Method B 말뚝 점스프링.
4. **X/Y 2방향 스트립**: 각 방향 포락 → 단위폭 설계모멘트 `MbotX/Y, MtopX/Y`.
5. **전 하중조합 포락** → 지배 설계모멘트를 `pedas_design_moments` 버스에 **엔진 산정값**으로 저장 → Rebar 자동 연계.
   (Stability 의 안전율·지반반력 필드는 보존.)

### 6.3 검증 (Playwright, 콘솔 에러 0)
- **평형**: Σ지반/말뚝 반력 = ΣFz (오차 ≤ 0.1 kN) — A/B/C 전 방법.
- **솔버 교차검증**: 동일 집중하중에서 BEF 248.6 / Rigid 250.0 / 손계산 250.0 kN·m/m 일치.
- **Method C**: 대칭 2말뚝에서 각 1000 kN(= Fz/2), 중앙모멘트 = 말뚝반력×팔 손계산 일치.
- **Method B**: 말뚝 점스프링과 소일스프링이 강성비로 하중 분담, 평형 유지.
- **연계**: 지배 모멘트가 Rebar `mBotX` 입력으로 자동 반영(702.5 kN·m/m 확인).

### 6.4 향후 확장 여지
- 임계단면을 전-스트립 최대(현재, 보수적)에서 **기둥 전면(face) 값**으로 정밀화.
- 다중 페데스탈 전조합 시 현재 **수직하중 비례 스케일**(근사) → 조합별 per-페데스탈 하중 연계로 정밀화.
- 2방향 스트립법 → **판(plate) FEM**(zFem 연성법) 경로 추가.

---

## 7. 분석 대상 바이너리 (참고)

| 파일 | 크기 | 역할 |
|---|---|---|
| `FEM_Foundation.exe` | 482 KB | UI 셸(폼·메시·렌더) |
| `PEDASFEM.dll` | 138 KB | **설계 모멘트 엔진**(`Matrix`) — 본 보고서 핵심 |
| `Frame3D.dll` | 792 KB | **FEM 해석 엔진**(Huensystem, Winkler) |
| `zFem.dll` | 333 KB | 모델/결과 자료구조(판응력 MX/MY) |
| `zFem_STR.dll` / `PEDAS_STR.Fem.dll` | 337/213 KB | 구조(STR) 측 래퍼 |

> 모든 수치·수식은 디컴파일 분석에서 **구조와 공개 API** 로부터 복원한 것이며,
> 고객 프로젝트 데이터·벤더 소스코드는 저장소에 포함하지 않는다.

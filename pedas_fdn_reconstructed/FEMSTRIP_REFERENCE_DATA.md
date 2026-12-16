# Strip FEM — 다중 페데스탈·말뚝 REFERENCE DATA

> `PEDAS_FEMStrip.html` 의 다중 페데스탈·말뚝 입력방법과 해석결과 참조.
> 모듈 좌측 **Reference Example** 버튼으로 아래 데이터를 즉시 불러와 결과를 볼 수 있습니다.

## 입력 방법 (다중 페데스탈)

1. **Method** 선택 — A(얕은기초 소일) / B·C(말뚝캡). B·C 선택 시 말뚝 입력표가 나타납니다.
2. **Geometry** — 기초 Lx·Ly·두께 hf, 기둥폭 cx·cy(전면 임계단면 계산용).
3. **Pedestals 표** — `+ 추가` 로 행을 늘리고 각 기둥의 `Name, X, Y, Fz, Mx, My` 입력.
   위치 X·Y 는 기초 좌하단(0,0) 기준 [m], Fz 하향(+) [kN].
4. **Piles 표**(B·C) — `+ 추가` 로 말뚝 `Name, X, Y` 입력.
5. **현재상태 해석** = 표 그대로 1회 해석 / **전조합 산정** = Load Combination 전조합 포락 → Rebar 전달.

> 설계모멘트는 **기둥 전면(face) 임계단면** 기준(기둥폭 내부 첨두 제외, ACI/KDS). 단위 kN·m/m.

---

## 예제① 2주상 복합기초 (Combined Footing) — Method A (BEF Winkler)

**입력**
| 항목 | 값 |
|---|---|
| 기초 | Lx=6.0 · Ly=2.5 · hf=0.9 m / fck=27 MPa / ks=35,000 kN/㎥ / 자중 포함 |
| 기둥폭 | cx=cy=0.7 m |

| Pedestal | X(m) | Y(m) | Fz(kN) | Mx | My |
|---|---|---|---|---|---|
| C1 | 1.5 | 1.25 | 1800 | 0 | 60 |
| C2 | 4.5 | 1.25 | 1400 | 0 | −40 |

**결과**
| 방향 | 스트립 L×b (m) | +M bot (kN·m/m) | −M top (kN·m/m) |
|---|---|---|---|
| X | 6.00 × 2.50 | **184.8** | 0.5 |
| Y | 2.50 × 6.00 | **86.3** | 0.1 |

- 평형: Σ지반반력 = 3,524 kN = ΣFz(3,200) + 자중(324) ✓

---

## 예제② 3주상 Mat 기초 — Method A (BEF Winkler)

**입력**
| 항목 | 값 |
|---|---|
| 기초 | Lx=9.0 · Ly=3.0 · hf=1.0 m / fck=24 MPa / ks=25,000 kN/㎥ / 자중 포함 |
| 기둥폭 | cx=cy=0.8 m |

| Pedestal | X(m) | Y(m) | Fz(kN) | Mx | My |
|---|---|---|---|---|---|
| C1 | 1.5 | 1.5 | 1200 | 0 | 0 |
| C2 | 4.5 | 1.5 | 2000 | 0 | 0 |
| C3 | 7.5 | 1.5 | 1200 | 0 | 0 |

**결과**
| 방향 | 스트립 L×b (m) | +M bot (kN·m/m) | −M top (kN·m/m) |
|---|---|---|---|
| X | 9.00 × 3.00 | **320.9** | 0.6 |
| Y | 3.00 × 9.00 | **98.4** | 0.1 |

- 평형: Σ지반반력 = 5,048 kN = ΣFz(4,400) + 자중(648) ✓
- 중앙기둥(2000kN)과 양단기둥(1200kN) 사이 스팬·기둥 모멘트 분포가 BMD 에 나타남.

---

## 예제③ 4말뚝 Cap — Method C (말뚝전용 강성군)

**입력**
| 항목 | 값 |
|---|---|
| 기초 | Lx=3.6 · Ly=3.6 · hf=1.1 m / fck=30 MPa / 소일 무시 |
| 기둥폭 | cx=cy=0.9 m |

| Pedestal | X(m) | Y(m) | Fz(kN) | Mx | My |
|---|---|---|---|---|---|
| COL | 1.8 | 1.8 | 3200 | 120 | 180 |

| Pile | X(m) | Y(m) |
|---|---|---|
| P1 | 0.6 | 0.6 |
| P2 | 3.0 | 0.6 |
| P3 | 0.6 | 3.0 |
| P4 | 3.0 | 3.0 |

**결과**
| 방향 | 스트립 L×b (m) | +M bot (kN·m/m) | −M top (kN·m/m) |
|---|---|---|---|
| X | 3.60 × 3.60 | **317.7** | 50.0 |
| Y | 3.60 × 3.60 | **322.9** | 33.3 |

- 말뚝반력(X-strip 투영) ≈ 763 / 838 kN — 모멘트 180(My)에 의한 편심분포.
  (강성 말뚝군식 R=Fz/n ± M·e/Σe²)
- 평형: Σ말뚝반력 = 3,200 kN = ΣFz ✓

---

## 검증 요약

| 항목 | 결과 |
|---|---|
| 평형 (Σ반력=ΣFz) | 3예제 모두 성립 (자중 포함 시 ΣFz+자중) |
| 기둥 전면 임계단면 | 중앙첨두 → 전면값 축소 확인 (예: 단일기둥 250→134 kN·m/m, 손계산 q·Lc²/2 일치) |
| 솔버 교차검증 | BEF 248.6 / Rigid 250.0 / 손계산 250.0 kN·m/m |
| Rebar 연계 | 지배 설계모멘트 pedas_design_moments 저장 → Rebar 자동 로드 |

> 수치는 복원판 엔진(표준 변위법·강성 말뚝군) 산정값이며, 명시 근사입니다.

---

## 원본 Multi Point Loading 입력 ↔ 복원판 입력 매핑

원본 PEDAS에서 **다중 페데스탈**은 장비입력 창의 `Analysis Type : Multi Point Loading` 에서
점하중 오브젝트(Point Load Object)를 여러 개 추가해 입력합니다. 각 점 = 1 조인트 = 1 페데스탈(지지점)이며,
하나의 기초판(Mat)을 공유합니다. 복원판 `PEDAS_FEMStrip.html`의 Pedestals 표가 이에 1:1 대응합니다.

### 개념도 — 2D 평면

![Multi Point Loading 2D 평면](multipoint_2d.svg)

한 기초판 위에 P1·P2·P3 세 점(페데스탈)이 놓이고, 각 점을 X-X / Y-Y 방향 지지점으로 등록하면
그 방향의 다지점 설계스트립이 구성됩니다(원본: *Add Selected Pedestal(s) to Section X-X Support Point*).

### 개념도 — 3D 아이소메트릭

![Multi Point Loading 3D](multipoint_3d.svg)

세 페데스탈 기둥이 하나의 기초판을 공유하고, 각 하중(Fz, M)이 판을 통해 Winkler 지반스프링(BEF)으로
전달됩니다. 평형: **ΣFz = Σ지반반력**(자중 포함 시 ΣFz + 자중).

### 입력 항목 대응표

| 원본 PEDAS (Multi Point Loading) | 복원판 FEMStrip | 비고 |
|---|---|---|
| `Analysis Type : Multi Point Loading` 선택 | Method A/B/C 선택 | 얕은기초=A, 말뚝캡=B/C |
| `Add New Point Load Object` (점 추가) | Pedestals 표 **+추가** 버튼 | 1 점 = 1 행 |
| `Edit Point Loading` / `Delete Load Point` | 행 편집 / **✕** 삭제 | |
| 점 위치 X, Y | **X, Y** 열 (m) | 기초판 기준 좌표 |
| `ColSize_B` / `ColSize_H` (기둥폭) | **cx / cy** (전역) | 기둥전면(face) 임계단면 |
| 하중 `Fz` (수직) | **Fz** 열 (kN) | |
| 하중 `Mx` / `My` (모멘트) | **Mx / My** 열 (kN·m) | |
| `One Point Load at Pedestal Center` | 중심 1점 적용(기본) | |
| `Equivalent Point Loads within Pedestal Perimeter` | 기둥전면 포락(cx·cy 내부 첨두 제외) | ACI/KDS 임계단면 |
| `Add Selected Pedestal(s) to Section X-X Support Point` | `stripSolve('X', …)` 자동 지지점 구성 | `isSupportDirX_Used`, CenterX 정렬 |
| `Add Selected Pedestal(s) to Section Y-Y Support Point` | `stripSolve('Y', …)` | CenterY 정렬 |
| 기초판 Lx·Ly·hf, 지반계수 ks | Geometry Lx·Ly·hf + Material ks | |
| 다방향 설계스트립(column/middle strip) | **nX·nY 폭 분할수** | 밴드별 트리뷰터리 스트립 |

### 원본 데이터 모델(역설계 확인)

```
FdnInfo (기초)
 └ GetPedestalList_Info() : List<FdnPedInfo>      ← 다중 페데스탈
      └ JointList_info : List<Joint>              ← 점(조인트)
           · X, Y, Z, ColSize_B, ColSize_H
           · ParentEquipment.ModelType            ← Multi_Point_Loading → Miscellaneous
DB: TB_FDN_JOINT (JointNo, X, Y, Z, ColSize_B/H, JointType, EquipmentID)
    TB_FDN_JOINT_PED_REL (JointNo → PED_ID)        ← 조인트↔페데스탈 연결
```

> **요약** — Multi Point Loading은 "장비 형상에 얽매이지 않고 한 기초에 임의의 다중 지지점(페데스탈)을
> 수동 입력"하는 범용 해석타입입니다. (Package·Pump·PEDAS_Structure 타입도 다중 페데스탈을 자동 생성.)
> 복원판에서는 Pedestals 표에 행을 추가하는 것이 동일한 입력 행위입니다.

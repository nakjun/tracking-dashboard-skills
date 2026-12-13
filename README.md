# Tracking Dashboard

학습 로그와 검증 결과를 읽어 실시간 모니터링 화면을 만드는 **Codex 스킬**입니다. Codex가 프로젝트의 로그 형식, 학습 방식, 평가 기준을 확인하고 데이터 수집기와 화면을 연결합니다.

흰 배경과 검은 글씨, Pretendard를 적용한 한국어 템플릿을 제공합니다. 학습 코드나 데이터는 포함하지 않습니다. 화면을 사용하려면 프로젝트의 로그를 [API 형식](references/api.md)에 맞게 제공하는 서버가 필요합니다.

## 설치

Git과 Bash가 있는 환경에서 다음을 실행합니다.

```bash
git clone https://github.com/nakjun/tracking-dashboard-skills.git "$HOME/tracking-dashboard-skills"
bash "$HOME/tracking-dashboard-skills/install.sh"
```

설치 스크립트는 현재 저장소를 `~/.agents/skills/tracking-dashboard`에 심볼릭 링크로 연결합니다. 같은 이름의 기존 설치는 보존합니다. 저장소를 이동하면 링크가 끊어질 수 있습니다.

Codex에서 `/skills` 또는 `$`로 스킬을 찾습니다. 목록에 나타나지 않으면 Codex를 다시 시작하세요.

## 사용 예시

```text
$tracking-dashboard 이 프로젝트의 학습 로그를 확인하고 실시간 대시보드를 만들어줘.
학습 중인 프로세스는 그대로 두고 GPU별 사용률, 손실 추이, 검증 지표를 표시해줘.
검증 예측이 있으면 epoch별 혼동행렬과 ROC, PR 곡선도 보여줘.
```

```text
$tracking-dashboard 대시보드가 연결 중에 멈춰 있어.
정적 파일과 API 응답을 점검하고 브라우저에서 자동 갱신까지 확인해줘.
```

## 화면 구성

- **학습 현황**에서 모델과 시드, epoch 진행률, 학습률, 배치 손실, 경과 시간, GPU 사용률·메모리·온도·전력을 확인합니다.
- **검증 분석**에서 이진 분류의 AP, AUROC, BCE, 판정 기준별 혼동행렬과 분류 지표를 확인합니다. AP와 AUROC만 저장된 경우 혼동행렬을 복원하려면 검증 예측 또는 체크포인트 재추론이 필요합니다.
- **실험 비교**에서 모델과 시드별 학습 상태, 검증 성능 및 완료된 평가 결과를 비교하고 집계 CSV를 내려받습니다.

템플릿은 이진 분류를 예시로 사용합니다. 새 프로젝트에서는 실제 기록된 지표, 클래스, 표본 단위 및 모델 선택 기준에 맞춰 조정하세요. 원본 로그나 개별 예측은 로컬에 보관하고 브라우저에는 집계값만 전달합니다.

## 업데이트

```bash
git -C "$HOME/tracking-dashboard-skills" pull --ff-only
```

스킬과 템플릿이 갱신됩니다. 이미 다른 프로젝트에 생성한 대시보드는 그대로 유지됩니다.

## 연결 점검

저장소의 루트에서 Python 3로 실행합니다. 포트와 필수 응답 키는 실제 서비스에 맞게 바꾸세요.

```bash
python3 scripts/check_dashboard.py http://127.0.0.1:8794/ --api /api/live --require runs
```

점검 도구는 HTML, 연결된 JavaScript와 CSS, 사전 로드 글꼴 및 JSON 응답을 검사합니다. 화면 렌더링과 갱신은 브라우저에서 별도로 확인합니다.

## 구성 파일

| 경로 | 내용 |
| --- | --- |
| [SKILL.md](SKILL.md) | Codex 실행 지침 |
| [agents/openai.yaml](agents/openai.yaml) | 스킬 이름 및 호출 예시 |
| [assets/](assets/) | 반응형 화면 템플릿과 로컬 글꼴 |
| [references/api.md](references/api.md) | 실시간 데이터와 검증 결과의 API 형식 |
| [scripts/check_dashboard.py](scripts/check_dashboard.py) | 로컬 대시보드 응답 검사 |

글꼴은 [Pretendard](https://github.com/orioncactus/pretendard)이며 [SIL Open Font License 1.1](assets/Pretendard.LICENSE.txt)이 적용됩니다.

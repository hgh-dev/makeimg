# Prompt Studio

예시를 보며 한국어·영어 이미지 프롬프트를 조합하는 설치형 웹앱입니다. 이미지 생성, 자동 번역, 계정, 서버 데이터베이스, 기기 간 동기화는 사용하지 않습니다. 복사한 결과를 Draw Things, ComfyUI 등에서 사용하세요.

## 실행

Node.js 22.12 이상에서 저장소 루트에서 실행합니다.

```sh
npm ci
npm run dev
```

오프라인 및 설치 기능은 프로덕션 빌드에서 확인합니다.

```sh
npm run build
npm run preview
```

터미널에 표시되는 localhost 주소를 엽니다. HTML 파일을 직접 여는 방식은 지원하지 않습니다.

## 사용 순서

1. 만들기에서 한국어 주제를 입력합니다. 영어 결과가 필요하면 영어 입력을 열어 직접 적습니다. 형식이 없는 자유 문장은 번역되지 않습니다. 누락된 언어의 입력은 결과에서 제외되며 경고가 표시됩니다.
2. 세부 설정에서 배경과 계절 등을 선택합니다. 인물 추가로 만든 각 인물은 별도의 외모·의상·자세·행동 정보를 가집니다. 비어 있는 인물은 결과에서 생략합니다.
3. 스타일, 품질과 구도, 색감과 분위기의 카드를 엽니다. 카드 전체를 눌러 즉시 선택하고 다시 눌러 해제합니다. 직접 입력은 현재 작업에만 추가됩니다. 검색은 양쪽 언어를 지원합니다. Esc 또는 닫기로 돌아갑니다.
4. PC 오른쪽 또는 모바일 상단에서 언어를 바꾸고 복사합니다. 네거티브 프롬프트는 따로 복사합니다. 모바일에서는 결과를 펼치면 상세 조작이 보입니다.
5. 저장 또는 프리셋 저장으로 전체 설정과 두 언어의 원문을 보관합니다. 목록의 항목을 누르면 주제와 인물까지 복원합니다. 수정 후 같은 종류로 저장하면 기존 항목 수정과 새 복사본 저장을 고를 수 있습니다. 연필로 이름을 변경합니다.
6. 키워드 관리에서 새 키워드를 추가하고 이미지를 선택합니다. 표현을 비우면 해당 언어의 명칭을 사용합니다. 등록 후 카테고리는 참조 무결성을 위해 고정됩니다. 사용자 키워드를 변경하면 불러온 작업에 반영되며 삭제하면 해당 표현이 제외됩니다. 보관함의 저장 당시 원문은 유지됩니다.
7. 설정에서 JSON으로 백업합니다. 브라우저 데이터 삭제, 기기 변경, 호스트 변경 전 내보내세요. 이미지와 개인 입력을 포함한 평문 파일이므로 안전하게 보관하세요. 가져오기는 검증과 확인 후 현재 데이터를 교체합니다.

## 구현 구조

| 경로 | 역할 |
| --- | --- |
| src/App.vue | 메인 편집기, 인물, 결과, 선택창, 보관함, 프리셋, 키워드 관리, 설정 |
| src/model.ts | TypeScript 데이터 모델, 조합·중복 제거·누락 검사, IndexedDB 입출력과 검증 |
| src/catalog.json | 36개 카테고리와 기본 키워드 224개 |
| src/style.css | 반응형 화면, 다크 모드 |
| public/img | WebP 예시와 SVG 설명 도식 |
| public/logo.svg, public/icon*.png | 앱 로고와 설치용 아이콘 |
| vite.config.ts | Vue 3, Vite, PWA 매니페스트와 Workbox 사전 캐싱 |
| tests/ | Playwright 시나리오와 Chromium 설치 확인 |
| .github/workflows/pages.yml | 빌드와 브라우저 테스트 및 공개 사이트 검증 |

기본 키워드는 고유 id, 카테고리 c, 명칭 k/e, 프롬프트 ko/en, 설명 d/descEn, 이미지 img, 배타 그룹 group을 가집니다. 단일·복수 선택은 카테고리의 multi로 정의합니다. 기존 ID를 변경하거나 재사용하지 마세요.

224개 중 223개에 총 187개의 서로 다른 자료를 연결했습니다. 비교 사진과 회화는 개발 중 생성해 개별 WebP로 저장했습니다. 구도선, 의상, 색상 팔레트, 렌즈 등은 자체 제작 SVG입니다. 동일한 특징이 보이는 예시는 여러 항목에 연결됩니다. 논바이너리 정체성은 외모로 판단할 수 없어 이미지 미등록으로 표시합니다. 예시는 이해를 돕는 자료이며 특정 모델의 실제 생성 결과나 광학 측정값을 보장하지 않습니다.

## 저장과 호환성

IndexedDB의 prompt-studio 버전 1에서 workspace 저장소의 current는 작성 상태, 인물, 설정, 보관함, 프리셋을 담습니다. keywords 저장소의 list는 사용자 키워드와 긴 변을 최대 640px로 줄인 이미지를 담습니다. 입력 결과는 즉시 계산하고 저장은 마지막 변경 후 약 240ms 뒤에 처리합니다. 종료 전 자동 저장됨 표시를 확인하세요. 저장 권한이나 용량 문제가 있으면 JSON 내보내기를 사용하세요.

백업 버전은 1입니다. 미지원 버전은 덮어쓰지 않습니다. 이후 스키마를 바꿀 때는 버전별 변환과 복원 테스트를 추가하세요. 서비스 워커는 정적 자산만 관리합니다. 기기·브라우저·출처별 저장이며 같은 출처의 여러 탭을 동시에 편집하면 마지막 저장이 반영될 수 있습니다.

## 검증

```sh
npx playwright install chromium
npm run build
npm test
```

테스트는 /makeimg/ 하위 경로에 별도 미리보기 서버를 시작합니다. 설치 검사는 npm run preview를 실행한 상태에서 다른 터미널에서 npm run test:install을 실행합니다. 기본 주소는 http://localhost:4173/ 입니다. 필요하면 APP_URL과 CHROMIUM 환경 변수로 주소와 브라우저 경로를 지정합니다. 설치 검사는 Chromium의 실험적 CDP PWA 명령을 사용합니다.

## 배포와 설치

1. 현재 저장소의 Pages는 gh-pages 브랜치 루트에서 배포합니다. main은 소스와 테스트를 관리하며 main에 푸시하는 것만으로 공개 빌드는 교체되지 않습니다.
2. 변경 시 npm run build와 npm test를 통과한 뒤 아래 명령으로 정적 파일을 갱신합니다. 새 임시 작업 트리에 기존 배포 브랜치를 받아 빌드 결과를 반영하고 일반 푸시합니다. 브랜치에는 배포 파일만 두세요.

```sh
git fetch origin gh-pages
git worktree add --detach ../makeimg-pages origin/gh-pages
rsync -a --delete --exclude=.git --exclude=.nojekyll dist/ ../makeimg-pages/
touch ../makeimg-pages/.nojekyll
git -C ../makeimg-pages add -A
git -C ../makeimg-pages commit -m "Publish Prompt Studio"
git -C ../makeimg-pages push origin HEAD:gh-pages
git worktree remove ../makeimg-pages
```

3. GitHub의 pages build and deployment 작업 완료 후 https://hgh-dev.github.io/makeimg/ 에서 확인합니다. Actions → Pages → Run workflow로 main에서 공개 사이트 검증을 다시 실행할 수 있습니다.
4. Chrome 또는 Edge 메뉴에서 앱 설치를 선택합니다. iPhone과 iPad에서는 Safari 공유 → 홈 화면에 추가를 사용합니다. 첫 접속 때 리소스 캐싱이 완료된 후 오프라인에서 다시 열 수 있습니다.

## 검증 범위

Chromium의 로컬 프로덕션 빌드와 320~1440px 화면 크기로 검사했습니다. 실제 폴더블 힌지, 모바일 키보드 및 iOS Safari의 동작은 실기기 확인이 필요합니다. GitHub 호스팅 공개 배포는 별도입니다. 단일 선택과 일부 상충 그룹은 자동 교체하지만 자유 문장의 의미 충돌은 판별하지 않습니다.

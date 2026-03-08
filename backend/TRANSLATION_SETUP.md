# 번역 기능 사용하기

이벤트 제목/요약을 한국어로 번역하려면 **Google Cloud Translation API**를 한 번만 설정하면 됩니다.

---

## 1단계: Google Cloud 준비

1. **Google Cloud Console** 접속  
   https://console.cloud.google.com/

2. **프로젝트 선택 또는 생성**
   - 상단에서 프로젝트 선택
   - 없으면 "새 프로젝트"로 하나 만든 뒤 선택

3. **Cloud Translation API 켜기**
   - 왼쪽 메뉴: **API 및 서비스** → **라이브러리**
   - "Cloud Translation API" 검색 → **사용** 클릭

4. **결제 계정**
   - Translation API는 사용량 제한 내에서는 무료 할당이 있음
   - 처음 사용 시 결제 계정 연결을 요구할 수 있음 (콘솔에서 안내 따르기)

---

## 2단계: 서비스 계정 키 받기

1. **API 및 서비스** → **사용자 인증 정보**
2. **+ 사용자 인증 정보 만들기** → **서비스 계정**
3. 서비스 계정 이름 입력 (예: `translation-app`) → **만들기**
4. 역할: **Cloud Translation API 사용자** (또는 "편집자") 선택 → **완료**
5. 방금 만든 서비스 계정 클릭 → **키** 탭
6. **키 추가** → **새 키 만들기** → **JSON** 선택 → **만들기**
7. JSON 파일이 PC에 다운로드됨 (이 파일을 안전한 폴더에 보관)

---

## 3단계: 백엔드에 설정 넣기

1. **반드시 `backend` 폴더 안에** `.env` 파일을 만듭니다.  
   (프로젝트 루트가 아니라 **backend** 폴더입니다.)

2. **`.env` 파일 만들기** (이미 있으면 열기)  
   `backend` 폴더에 `.env` 파일이 없으면 새로 만듭니다.

3. **아래 두 줄을 넣고, 값을 본인 환경에 맞게 수정**

   ```env
   GOOGLE_CLOUD_PROJECT=여기에_프로젝트_ID
   GOOGLE_APPLICATION_CREDENTIALS=C:\경로\다운로드한_키파일.json
   ```

   예시:
   - 프로젝트 ID: Cloud Console 상단에서 확인 (예: `my-project-123`)
   - 키 경로: 다운로드한 JSON 파일의 **전체 경로** (예: `C:\Users\kkh92\Downloads\my-project-123-abc.json`)

4. **저장** 후 백엔드를 다시 실행합니다.

---

## 4단계: 앱에서 확인

1. 터미널에서 백엔드 실행:
   ```bash
   cd backend
   npm run dev
   ```
2. 프론트엔드도 실행한 뒤, 지도/라이브 피드에서 **이벤트 하나 선택**
3. 오른쪽 **EVENT DETAIL** 패널에서 **「번역 보기」** 버튼 클릭
4. 제목·요약이 한국어로 바뀌면 설정이 완료된 것입니다.

---

## 문제 해결

| 증상 | 확인할 것 |
|------|------------|
| "Translation not configured" | `.env`에 `GOOGLE_CLOUD_PROJECT`가 있고, 백엔드를 **재시작**했는지 확인 |
| "Unable to read the credential file" | `GOOGLE_APPLICATION_CREDENTIALS` 경로가 실제 JSON 파일 경로와 **완전히 일치**하는지 확인 (띄어쓰기, 확장자 포함) |
| 403 / 권한 오류 | Cloud Translation API가 **사용** 상태인지, 서비스 계정에 **Translation API 사용자** 역할이 있는지 확인 |

---

## 번역 없이 쓰기

`GOOGLE_CLOUD_PROJECT`와 `GOOGLE_APPLICATION_CREDENTIALS`를 **설정하지 않으면** 번역 기능만 꺼지고, 나머지 대시보드는 그대로 동작합니다. 이벤트는 원문 그대로 보입니다.

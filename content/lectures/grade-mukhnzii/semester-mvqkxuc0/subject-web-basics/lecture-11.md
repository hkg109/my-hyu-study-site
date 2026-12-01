---
title: "11 · Next.js: 라우팅과 서버 렌더링"
description: "React만으로 부족한 것을 Next.js가 채우는 방법을 봅니다. 폴더 구조가 곧 주소가 되는 App Router(FORIF의 /studies/list, /studies/detail/[study_id]), 공통 틀 layout, loading·error 화면, 그리고 서버에서 미리 그려 보내는 서버 렌더링을 정리합니다."
order: 11
published: true
duration: 35
tags: [웹개발, Next.js, App Router, 라우팅, 동적 경로, layout, 서버 렌더링, SSR]
objectives:
  - Next.js가 React에 더해 주는 것(라우팅, 서버 렌더링, 서버 기능)을 말한다.
  - App Router의 폴더 구조를 보고 어떤 주소가 생기는지 읽는다.
  - 동적 경로([study_id])가 무엇이고 페이지에 어떻게 전달되는지 설명한다.
  - layout·loading·error 파일의 역할과 서버 렌더링의 장점을 설명한다.
---

## 이 강의를 읽으면

> [!CONCEPT]
> **한 문장 목표:** FORIF 프론트엔드 폴더를 보고 **"이 파일이 어느 주소의 화면인지"** 찾아갈 수 있다.

React는 **화면 조각**을 잘 만들어요. 그런데 사이트를 만들려면 더 필요한 게 있어요. 주소마다 다른 페이지 보여 주기, 첫 화면 빨리 보여 주기, 서버에서 데이터 받아 오기 같은 거요. 이걸 채워 주는 게 **Next.js**예요. FORIF의 web과 admin은 둘 다 Next.js 앱이에요.

| React만 | + Next.js |
| --- | --- |
| 화면 조각(컴포넌트) | ✓ 그대로 |
| 주소별 페이지 | **폴더만 만들면 주소가 생김** (라우팅) |
| 첫 화면 | **서버에서 미리 그려서** 빠르게 |
| 서버 일 | **서버 코드도 같은 프로젝트에** (①-12, ②-5) |

## 1. 폴더가 곧 주소: App Router

[![app 폴더 아래 studies/list/page.tsx는 /studies/list 주소가 되고, studies/detail/[study_id]/page.tsx는 /studies/detail/12처럼 바뀌는 주소가 되며, layout.tsx는 공통 틀이 되는 그림](/materials/diagrams/web-11-app-router.svg)](/materials/diagrams/web-11-app-router.svg)

*그림 1 · FORIF web의 폴더와 주소 — 누르면 크게 볼 수 있습니다.*

Next.js의 **App Router**에서는 `app` 폴더 안의 폴더 이름이 그대로 주소가 돼요. 실제 FORIF web의 페이지 중 몇 개를 보면 이래요.

| 폴더 안의 파일 | 주소 | 화면 |
| --- | --- | --- |
| `app/page.tsx` | `/` | 홈 |
| `app/studies/list/page.tsx` | `/studies/list` | 스터디 목록 |
| `app/studies/detail/[study_id]/page.tsx` | `/studies/detail/12` 등 | 스터디 상세 |
| `app/studies/create/page.tsx` | `/studies/create` | 스터디 개설 |
| `app/my/page.tsx` | `/my` | 마이페이지 |
| `app/support/announcements/page.tsx` | `/support/announcements` | 공지사항 목록 |
| `app/hackathon/page.tsx` | `/hackathon` | 해커톤 |

> **폴더 이름 = 주소 조각 · page.tsx = 그 주소의 화면**

> [!ASK]
> page.tsx가 꼭 있어야 해요? 폴더만 있으면 안 되고요?
>
> **page.tsx가 있는 폴더만 실제 주소가 돼요.** 폴더는 "길", page.tsx는 "그 길 끝의 집"이에요. 그래서 `app/studies/` 폴더 바로 아래에 page.tsx가 없으면 그 폴더 자체는 페이지가 되지 않아요. 실제로 FORIF의 스터디 목록 화면은 `studies/list/page.tsx`, 즉 `/studies/list`예요. 주소를 보고 파일을 찾을 때, 파일을 보고 주소를 알 때 이 규칙만 알면 돼요.

## 2. 바뀌는 칸: 동적 경로

스터디는 수십 개인데, 상세 페이지 폴더를 스터디마다 만들 수는 없겠죠. 그래서 **대괄호 폴더**를 써요.

```text
app/studies/detail/[study_id]/page.tsx
```

`[study_id]`는 **"여기에 무엇이든 올 수 있는 칸"**이에요. `/studies/detail/12`로 들어오면 `study_id = "12"`, `/studies/detail/37`이면 `study_id = "37"`이 페이지에 전달돼요. 페이지는 그 번호로 API에 상세 정보를 요청해요(`GET /api/v1/studies/12`).

> [!ASK]
> 주소에 있는 번호를 바꿔서 남의 것을 보면 어떡해요?
>
> 정말 중요한 질문이에요. 공개 스터디 상세처럼 **누구나 봐도 되는 것**이면 상관없어요. 하지만 "내 신청서", "내 수료증"처럼 **본인만 봐야 하는 것**이면, 주소의 번호만 믿으면 안 돼요. 번호를 바꿔 남의 것을 보는 공격은 아주 흔해요. 그래서 **API 서버가 "이 번호의 주인이 지금 요청한 사람인가"를 반드시 확인**해야 해요. FORIF도 본인 활동 API는 `/users/me/...`처럼 "나"를 기준으로 만들고, 서버에서 소유권을 검사해요. 권한 강의(②-12)에서 자세히 봐요.

## 3. 공통 틀: layout

거의 모든 페이지에 **같은 머리(메뉴)와 바닥**이 있어요. 이걸 페이지마다 넣지 않고 `layout.tsx`에 한 번만 써요.

```text
app/layout.tsx          ← 모든 페이지를 감싸는 틀 (메뉴, 바닥)
app/my/page.tsx         ← 틀 안에 들어가는 내용
```

> [!NOTE]
> layout은 **액자**, page는 **사진**이에요. 사진(page)을 바꿔 끼워도 액자(layout)는 그대로 있어요. 그래서 페이지를 이동할 때 메뉴는 다시 그려지지 않고 내용만 바뀌어, 빠르고 부드러워요. 폴더 안에 layout을 또 두면 "그 폴더 아래 페이지들만의 틀"도 만들 수 있어요. admin의 대시보드 화면들이 같은 옆 메뉴를 쓰는 것이 그런 경우예요.

## 4. 기다릴 때와 실패할 때: loading, error

같은 폴더에 정해진 이름의 파일을 두면 Next.js가 알아서 써요.

| 파일 | 언제 보이나 |
| --- | --- |
| `page.tsx` | 정상 화면 |
| `layout.tsx` | 감싸는 틀 |
| `loading.tsx` | **데이터를 기다리는 동안** (뼈대 화면, 빙글빙글) |
| `error.tsx` | **오류가 났을 때** ("문제가 생겼어요, 다시 시도") |
| `not-found.tsx` | **없는 주소·없는 데이터일 때** (404) |

> [!ASK]
> loading이랑 error를 안 만들면 어떻게 돼요?
>
> 기다리는 동안 화면이 멈춘 것처럼 보이거나, 오류가 나면 기본 오류 화면(또는 하얀 화면)이 떠요. 사용자는 "고장 났나?" 하고 떠나요. ①-7에서 "실패 처리를 빼먹는 게 AI의 흔한 실수"라고 했죠? 페이지 단위에서도 마찬가지예요. AI에게 새 페이지를 시킬 때 **"로딩 화면과 오류 화면도 만들어 줘"**를 같이 말하세요.

## 5. 서버 렌더링: 서버가 미리 그려서 보낸다

①-5에서 "앱 방식만 쓰면 첫 화면이 늦게 뜬다"고 했어요. Next.js는 기본적으로 **서버에서 HTML을 미리 완성해서** 보내요.

| | 브라우저에서 그리기 (React만) | 서버에서 그리기 (Next.js 기본) |
| --- | --- | --- |
| 처음 받는 것 | 거의 빈 HTML + 큰 JS | **내용이 다 들어간 HTML** |
| 첫 화면 | JS를 받고 실행한 뒤에야 보임 | **바로 보임** |
| 검색 엔진 | 내용을 못 읽을 수 있음 | **읽을 수 있음** |
| 데이터 받기 | 브라우저 → API (토큰이 브라우저에) | **서버 → API** (토큰·비밀을 서버에 둘 수 있음) |

> [!CONCEPT]
> **서버 렌더링 (Server-Side Rendering, SSR)** — 요청이 오면 서버가 데이터를 받아 **완성된 HTML을 만들어** 보내는 방식. 그 뒤 브라우저가 JS를 받아 버튼 등을 살아 움직이게 만든다(이 과정을 hydration이라고 함).

> [!ASK]
> 그럼 미리 만들어 둘 수도 있어요? 요청 올 때마다 만들면 느리잖아요.
>
> 네. Next.js는 **언제 만들지**도 고를 수 있어요. 바뀌지 않는 페이지(이용약관 `/terms`)는 **미리 만들어 두고(정적 생성)** 그대로 보내고, 사람마다 다른 페이지(마이페이지 `/my`)는 **요청마다 만들고**, 가끔 바뀌는 페이지는 **만들어 둔 걸 주기적으로 새로 고치기**도 해요. 이걸 **캐시**로 조절하는데, 성능 강의(②-13)에서 다시 봐요.

## 6. AI에게 페이지를 시킬 때

| 정해 줄 것 | 예 |
| --- | --- |
| **주소** | "`/studies/detail/[study_id]`에" |
| **데이터** | "`GET /api/v1/studies/{studyId}`로 받아서" |
| **누가 볼 수 있나** | "로그인 안 해도 볼 수 있음" / "로그인 필요, 아니면 /signin으로" |
| **기다릴 때·실패할 때** | "loading은 카드 모양 뼈대, 없는 스터디면 not-found" |
| **어디까지 서버에서** | "데이터는 서버에서 받아 오고, 신청 버튼만 Client로" (다음 강의) |

## 7. 정리

> [!BOARD]
> ==blue:App Router== 폴더 = 주소, `page.tsx` = 화면 · ==blue:[study_id]== 바뀌는 칸 (번호만 믿지 말고 서버가 주인 확인) · ==blue:layout== 공통 틀(액자) · ==blue:loading / error / not-found== 기다림·실패·없음 · ==blue:서버 렌더링== 서버가 완성된 HTML을 보내 첫 화면이 빠름

## 확인 문제

> [!QUIZ]
> FORIF web에서 `app/studies/detail/[study_id]/page.tsx` 파일이 담당하는 주소는?
>
> **A.** `/studies`
>
> **B.** `/studies/detail`
>
> **C.** `/studies/detail/12`처럼 스터디 번호가 붙은 주소
>
> **D.** `/app/studies/detail`

> [!ANSWER]
> C. `/studies/detail/12`처럼 스터디 번호가 붙은 주소
>
> **해설** — 대괄호 폴더 `[study_id]`는 바뀌는 칸이라, 번호가 무엇이든 이 page.tsx가 맡는다. `app`은 주소에 들어가지 않고(D), page.tsx가 없는 폴더는 주소가 되지 않는다(A, B).

> [!QUIZ]
> 주소의 번호를 바꿔서 다른 사람의 신청서를 보려는 시도를 막으려면 어디서 무엇을 확인해야 하는가?

> [!ANSWER]
> **API 서버**에서, 요청한 데이터의 **주인이 지금 로그인한 사람인지(또는 볼 권한이 있는지)**를 확인해야 한다. 화면에서 번호를 숨기는 것으로는 막을 수 없다.

> [!QUIZ]
> 서버 렌더링이 브라우저에서 그리기보다 나은 점 세 가지를 쓰시오.

> [!ANSWER]
> ① 내용이 든 HTML이 바로 와서 **첫 화면이 빠르다** ② **검색 엔진이 내용을 읽을 수 있다** ③ 데이터를 서버에서 받아 **토큰·비밀 값을 브라우저에 노출하지 않을 수 있다**.

> [!FLASHCARD]
> Q: App Router에서 주소가 생기는 규칙은?
> A: app 폴더 안의 폴더 이름이 주소 조각이 되고, page.tsx가 있는 폴더만 실제 주소(화면)가 된다

> [!FLASHCARD]
> Q: layout · loading · error · not-found 파일의 역할은?
> A: layout 공통 틀, loading 기다리는 동안, error 오류가 났을 때, not-found 없는 주소·데이터일 때

---
title: "07 · 백엔드 계층"
description: "백엔드 코드가 왜 web·application·domain·infrastructure 네 층으로 나뉘는지 배웁니다. '12번 스터디 승인' 요청 하나가 각 층에서 무슨 일을 하는지 따라가고, 업무 규칙을 domain에 모으는 이유, 의존 방향 규칙, 그리고 AI에게 '어느 층에 넣을지'를 정해 주는 법을 FORIF로 정리합니다."
order: 7
published: true
duration: 35
tags: [웹개발, 백엔드, 계층, 컨트롤러, 서비스, 도메인, Spring, FORIF]
objectives:
  - web·application·domain·infrastructure 계층이 각각 맡는 일을 말한다.
  - 요청 하나가 계층을 지나며 처리되는 순서를 FORIF 승인 예로 설명한다.
  - 업무 규칙을 domain에 두고 바깥 기술과 떼어 놓는 이유를 설명한다.
  - 새 코드를 어느 계층에 넣어야 하는지 판단한다.
---

## 이 강의를 읽으면

> [!CONCEPT]
> **한 문장 목표:** 백엔드 폴더를 열었을 때 **"이 코드는 창구 일이니 web, 업무 규칙이니 domain"**처럼 어디에 무엇이 있는지 짐작할 수 있다.

②-1~②-6은 API를 **바깥에서** 봤어요. 이제 서버 **안으로** 들어가요. FORIF 백엔드는 Spring Boot(Java)로 만들었고, 코드가 네 층으로 나뉘어 있어요.

## 1. 왜 층을 나누나: 식당 다시 보기

②-1의 식당을 떠올려 봐요. 주방 안에서도 일이 나뉘어 있어요.

| 식당 | 백엔드 계층 | 하는 일 |
| --- | --- | --- |
| 홀 직원 | **web** (Controller) | 주문 받기, 주문서 형식 확인, 접시 내주기 |
| 주방장 | **application** (Service) | 요리 순서 정하기, 재료 꺼내 오라고 시키기 |
| 레시피 | **domain** | "이 요리는 이렇게 만든다"는 **규칙** 자체 |
| 창고·납품 업체 | **infrastructure** | 재료 보관(DB), 외부 업체 연락(Google·알림톡) |

> [!ASK]
> 작은 서버면 한 파일에 다 써도 되지 않아요?
>
> 처음엔 돼요. 그런데 FORIF처럼 API가 151개로 커지면 한 파일이 수천 줄이 되고, **"승인 규칙이 어디 있지?"**를 찾느라 시간을 다 써요. 층을 나누면
>
> - **찾기 쉽다** — 규칙은 domain, 주소는 web
> - **바꾸기 쉽다** — DB를 바꿔도 infrastructure만 고친다
> - **시험하기 쉽다** — 규칙(domain)은 DB 없이도 빠르게 테스트한다
>
> 바이브 코딩에서는 하나 더 있어요. **AI에게 "어디에 넣어"라고 정확히 말할 수 있어요.**

## 2. 요청 하나 따라가기: "12번 스터디 승인"

[![스터디 승인 요청이 web 계층 컨트롤러에서 application 계층 서비스, domain 계층 Study의 approve 규칙을 거쳐 infrastructure 계층 DB 저장으로 가는 흐름](/materials/diagrams/web-20-backend-layers.svg)](/materials/diagrams/web-20-backend-layers.svg)

*그림 1 · 요청 하나가 지나가는 네 층 — 누르면 크게 볼 수 있습니다.*

운영진이 `PATCH /api/v1/admin/studies/12/approve`를 보냈어요.

| 층 | FORIF 코드 | 하는 일 |
| --- | --- | --- |
| **web** | `StudyController` | 주소 받기 · 운영진 권한 확인 · 결과를 공통 봉투(②-3)에 담기 |
| **application** | `StudyService.approveStudy` | ① 지금이 멘토 심사 기간인지 확인 ② 12번 꺼내기 (없으면 `FOR022-404`) ③ `study.approve()` ④ 모집 상태 채우기 |
| **domain** | `Study.approve()` | **대기(PENDING)나 재신청(RE_APPLIED)일 때만** 승인 → 아니면 "잘못된 요청"(`FOR001-400`) |
| **infrastructure** | `StudyRepositoryImpl` | 바뀐 상태를 DB에 저장 (②-9) |

> [!ASK]
> "승인 가능한 상태인가" 검사를 왜 Service가 아니라 Study 안에 둬요?
>
> 승인은 운영진 화면에서만 일어나는 게 아닐 수 있어요. 나중에 "일괄 승인" 기능이나 자동 처리가 생기면, 규칙이 Service에 있을 경우 **새 기능마다 검사를 또 써야** 하고, 하나라도 빠뜨리면 거절된 스터디가 승인되는 구멍이 생겨요. 규칙이 **Study 자신 안에** 있으면 누가 어디서 `approve()`를 부르든 **같은 검사를 반드시 통과**해요. "레시피는 레시피 책에 한 번만" 적는 거예요.

> [!ASK]
> 그럼 Service는 뭘 하는 거예요? 규칙은 domain이 다 하잖아요.
>
> Service는 **일의 순서와 묶음**을 맡아요. "기간 확인 → 꺼내기 → 승인 → 모집 상태 채우기"는 **이번 요청에서 할 일의 목록**이지, 스터디 자체의 규칙은 아니에요. 또 Service는 이 일들을 **하나의 묶음(트랜잭션, ②-9)**으로 감싸서, 중간에 실패하면 전부 없던 일로 돌려요.

## 3. 의존 방향: domain은 바깥을 모른다

그림 1의 화살표를 보면 규칙이 하나 있어요.

> [!CONCEPT]
> **의존 방향 규칙** — 바깥 층(web, infrastructure)은 안쪽(domain)을 알지만, **domain은 바깥을 모른다.** domain 코드에는 HTTP, JSON, SQL, Google 같은 말이 나오지 않는다.

그럼 domain이 DB에 저장해야 할 땐? domain은 **"이런 기능이 필요하다"는 약속(인터페이스)**만 적어요.

| 위치 | 코드 | 뜻 |
| --- | --- | --- |
| domain | `interface StudyRepository { findStudyById(…) }` | "스터디를 번호로 찾는 기능이 필요해" (방법은 모름) |
| infrastructure | `class StudyRepositoryImpl implements StudyRepository` | "MySQL에서 JPA로 찾아 줄게" (방법) |
| domain | `interface GoogleOAuthClient { getEmailFromToken(…) }` | "표로 이메일을 알아내는 기능이 필요해" |
| infrastructure | `GoogleOAuthClientImpl` | "Google API를 불러서 해 줄게" (②-6) |

> [!ASK]
> 그냥 바로 MySQL 코드를 쓰면 되지, 약속을 따로 만드는 건 너무 번거롭지 않아요?
>
> 번거로운 대신 얻는 게 있어요. ②-1의 API와 **완전히 같은 생각**이에요. domain은 "찾아 줘"라는 **약속만** 알고 **방법(주방)**은 몰라요. 그래서
>
> - 테스트할 땐 진짜 DB 대신 **가짜 저장소**를 끼워 규칙만 빠르게 확인하고
> - Google 대신 다른 로그인을 붙여도 domain·application은 **그대로**예요.
>
> 모든 걸 이렇게 할 필요는 없지만, **바뀔 가능성이 있는 바깥 기술**(DB, 외부 API, 파일 저장소)은 약속 뒤에 숨기는 게 이득이에요.

> [!TRAP]
> ==red:Controller에 업무 규칙을 쓰는 것==이 가장 흔한 실수예요. "이미 승인됐으면 막기"를 Controller에 쓰면 **다른 창구**(일괄 처리, 스케줄러)에서는 그 검사가 빠져요. Controller는 **얇게** — 받고, 넘기고, 돌려주기만.

## 4. 어디에 넣을까: 판단표

| 이런 코드라면 | 이 층 |
| --- | --- |
| 새 API 주소, 요청 형식 검사, 응답 모양 | **web** |
| "A 하고 B 하고 C" 일의 순서, 트랜잭션 | **application** |
| "이 상태일 때만 가능", "정원 초과 금지" 같은 규칙 | **domain** |
| DB 조회·저장, 외부 API 호출, 파일 저장 | **infrastructure** |
| 시간마다 자동으로 도는 일 (모집 상태 갱신 등) | application (스케줄러가 Service를 부름) |

> [!ASK]
> 프론트엔드도 이런 계층이 있어요?
>
> 이름은 달라도 비슷한 생각이 있어요(①-12). FORIF 프론트는 **Server Component가 데이터·권한**, Client Component는 **화면 상호작용**, `packages/ui`는 **API·업무 규칙 없는 순수 화면 조각**, `packages/core`는 **API client와 타입**으로 나뉘어요. 결국 "**규칙은 한 곳에, 바깥 기술은 가장자리에**"는 프론트·백엔드 공통이에요.

> [!EXAMPLE]
> **AI에게 계층을 정해 주는 말**
>
> "스터디 정원이 차면 신청을 막는 규칙을 추가해 줘. **규칙은 domain의 Study(또는 신청 객체) 안에** 메서드로 넣고, application Service는 그 메서드를 부르기만 해. Controller에는 규칙을 쓰지 마. 실패하면 새 error_code를 추가하고 기존 형식(`FOR0xx-400`)을 따라 줘. domain 규칙에는 DB 없이 도는 단위 테스트를 붙여 줘."

## 5. 정리

> [!BOARD]
> ==blue:web==(창구: 주소·형식·권한·봉투) → ==blue:application==(일 순서·트랜잭션) → ==blue:domain==(업무 규칙) ← ==blue:infrastructure==(DB·외부 API·파일) · domain은 바깥을 모른다 → 약속(인터페이스)만, 방법은 infrastructure · ==red:Controller에 규칙 금지== · AI에게 "어느 층에"를 말해 준다

## 확인 문제

> [!QUIZ]
> "대기 또는 재신청 상태의 스터디만 승인할 수 있다"는 규칙을 두기에 가장 알맞은 곳은?
>
> **A.** web 계층의 StudyController
>
> **B.** domain 계층의 Study 객체
>
> **C.** infrastructure 계층의 StudyRepositoryImpl
>
> **D.** 프론트엔드 운영진 화면의 버튼 코드

> [!ANSWER]
> B. domain 계층의 Study 객체
>
> **해설** — 업무 규칙을 Study 안에 두면 어느 창구에서 승인하든 같은 검사를 통과한다. 화면 버튼(D)에만 두면 직접 보낸 요청으로 건너뛸 수 있다.

> [!QUIZ]
> domain 계층이 DB를 직접 쓰지 않고 `StudyRepository` 인터페이스만 아는 것의 장점 두 가지를 쓰시오.

> [!ANSWER]
> ① 테스트할 때 진짜 DB 대신 **가짜 저장소**를 끼워 규칙만 빠르게 확인할 수 있다. ② DB나 저장 방식이 바뀌어도 **infrastructure 구현만** 바꾸면 되고 업무 규칙은 그대로 둔다.

> [!QUIZ]
> 매일 자정에 모집 기간이 끝난 스터디를 "마감"으로 바꾸는 기능을 만든다. 시간 맞춰 실행하는 코드, "마감 조건" 규칙, DB 저장은 각각 어느 계층에 두는가?

> [!ANSWER]
> 시간 맞춰 실행(스케줄러)은 **application**(Service를 부름), "마감 조건" 규칙은 **domain**, DB 저장은 **infrastructure**에 둔다.

> [!FLASHCARD]
> Q: 백엔드 네 계층과 각자의 일은?
> A: web(주소·형식·권한·응답), application(일 순서·트랜잭션), domain(업무 규칙), infrastructure(DB·외부 API·파일)

> [!FLASHCARD]
> Q: 의존 방향 규칙이란?
> A: 바깥 층은 domain을 알지만 domain은 바깥(HTTP·SQL·외부 API)을 모른다. domain은 약속(인터페이스)만 두고 infrastructure가 구현한다.

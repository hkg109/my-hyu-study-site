---
title: "03 · 요청과 응답의 모양"
description: "API가 주고받는 JSON을 읽는 법을 배웁니다. JSON 문법, snake_case와 camelCase, FORIF의 공통 응답 봉투(timestamp·data·error_code·message), 목록 응답(CursorPageResponse), 입력값 검증 실패와 오류 코드를 화면에서 어떻게 다루는지 정리합니다."
order: 3
published: true
duration: 35
tags: [웹개발, JSON, 응답, 오류 코드, snake_case, 검증, FORIF]
objectives:
  - JSON의 객체·배열·값을 읽고 원하는 값의 위치를 짚는다.
  - 공통 응답 봉투(timestamp·data·error_code·message)가 있는 이유를 설명한다.
  - 상태 코드와 error_code를 함께 보고 화면에서 무엇을 할지 정한다.
  - 입력값 검증 실패 응답을 칸별 오류 표시로 연결한다.
---

## 이 강의를 읽으면

> [!CONCEPT]
> **한 문장 목표:** API 응답 JSON을 받아 **"성공이면 무엇을 보여 주고, 실패면 어디에 무슨 말을 띄울지"** 스스로 정할 수 있다.

②-2에서 **요청 주소**를 읽었다면, 이번엔 요청과 응답에 실려 다니는 **내용물**을 봐요.

## 1. JSON 30초 문법

> [!CONCEPT]
> **JSON** — 데이터를 글자로 적는 약속. `{ }`는 **객체**(이름표 붙은 값 묶음), `[ ]`는 **배열**(순서 있는 목록). 값은 글자(`"…"`), 숫자, `true`/`false`, `null`(없음), 또는 또 다른 객체·배열.

```json
{
  "id": 12,
  "title": "알고리즘 기초",
  "difficulty": "EASY",
  "tags": ["C++", "입문"],
  "mentor": { "name": "멘토A" },
  "closed_at": null
}
```

*(값은 설명용 예시예요.)*

| 알고 싶은 것 | 찾아가는 길 |
| --- | --- |
| 제목 | `title` |
| 첫 번째 태그 | `tags[0]` → `"C++"` |
| 멘토 이름 | `mentor.name` |

> [!ASK]
> JavaScript 객체랑 똑같이 생겼는데, 같은 거예요?
>
> 거의 같지만 JSON이 더 엄격해요. **이름에 꼭 큰따옴표**, 작은따옴표 금지, 끝에 쉼표 금지, 함수나 `undefined`는 못 넣어요. JSON은 "인터넷으로 보낼 수 있는 글자"이고, 받은 쪽에서 `.json()`(①-7)으로 풀면 JavaScript 객체가 돼요. Java 서버도 같은 글자를 Java 객체로 풀어요. **어느 언어든 읽을 수 있는 공용어**라서 API에 써요.

## 2. snake_case와 camelCase

FORIF 응답의 이름은 `next_cursor`, `has_next`, `error_code`처럼 **밑줄**로 이어요.

| 표기 | 모양 | 주로 쓰는 곳 |
| --- | --- | --- |
| **snake_case** | `next_cursor` | FORIF API JSON, DB 칼럼, Python |
| **camelCase** | `nextCursor` | JavaScript·Java 코드 안 변수 |

> [!ASK]
> Java도 JavaScript도 camelCase인데, 왜 중간 JSON만 snake_case예요?
>
> **팀이 정한 약속**이에요. 서버는 코드에선 `nextCursor`로 쓰다가 JSON으로 내보낼 때 `next_cursor`로 **자동 변환**하도록 설정해 뒀어요. 어느 쪽이 정답은 아니고, 중요한 건 **API 전체가 하나로 통일**돼 있다는 거예요.
>
> 바이브 코딩에서 자주 나는 실수가 바로 이거예요. AI가 화면에서 `data.nextCursor`를 읽으면 **에러 없이 undefined**가 나와요. 그래서 FORIF는 `packages/core`에 **응답 타입**을 적어 두고(①-8), 이름을 틀리면 TypeScript가 빨간 줄로 알려 줘요.

## 3. 겉봉투는 늘 같다: 공통 응답

FORIF의 모든 응답은 같은 **봉투**에 담겨 와요.

| 항목 | 뜻 |
| --- | --- |
| `timestamp` | 응답 만든 시각 |
| `data` | **실제 내용물** (성공이면 결과, 일부 실패면 상세 정보, 없으면 `null`) |
| `error_code` | 실패 원인 코드 (성공이면 `null`) |
| `message` | 사람이 읽는 설명 |

[![같은 겉모양 안에 성공 목록, 입력값 검증 실패, 없는 스터디 응답이 어떻게 담기는지 세 응답을 나란히 놓은 그림](/materials/diagrams/web-16-response-shape.svg)](/materials/diagrams/web-16-response-shape.svg)

*그림 1 · FORIF 응답 세 가지 모양 — 누르면 크게 볼 수 있습니다.*

> [!ASK]
> 왜 굳이 봉투를 씌워요? 그냥 스터디 목록만 보내면 간단하잖아요.
>
> API가 151개인데 응답 모양이 제각각이면, 화면은 API마다 "성공인지 실패인지 어떻게 알지?"를 따로 짜야 해요. 봉투가 같으면 **공통 API client 한 곳**(②-5)에서 "`error_code`가 있으면 실패"처럼 **한 번에** 처리할 수 있어요. 화면 코드는 `data`만 꺼내 쓰면 되고요.

## 4. 목록 응답: CursorPageResponse

스터디 목록의 `data` 안은 이렇게 생겼어요 (②-2의 페이지·커서와 연결).

| 항목 | 뜻 |
| --- | --- |
| `content` | 이번에 받은 스터디 배열 |
| `next_cursor` | 다음에 부를 때 넣을 커서 |
| `has_next` | 더 있나? (`false`면 "더 보기" 버튼 숨김) |
| `total_elements` | 조건에 맞는 전체 개수 |
| `current_page`, `total_pages` | 페이지 방식일 때 채워짐 |

> [!ASK]
> 그럼 화면에서 스터디 이름은 `data.title`이에요?
>
> 아니에요, 한 겹 더 들어가요. 응답 전체 → `data` (봉투 속) → `content` (목록) → `[0]` (첫 스터디) → `title`. 즉 `response.data.content[0].title`이에요. 응답을 처음 다룰 땐 **실제 응답 하나를 펼쳐 놓고 길을 따라가 보는 것**이 제일 빨라요. 브라우저 개발자 도구 Network 탭(①-4)이나 API 문서의 예시(②-4)에서 볼 수 있어요.

## 5. 실패를 읽는 법: 상태 코드 + error_code

실패는 **두 단계**로 읽어요.

1. **상태 코드**(①-4)로 큰 분류 — 내 잘못(4xx)인가, 서버 잘못(5xx)인가
2. **error_code**로 정확한 원인

| 상태 | error_code | message | 화면은 |
| --- | --- | --- | --- |
| 400 | `FOR002-400` | 입력값이 유효하지 않습니다 | 폼 위에 안내 |
| 400 | `FOR003-400` | 입력값 검증에 실패했습니다 | **칸마다** 오류 표시 (아래 6절) |
| 400 | `FOR005-400` | 파라미터 타입이 올바르지 않습니다 | 필터 값 초기화 |
| 400 | `FOR006-400` | 이미 승인된 스터디입니다 | (멘토가 승인된 개설 신청을 취소하려 할 때) 상태 새로고침 |
| 401 | `FOR017-401` | 토큰이 없습니다 | 로그인 화면으로 |
| 403 | `FOR020-403` | 권한이 없습니다 | "권한 없음" 안내 |
| 404 | `FOR022-404` | 스터디가 존재하지 않습니다 | "없는 스터디" 화면 |
| 404 | `FOR023-404` | 유저를 찾을 수 없습니다 | — |

> [!ASK]
> 상태 코드만 있으면 되지, error_code는 왜 또 있어요?
>
> 같은 `404`라도 **스터디가 없는 건지, 유저가 없는 건지** 화면이 다르게 반응해야 할 수 있어요. 같은 `400`도 "형식이 틀렸다"와 "이미 승인됐다"는 전혀 다른 상황이고요. 상태 코드는 **큰 분류**, error_code는 **정확한 이유**예요. 코드 이름의 `-400`, `-404`가 상태 코드와 짝인 것도 보이죠.

> [!ASK]
> message를 그대로 사용자에게 보여 주면 안 돼요?
>
> 보여 줘도 되는 경우가 많지만, **판단은 error_code로** 하세요. message는 문구가 다듬어지며 바뀔 수 있는데, `if (message === "권한이 없습니다")` 같은 코드는 문구가 한 글자만 바뀌어도 깨져요. **코드로 판단하고, 글은 보여 주기용**이에요.

> [!TRAP]
> ==red:5xx 오류의 상세 내용을 화면에 그대로 띄우는 것==은 위험해요. 서버 내부 정보(파일 경로, SQL 문장 등)가 새어 나갈 수 있어요. 5xx는 "잠시 후 다시 시도해 주세요" 정도로 감싸고, 자세한 건 서버 로그에서 봐요.

## 6. 입력값 검증 실패를 칸 옆에 붙이기

스터디 개설 폼에서 소개를 "안녕"이라고만 쓰고 보냈다고 해 봐요. 서버는 `FOR003-400`과 함께 `data`에 **칸별 오류 목록**을 보내요.

| `field` | `message` | `rejected_value` |
| --- | --- | --- |
| `intro` | 10자 이상 *(설명용)* | `"안녕"` |

화면은 이 목록을 돌며 `field` 이름이 같은 입력칸 아래에 `message`를 붉게 띄우면 돼요.

> [!ASK]
> 화면에서 이미 "10자 이상" 검사를 하는데, 서버가 또 검사해요?
>
> 네, **반드시** 해야 해요. 화면 검사는 **친절**이고, 서버 검사는 **보안**이에요. 화면 검사는 개발자 도구나 직접 보낸 요청으로 얼마든지 건너뛸 수 있어요(①-9). 그래서 서버가 마지막 문지기로 다시 검사하고, 화면은 그 결과를 칸 옆에 보여 줘요. FORIF는 `packages/core`의 **Zod** 스키마로 화면 검사를 하고, 서버는 Spring의 검증으로 한 번 더 해요.

> [!EXAMPLE]
> **AI에게 폼 오류 처리를 시킬 때**
>
> "스터디 개설 폼을 제출했을 때 응답이 `FOR003-400`이면 `data` 배열의 `field`·`message`를 **해당 입력칸 아래에** 표시해 줘. 그 밖의 4xx는 폼 위에 `message`를, 5xx는 '잠시 후 다시 시도해 주세요'를 띄워 줘. **판단은 error_code로** 하고 message 문구로 분기하지 마."

## 7. 정리

> [!BOARD]
> ==blue:JSON== = `{ }` 객체 · `[ ]` 배열 · 어느 언어나 읽는 공용어 · FORIF는 ==blue:snake_case== · 공통 봉투 ==blue:timestamp·data·error_code·message== · 목록은 `data.content` + `next_cursor`·`has_next` · 실패 = 상태 코드(큰 분류) + ==blue:error_code==(정확한 이유) · 판단은 코드로, message는 보여 주기용 · 검증은 화면(친절) + ==red:서버(보안)==

## 확인 문제

> [!QUIZ]
> 스터디 목록 응답에서 첫 번째 스터디의 제목에 닿는 올바른 길은?
>
> **A.** `response.title`
>
> **B.** `response.data.title`
>
> **C.** `response.data.content[0].title`
>
> **D.** `response.content.data[0].title`

> [!ANSWER]
> C. `response.data.content[0].title`
>
> **해설** — 공통 봉투의 `data` 안에 목록 응답이 있고, 그 `content` 배열의 첫 항목 `[0]`에 `title`이 있다.

> [!QUIZ]
> 화면 코드가 `data.nextCursor`를 읽었더니 에러 없이 undefined가 나왔다. 원인과 예방법을 쓰시오.

> [!ANSWER]
> FORIF API는 **snake_case**(`next_cursor`)로 응답하는데 camelCase로 읽었다. JavaScript는 없는 이름을 읽어도 에러 없이 undefined를 준다. **공통 응답 타입**을 정의해 두면 TypeScript가 틀린 이름에 빨간 줄을 그어 미리 잡아 준다.

> [!QUIZ]
> 화면에서 입력값을 이미 검사하는데도 서버가 다시 검사해야 하는 이유를 쓰시오.

> [!ANSWER]
> 화면 검사는 개발자 도구나 직접 만든 요청으로 **건너뛸 수 있기 때문**이다. 화면 검사는 사용자 편의(빠른 안내)이고, 서버 검사가 실제로 잘못된 데이터를 막는 보안 장치다.

> [!FLASHCARD]
> Q: FORIF 공통 응답의 네 항목은?
> A: timestamp(시각), data(내용물), error_code(실패 원인 코드, 성공이면 null), message(사람용 설명)

> [!FLASHCARD]
> Q: 상태 코드와 error_code의 역할 차이는?
> A: 상태 코드는 큰 분류(4xx 내 잘못, 5xx 서버 잘못), error_code는 정확한 원인(예: FOR022-404 스터디 없음). 화면 분기는 error_code로.

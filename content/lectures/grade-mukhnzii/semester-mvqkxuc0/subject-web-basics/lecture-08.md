---
title: "08 · TypeScript: 타입이 왜 필요한가"
description: "JavaScript에 '이 값은 이런 모양'이라는 타입을 붙인 TypeScript를, 오타 하나를 언제 발견하느냐로 비교합니다. 타입 읽는 법, API 응답 타입과 FORIF의 공통 타입·Zod 검사, 바이브 코딩에서 타입이 AI의 실수를 막는 방법을 정리합니다."
order: 8
published: true
duration: 30
tags: [웹개발, TypeScript, 타입, 인터페이스, 타입 오류, Zod, any]
objectives:
  - 타입이 무엇이고 JavaScript와 TypeScript가 실수를 발견하는 시점이 어떻게 다른지 설명한다.
  - 타입 선언(type, ?, |, 배열)을 보고 데이터의 모양을 읽는다.
  - API 응답 타입을 프론트엔드와 백엔드가 맞추는 이유와 Zod 같은 실행 중 검사의 역할을 설명한다.
  - 바이브 코딩에서 타입 오류와 any를 다루는 원칙을 말한다.
---

## 이 강의를 읽으면

> [!CONCEPT]
> **한 문장 목표:** "TypeScript를 쓰면 **실수를 사용자보다 먼저, 코드를 쓰는 순간에** 발견한다"는 말이 무슨 뜻인지 설명할 수 있다.

FORIF 프론트엔드는 JavaScript가 아니라 **TypeScript**로 되어 있어요. 요즘 웹 프로젝트 대부분이 그래요. 바이브 코딩에서도 AI는 기본으로 TypeScript를 써요.

## 1. 타입이란

> [!CONCEPT]
> **타입 (Type)** — 값이 **어떤 종류·모양**인지에 대한 약속. "이건 숫자다", "이건 name과 mentor가 있는 객체다" 같은 것.
>
> **TypeScript** — JavaScript에 **타입을 적을 수 있게** 한 언어. 실행 전에 타입이 맞는지 검사하고, 검사가 끝나면 JavaScript로 바뀌어 실행된다.

```ts
type Study = {
  study_id: number;
  name: string;
  mentor: string;
  is_open: boolean;
};
```

"Study는 이 네 칸을 가진 객체다. study_id는 숫자, name과 mentor는 글자, is_open은 참·거짓이다"라는 **설계도**예요.

> [!ASK]
> 결국 JavaScript로 바뀌어서 실행된다면 왜 굳이 TypeScript를 써요?
>
> **실행되기 전에** 실수를 찾으려고요. 다음 그림을 보세요.

## 2. 오타 하나를 언제 발견하나

[![위쪽 JavaScript는 이름을 잘못 쓴 실수를 사용자가 화면을 볼 때 발견하고, 아래쪽 TypeScript는 코드를 쓰는 순간 편집기가 빨간 줄로 알려 주는 비교 그림](/materials/diagrams/web-08-type-check.svg)](/materials/diagrams/web-08-type-check.svg)

*그림 1 · study.mentr 오타를 발견하는 시점 — 누르면 크게 볼 수 있습니다.*

| | JavaScript | TypeScript |
| --- | --- | --- |
| `study.mentr`(오타)를 쓰면 | 아무 말 없음 | **편집기에 빨간 줄**: "mentor를 말한 건가요?" |
| 발견하는 사람 | **사용자** (화면에 "멘토: undefined") | **개발자** (코드 쓰는 순간) |
| 발견 시점 | 배포 후, 그 화면을 열었을 때 | 저장하기 전 |

> **JavaScript는 실행해 봐야 알고, TypeScript는 쓰는 순간 안다**

> [!ASK]
> 오타 정도는 테스트하면서 찾으면 되지 않아요?
>
> 화면이 몇 개일 때는 그래요. 그런데 FORIF처럼 화면이 수십 개, API가 150개가 넘으면 **모든 화면의 모든 경우를 직접 눌러 보기 어려워요.** 특히 API 응답의 항목 이름을 하나 바꾸면, 그 항목을 쓰는 **모든 곳**이 조용히 망가질 수 있어요. TypeScript는 그런 곳을 **한 번에 전부** 빨간 줄로 보여 줘요. 바이브 코딩에서 AI가 여러 파일을 고칠 때 특히 큰 안전망이에요.

## 3. 타입 읽는 법

```ts
type StudyStatus = "모집중" | "진행중" | "종료";

type StudyDetail = {
  study_id: number;
  name: string;
  status: StudyStatus;
  tags: string[];
  description?: string;
  mentor: { name: string; department: string };
};

function canApply(study: StudyDetail): boolean {
  return study.status === "모집중";
}
```

*(설명용 예시 타입이에요. 실제 FORIF 타입과 다릅니다.)*

| 모양 | 뜻 |
| --- | --- |
| `number`, `string`, `boolean` | 숫자, 글자, 참·거짓 |
| `string[]` | 글자들의 **배열** |
| `"모집중" \| "진행중" \| "종료"` | **셋 중 하나만** 가능 (`\|`는 "또는") |
| `description?:` | **있을 수도, 없을 수도** 있는 칸 (`?`) |
| `{ name: string; … }` | 안에 객체가 또 들어 있음 |
| `(study: StudyDetail): boolean` | 함수가 받는 재료의 타입 : 돌려주는 값의 타입 |

> [!ASK]
> "모집중" | "진행중" | "종료" 처럼 쓰면 뭐가 좋아요? 그냥 string이면 안 돼요?
>
> `string`이면 "모집 중", "모집중 ", "recruiting"처럼 **철자가 조금만 달라도** 통과해서, 비교할 때 조용히 틀려요. 세 값 중 하나로 정해 두면 **다른 값을 쓰는 순간 빨간 줄**이 떠요. 또 `if`로 상태별 화면을 만들 때 "종료 상태를 빼먹었다"는 것까지 알려 줘요. 상태처럼 **정해진 몇 가지 값**은 이렇게 적는 게 좋아요.

> [!ASK]
> description 뒤에 붙은 ?는 왜 중요해요?
>
> "없을 수도 있다"는 뜻이라, TypeScript가 **없을 때도 처리했는지** 확인하게 해요. 설명이 없는 스터디에서 `study.description.length`를 바로 읽으면 오류가 나니까, "설명이 있으면 보여 주고, 없으면 '설명 없음'을 보여 줘" 같은 처리를 하게 만들어요. 화면에 뜨는 undefined의 상당수가 이 처리를 빼먹어서 생겨요.

## 4. API 응답에 타입 붙이기

①-4에서 FORIF API는 모든 응답을 같은 모양으로 보낸다고 했어요. 이걸 타입으로 적으면 이래요.

```ts
type ApiResponse<T> = {
  timestamp: number;
  data: T | null;          // 성공이면 데이터, 실패면 null
  error_code: string | null;
  message: string;
};

type StudyListResponse = ApiResponse<Study[]>;   // data에 스터디 배열이 들어 있는 응답
```

*(FORIF 백엔드의 공통 응답 구조를 프론트엔드 타입으로 옮겨 적은 설명용 예시예요.)*

`<T>`는 **"안에 들어갈 것은 그때그때 정한다"**는 빈칸이에요. 스터디 목록이면 `ApiResponse<Study[]>`, 내 정보면 `ApiResponse<User>`처럼 겉모양은 같고 `data`의 내용만 바뀌어요.

FORIF는 이런 공통 타입을 **`packages/core`라는 공통 폴더**에 모아 두고 web과 admin이 **함께** 써요. 그래서 응답 모양이 바뀌면 한 곳만 고치면 되고, 그걸 쓰는 두 앱의 모든 화면에서 빨간 줄로 바로 확인돼요.

> [!ASK]
> 그럼 TypeScript 타입만 맞으면 서버가 진짜 그 모양으로 보내는 게 보장돼요?
>
> ==red:아니에요.== 이게 중요한 함정이에요. TypeScript는 **코드를 쓸 때만** 검사하고, 실행될 때는 사라져요(JavaScript로 바뀌니까). 그래서 서버가 실제로 **다른 모양을 보내면 타입은 모르고 지나가요.** 이걸 막으려고 **실행 중에도 실제 데이터를 검사하는 도구**를 같이 써요. FORIF는 **Zod**라는 도구로 공통 스키마(데이터 모양 규칙)를 만들어 둬요. 정리하면 **TypeScript = 쓸 때 검사, Zod = 실행할 때 검사**예요.

| | TypeScript 타입 | Zod 같은 스키마 검사 |
| --- | --- | --- |
| 언제 | 코드를 쓸 때 (실행 전) | 프로그램이 **실행될 때** |
| 무엇을 | 내가 쓴 코드끼리 맞는지 | **실제로 들어온 데이터**가 맞는지 |
| 막는 것 | 오타, 빠뜨린 처리 | 서버·사용자가 보낸 엉뚱한 값 |

## 5. 바이브 코딩에서 타입을 다루는 원칙

| 상황 | 이렇게 |
| --- | --- |
| AI가 만든 코드에 빨간 줄(타입 오류)이 있다 | **그대로 두지 말고** AI에게 오류 메시지를 보여 주며 고치게 한다 |
| 빌드(배포 준비)에서 타입 오류로 실패한다 | 좋은 신호다. **사용자에게 가기 전에** 잡힌 것 |
| API 응답 모양을 바꿨다 | 공통 타입을 먼저 고치고, 빨간 줄이 뜨는 곳을 **전부** 고치게 한다 |
| AI가 `any`를 쓴다 | 이유를 묻고 **정확한 타입으로** 바꾸게 한다 |

> [!CONCEPT]
> **any** — "아무 타입이나 된다"는 뜻. 쓰는 순간 그 값에 대한 TypeScript 검사가 **꺼진다.**

> [!TRAP]
> ==red:AI가 타입 오류를 `any`나 `as any`로 "해결"하는 경우가 많아요.== 빨간 줄은 사라지지만 **문제는 그대로** 숨겨진 거예요. 화재경보기가 시끄럽다고 배터리를 빼는 것과 같아요. "any 쓰지 말고 정확한 타입으로 고쳐 줘"라고 지시하세요. FORIF 같은 프로젝트는 아예 규칙(lint)으로 any를 막아 두기도 해요.

## 6. 정리

> [!BOARD]
> ==blue:타입== 값의 모양에 대한 약속 · ==blue:TypeScript== 쓰는 순간 검사 (실행 땐 사라짐) · ==blue:Zod== 실행 중 실제 데이터 검사 · ==blue:공통 타입== 프론트·백엔드·여러 앱이 같은 모양을 공유 · ==red:any== 검사 끄기 = 숨기기

## 확인 문제

> [!QUIZ]
> TypeScript가 JavaScript보다 좋은 점으로 가장 알맞은 것은?
>
> **A.** 실행 속도가 항상 더 빠르다
>
> **B.** 브라우저가 TypeScript를 직접 실행한다
>
> **C.** 오타나 빠뜨린 처리를 코드를 쓰는 순간 발견한다
>
> **D.** 서버가 보낸 데이터 모양을 실행 중에도 자동으로 보장한다

> [!ANSWER]
> C. 오타나 빠뜨린 처리를 코드를 쓰는 순간 발견한다
>
> **해설** — TypeScript는 실행 전에 검사하고 JavaScript로 바뀌어 실행되므로 브라우저가 직접 실행하지 않고(B), 실행 중 데이터를 보장하지도 않는다(D, 그건 Zod 같은 실행 중 검사의 몫). 속도 차이가 목적도 아니다(A).

> [!QUIZ]
> `description?: string`에서 `?`의 뜻을 쓰고, 이것이 화면의 undefined를 줄이는 데 어떻게 도움이 되는지 쓰시오.

> [!ANSWER]
> `?`는 그 칸이 **있을 수도 없을 수도 있다**는 뜻이다. TypeScript가 **없을 때의 처리를 했는지** 확인하게 만들어서, 값이 없는데 바로 읽다가 화면에 undefined가 뜨거나 오류가 나는 것을 막는다.

> [!QUIZ]
> AI가 타입 오류를 `as any`로 고쳤다. 받아들여도 되는가? 이유를 쓰시오.

> [!ANSWER]
> 안 된다. `any`는 그 값에 대한 **TypeScript 검사를 꺼 버려서** 빨간 줄만 사라지고 실제 문제는 숨겨진다. 정확한 타입으로 고치게 해야 한다.

> [!FLASHCARD]
> Q: TypeScript 검사와 Zod 검사의 차이는?
> A: TypeScript는 코드를 쓸 때(실행 전) 내 코드끼리 맞는지 검사, Zod는 실행할 때 실제로 들어온 데이터가 맞는지 검사

> [!FLASHCARD]
> Q: 타입 기호 `|`, `?`, `[]`, `<T>`의 뜻은?
> A: `|` 또는(여러 값 중 하나), `?` 없을 수도 있음, `[]` 배열, `<T>` 안에 들어갈 타입을 그때그때 정하는 빈칸

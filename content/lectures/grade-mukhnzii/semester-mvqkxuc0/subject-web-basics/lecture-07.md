---
title: "07 · JavaScript 읽기"
description: "AI가 쓴 JavaScript를 읽을 수 있도록 변수·함수·객체와 배열(JSON과 같은 모양)·조건과 반복·이벤트, 그리고 서버에 요청하고 기다리는 async/await와 오류 처리까지 '신청하기' 버튼 하나로 정리합니다."
order: 7
published: true
duration: 40
tags: [웹개발, JavaScript, 변수, 함수, 객체, 배열, 이벤트, 비동기, async, await, fetch]
objectives:
  - 변수·함수·객체·배열을 보고 무엇을 담고 무엇을 하는지 말한다.
  - 객체와 배열이 API의 JSON 응답과 같은 모양임을 설명한다.
  - 이벤트가 일어나면 함수가 실행되는 흐름을 읽는다.
  - async/await로 서버 응답을 기다리고 성공과 실패를 나눠 처리하는 코드를 읽는다.
---

## 이 강의를 읽으면

> [!CONCEPT]
> **한 문장 목표:** "신청하기" 버튼의 JavaScript 코드를 보고 **언제 실행되고, 무엇을 보내고, 성공·실패에 각각 무엇을 하는지** 말할 수 있다.

JavaScript는 웹의 **동작**을 맡아요(①-5). 문법을 다 외울 필요는 없고, AI가 쓴 코드에서 **흐름**을 읽을 수 있으면 돼요.

> [!ASK]
> Java랑 JavaScript는 같은 거예요? FORIF 백엔드가 Java라던데요.
>
> **전혀 다른 언어**예요. 이름만 비슷해요(햄과 햄스터처럼). **JavaScript는 주로 브라우저**(와 Next.js 서버)에서 화면 동작을 맡고, **Java는 FORIF처럼 백엔드 서버**에서 많이 써요. 이 강좌에서 코드를 읽을 일은 대부분 JavaScript(정확히는 TypeScript, 다음 강의)예요.

## 1. 값에 이름 붙이기: 변수

```js
const studyName = "웹 개발 입문";
let applicantCount = 12;
applicantCount = applicantCount + 1;   // 13이 된다
```

| 코드 | 뜻 |
| --- | --- |
| `const` | **바뀌지 않는** 값에 이름 붙이기 |
| `let` | **바뀔 수 있는** 값에 이름 붙이기 |
| `"웹 개발 입문"` | 글자(문자열) — 따옴표로 감쌈 |
| `12` | 숫자 |
| `true` / `false` | 참 / 거짓 |
| `null` / `undefined` | "비어 있음" / "아직 정해지지 않음" |
| `// …` | 주석 — 사람을 위한 메모, 실행되지 않음 |

> [!ASK]
> 화면에 "undefined"라고 뜨는 걸 본 적 있어요. 그건 뭐예요?
>
> "그런 값이 **없어요**"라는 뜻이에요. 대개 **이름을 잘못 썼거나**(mentor를 mentr로), **데이터가 아직 안 왔거나**, **서버가 그 항목을 안 보냈을 때** 나와요. 화면에 undefined가 보이면 AI에게 "멘토 이름 자리에 undefined가 떠. API 응답에 그 항목이 있는지, 이름이 맞는지 확인해 줘"라고 하면 돼요. 이런 실수를 미리 막는 게 다음 강의의 TypeScript예요.

## 2. 묶음 데이터: 객체와 배열

```js
const study = {
  study_id: 12,
  name: "웹 개발 입문",
  mentor: "김포리",
  is_open: true,
};

const studies = [study, { study_id: 13, name: "알고리즘 기초", mentor: "이포리", is_open: false }];

study.name          // "웹 개발 입문"
studies[0].mentor   // "김포리"  (0번째 = 첫 번째)
studies.length      // 2
```

*(설명용 예시 데이터예요.)*

| 모양 | 이름 | 뜻 | 꺼내는 법 |
| --- | --- | --- | --- |
| `{ 이름: 값, … }` | **객체** | 이름표 붙은 칸들의 묶음 (한 개의 무엇) | `study.name` |
| `[ 값, 값, … ]` | **배열** | 순서 있는 목록 (여러 개) | `studies[0]` (0부터 셈) |

> **객체 = 한 개(이름표 칸들) · 배열 = 여러 개(순서 목록)**

> [!ASK]
> 이거 ①-3에서 본 JSON이랑 똑같이 생겼어요!
>
> 맞아요. **JSON(JavaScript Object Notation)**은 이름 그대로 "JavaScript 객체 표기법"이에요. JavaScript의 객체·배열 모양을 **글자로 적어서 주고받는 형식**이에요. 그래서 API 서버가 JSON을 보내면 JavaScript는 그걸 바로 객체·배열로 바꿔서 `study.name`처럼 꺼내 써요. API 응답을 읽을 줄 알면 JavaScript 데이터도 읽을 줄 아는 거예요.

## 3. 일을 묶어 두기: 함수

```js
function formatSchedule(day, time) {
  return `매주 ${day} ${time}`;
}

formatSchedule("목요일", "19:00");   // "매주 목요일 19:00"

const isFull = (count, limit) => count >= limit;   // 화살표 함수 (같은 뜻, 짧은 모양)
```

| 부분 | 뜻 |
| --- | --- |
| `function 이름(재료1, 재료2)` | 함수 만들기. 괄호 안은 **받는 재료(매개변수)** |
| `return …` | 결과를 돌려준다 |
| `이름("목요일", "19:00")` | 함수 **실행(호출)** — 재료를 넣는다 |
| `(…) => …` | 화살표 함수. `function`의 짧은 모양 |

> [!NOTE]
> 함수는 **자판기**예요. 재료(동전과 버튼 번호)를 넣으면 정해진 일을 하고 결과(음료)를 돌려줘요. 같은 일을 여러 번 해야 할 때 매번 처음부터 쓰지 않고 이름으로 부르려고 만들어요. AI가 만든 코드에서 **함수 이름만 읽어도** 무슨 일을 하는지 대략 알 수 있게 짓는 게 좋아요(`formatSchedule` = 일정을 보기 좋게 만들기).

## 4. 조건과 반복

```js
if (study.is_open) {
  showApplyButton();
} else {
  showClosedLabel();
}

for (const s of studies) {
  console.log(s.name);
}

const openStudies = studies.filter((s) => s.is_open);   // 모집 중인 것만 골라내기
const names = studies.map((s) => s.name);              // 이름만 뽑아 새 목록 만들기
```

| 코드 | 뜻 |
| --- | --- |
| `if (조건) { … } else { … }` | 조건이 참이면 앞, 아니면 뒤 |
| `for (const s of studies)` | 목록을 하나씩 꺼내 반복 |
| `.filter(…)` | 조건에 맞는 것만 **골라** 새 목록 |
| `.map(…)` | 하나하나를 **바꿔** 새 목록 |
| `console.log(…)` | 개발자 도구 Console 탭에 출력 (확인용) |

> [!ASK]
> map, filter는 왜 이렇게 많이 나와요?
>
> 화면은 대부분 **"목록을 받아서 → 일부를 고르고 → 하나씩 카드로 바꿔 보여 주기"**거든요. 스터디 목록 → 모집 중만 골라(`filter`) → 카드로 바꿔(`map`) 화면에 찍어요. React 코드(①-10)에서 `studies.map((s) => <StudyCard … />)` 같은 모양을 아주 자주 볼 거예요.

## 5. "누르면 실행": 이벤트

JavaScript 함수는 대부분 **무언가 일어났을 때** 실행돼요. 이 "무언가"를 **이벤트**라고 해요.

| 이벤트 | 언제 |
| --- | --- |
| `click` | 눌렀을 때 |
| `submit` | 폼을 제출했을 때 |
| `input` / `change` | 입력값이 바뀌었을 때 |
| `load` | 페이지·그림이 다 받아졌을 때 |

```js
button.addEventListener("click", handleApply);   // 기본 JavaScript
<button onClick={handleApply}>신청하기</button>   // React (①-10)
```

둘 다 **"버튼이 눌리면 handleApply 함수를 실행해"**라는 뜻이에요.

## 6. 서버를 기다리기: async / await

이제 가장 중요한 부분이에요. 신청 버튼을 누르면 **서버에 요청을 보내고, 응답을 기다려야** 해요.

[![클릭 이벤트가 일어나면 함수가 실행되어 버튼을 잠그고, 서버에 요청을 보낸 뒤 응답을 기다렸다가, 성공이면 화면을 바꾸고 실패면 오류를 보여 주는 흐름](/materials/diagrams/web-07-js-event-flow.svg)](/materials/diagrams/web-07-js-event-flow.svg)

*그림 1 · "신청하기"를 누르면 일어나는 일 — 누르면 크게 볼 수 있습니다.*

```js
async function handleApply() {
  setLoading(true);                                   // ② 버튼 잠그기 ("처리 중…")
  try {
    const response = await fetch("/api/apply", {     // ③ 요청 보내고 ④ 기다리기
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ study_id: 12 }),
    });
    if (!response.ok) {                               // 4xx·5xx면
      const error = await response.json();
      showError(error.message);                       //   실패: 서버가 준 문구 보여 주기
      return;
    }
    showSuccess("신청되었습니다");                      //   성공
  } catch {
    showError("네트워크 연결을 확인해 주세요");           // 요청 자체가 실패 (인터넷 끊김 등)
  } finally {
    setLoading(false);                                // 성공이든 실패든 버튼 풀기
  }
}
```

*(설명용 예시 코드예요. 실제 FORIF는 공통 API 도구(`ky` 기반 API client)를 써서 주소·토큰을 자동으로 붙여요.)*

| 코드 | 뜻 |
| --- | --- |
| `async function` | 이 함수 안에서 **기다리는 일**이 있다는 표시 |
| `await` | 결과가 올 때까지 **이 줄에서 기다린다** (그동안 화면은 멈추지 않음) |
| `fetch(주소, 설정)` | 서버에 HTTP 요청 보내기 (메서드·헤더·본문, ①-4) |
| `JSON.stringify(…)` | 객체를 JSON 글자로 바꾸기 (보낼 때) |
| `response.ok` | 상태 코드가 2xx인가 |
| `response.json()` | 응답 본문 JSON을 객체로 바꾸기 (받을 때) |
| `try` / `catch` / `finally` | 시도 / 문제가 생기면 / 어떻게 되든 마지막에 |

> **async = 기다릴 일이 있음 · await = 여기서 기다림 · try/catch = 실패에 대비**

> [!ASK]
> 왜 기다려야 해요? 그냥 바로 다음 줄로 가면 안 돼요?
>
> 서버는 멀리 있어서 답이 오는 데 시간이 걸려요(몇십 ms ~ 몇 초). 기다리지 않고 바로 다음 줄로 가면 **아직 오지도 않은 응답을 읽으려다** 오류가 나요. 그렇다고 컴퓨터 전체가 멈춰서 기다리면 화면이 얼어 버리죠. 그래서 `await`는 **"이 함수만 잠깐 멈추고, 화면과 다른 일은 계속"**하게 해요. 음식점에서 진동벨을 받고 자리에서 다른 일을 하다가 벨이 울리면 받으러 가는 것과 같아요.

> [!ASK]
> 버튼을 잠그는 건 왜 해요?
>
> 응답을 기다리는 동안 사용자가 답답해서 **버튼을 또 누르면 신청이 두 번 갈 수 있어요.** 그래서 요청을 보내는 순간 버튼을 잠그고("처리 중…"), 응답이 오면 `finally`에서 풀어요. AI가 만든 저장·신청 버튼에 이 처리가 없으면 꼭 넣게 하세요. (서버도 "이미 신청함"을 따로 검사해야 하는 건 물론이고요.)

> [!TRAP]
> ==red:성공만 처리하고 실패를 안 만드는 코드==가 AI가 가장 자주 내는 실수예요. 요청은 **언제든 실패할 수 있어요**: 로그인 만료(401), 권한 없음(403), 마감(400), 서버 오류(500), 인터넷 끊김. `try/catch`나 `response.ok` 확인이 없는 요청 코드는 실패하면 **아무 반응 없이 멈춘 것처럼** 보여요. "실패하면 사용자에게 뭐라고 보여 줄지"까지 AI에게 지시하세요.

## 7. 정리

> [!BOARD]
> ==blue:변수==(const/let) 값에 이름 · ==blue:객체==(한 개) / ==blue:배열==(여러 개) = JSON 모양 · ==blue:함수== 일을 묶은 자판기 · ==blue:if / map / filter== 고르고 바꾸기 · ==blue:이벤트== 누르면 실행 · ==blue:async/await== 서버를 기다림 · ==blue:try/catch== 실패 대비

## 확인 문제

> [!QUIZ]
> 다음 중 "모집 중(is_open이 true)인 스터디만 골라 새 목록을 만드는" 코드는?
>
> **A.** `studies.map((s) => s.is_open)`
>
> **B.** `studies.filter((s) => s.is_open)`
>
> **C.** `studies[0].is_open`
>
> **D.** `studies.length`

> [!ANSWER]
> B. `studies.filter((s) => s.is_open)`
>
> **해설** — `filter`는 조건에 맞는 것만 골라 새 목록을 만든다. A의 `map`은 각 항목을 is_open 값(true/false)으로 **바꾼** 목록을 만들고, C는 첫 번째 스터디의 값 하나, D는 개수다.

> [!QUIZ]
> `await fetch(…)`에서 `await`가 하는 일을 쓰고, 신청 요청을 보내는 동안 버튼을 잠그는 이유를 쓰시오.

> [!ANSWER]
> `await`는 **서버 응답이 올 때까지 그 줄에서 기다리게** 한다(화면은 멈추지 않음). 버튼을 잠그는 이유는 기다리는 동안 **다시 눌러 같은 신청이 두 번 가는 것을 막기 위해서**다.

> [!QUIZ]
> 신청 코드에 `try/catch`와 `response.ok` 확인이 없다면 어떤 일이 생길 수 있는가?

> [!ANSWER]
> 로그인 만료(401)·권한 없음(403)·서버 오류(500)·인터넷 끊김처럼 **요청이 실패해도 사용자에게 아무것도 알려 주지 않아**, 화면이 멈춘 것처럼 보이거나 실패했는데 성공한 것처럼 보일 수 있다.

> [!FLASHCARD]
> Q: 객체와 배열의 차이는?
> A: 객체는 이름표 붙은 칸들의 묶음(한 개, `study.name`), 배열은 순서 있는 목록(여러 개, `studies[0]`). JSON이 바로 이 모양이다.

> [!FLASHCARD]
> Q: async / await / try·catch 를 한 줄씩?
> A: async 기다릴 일이 있는 함수 · await 여기서 응답을 기다림 · try/catch 실패하면 잡아서 처리

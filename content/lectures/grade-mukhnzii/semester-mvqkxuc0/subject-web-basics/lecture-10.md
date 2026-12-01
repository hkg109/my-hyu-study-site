---
title: "10 · React: 컴포넌트, props, state"
description: "화면을 이름 붙인 조각(컴포넌트)으로 나누고, 부모가 자식에게 재료(props)를 내려 주고, 각 조각이 스스로 기억하는 값(state)이 바뀌면 화면이 다시 그려지는 React의 핵심을 FORIF 스터디 카드로 정리합니다."
order: 10
published: true
duration: 35
tags: [웹개발, React, 컴포넌트, props, state, JSX, 렌더링, useState, useEffect]
objectives:
  - 컴포넌트가 무엇이고 화면을 컴포넌트로 나누는 이유를 설명한다.
  - JSX를 보고 어떤 HTML이 만들어지는지 읽는다.
  - props와 state를 "누가 정하나, 누가 바꾸나"로 구분한다.
  - state가 바뀌면 화면이 다시 그려지는 원리와, state를 어디에 둘지 판단하는 기준을 말한다.
---

## 이 강의를 읽으면

> [!CONCEPT]
> **한 문장 목표:** React 코드를 보고 "이 화면은 **어떤 조각들**로 되어 있고, **무엇이 바뀌면** 다시 그려지는지" 말할 수 있다.

FORIF의 화면(web·admin)은 **React**로 만들어요. Next.js(다음 강의)도 React 위에서 돌아가요. 바이브 코딩에서 AI가 만드는 화면 코드의 대부분이 React예요.

> [!CONCEPT]
> **React** — 화면을 **컴포넌트**라는 조각으로 나눠 만들고, 데이터가 바뀌면 화면을 알아서 다시 그려 주는 JavaScript 라이브러리. Facebook(Meta)이 만들었다.

## 1. 컴포넌트: 이름 붙인 화면 조각

①-6에서 HTML은 "상자 안의 상자"라고 했어요. React는 그 상자 묶음에 **이름을 붙여 재사용**해요.

```tsx
function StudyCard({ study }: { study: Study }) {
  return (
    <article className="rounded-xl bg-white p-4">
      <h3 className="text-lg font-bold">{study.name}</h3>
      <p>멘토 {study.mentor}</p>
      <ApplyButton studyId={study.study_id} />
    </article>
  );
}
```

*(설명용 예시 코드예요. 실제 FORIF 코드와 다릅니다.)*

- `StudyCard`라는 **컴포넌트**를 만들었어요. 이제 `<StudyCard … />` 한 줄이면 카드 하나가 나와요.
- 함수처럼 생겼고, **화면(HTML 비슷한 것)을 돌려줘요.**
- 컴포넌트 이름은 **대문자로 시작**해요 (`StudyCard`, `ApplyButton`). 소문자(`article`, `h3`)는 HTML 태그예요.

> [!ASK]
> 함수 안에 HTML이 들어 있어요. 이게 돼요?
>
> 이건 **JSX**라는 문법이에요. HTML처럼 보이지만 사실 JavaScript 안에서 화면을 표현하는 방법이고, 결국 진짜 HTML로 바뀌어요. 다른 점 몇 가지만 알면 읽을 수 있어요. `class` 대신 **`className`**, **`{ }` 안은 JavaScript**(그래서 `{study.name}`에 실제 이름이 들어감), 이벤트는 **`onClick`**처럼 대문자로 이어 써요.

| JSX | 뜻 |
| --- | --- |
| `<h3>{study.name}</h3>` | `{ }` 안의 값을 화면에 넣기 → `<h3>웹 개발 입문</h3>` |
| `className="…"` | HTML의 `class` (Tailwind class가 여기 들어감) |
| `onClick={handleApply}` | 눌리면 이 함수 실행 (①-7) |
| `{isOpen && <ApplyButton />}` | isOpen이 참일 때만 보여 주기 |
| `{studies.map((s) => <StudyCard study={s} />)}` | 목록을 카드 여러 장으로 바꾸기 (①-7의 map) |

> [!ASK]
> 왜 굳이 컴포넌트로 나눠요?
>
> 세 가지 이유예요. ① **재사용** — 스터디 카드를 목록, 마이페이지, 추천 영역에서 같은 컴포넌트로 써요. ② **한 곳만 고치기** — 카드 디자인을 바꾸면 쓰는 곳 전부가 한 번에 바뀌어요. ③ **나눠 이해하기** — 거대한 페이지 하나보다 "카드", "버튼", "필터" 같은 작은 조각이 이해하기 쉬워요. AI에게 시킬 때도 "StudyCard만 고쳐 줘"처럼 범위를 좁힐 수 있어요.

## 2. 컴포넌트 나무, props와 state

[![스터디 목록 페이지 컴포넌트가 스터디 목록을 props로 아래 카드들에 내려 주고, 각 카드 안의 신청 버튼은 자기만의 상태를 가지는 컴포넌트 나무](/materials/diagrams/web-10-component-tree.svg)](/materials/diagrams/web-10-component-tree.svg)

*그림 1 · 컴포넌트 나무 — 누르면 크게 볼 수 있습니다.*

컴포넌트도 HTML처럼 **나무**를 이뤄요. 이 나무에서 데이터가 움직이는 방법은 딱 두 가지예요.

| | **props** | **state** |
| --- | --- | --- |
| 뜻 | 부모가 자식에게 **내려 주는 재료** | 컴포넌트가 **스스로 기억하는 값** |
| 누가 정하나 | **부모** | **자기 자신** |
| 자식이 바꿀 수 있나 | ❌ 읽기만 | ⭕ 자기가 바꿈 |
| 예 | 카드에게 주는 `study` (이름, 멘토) | 버튼의 "대기 / 신청 중 / 완료" |
| 비유 | 부모가 준 용돈 (주는 대로 받음) | 내 일기장 (내가 쓰고 고침) |

> **props = 받은 것 (위에서 아래로) · state = 내 것 (내가 바꿈)**

## 3. state가 바뀌면 화면이 다시 그려진다

```tsx
function ApplyButton({ studyId }: { studyId: number }) {
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");

  async function handleApply() {
    setStatus("loading");               // ① 상태를 "신청 중"으로
    const ok = await applyToStudy(studyId);
    setStatus(ok ? "done" : "idle");    // ② 결과에 따라 "완료" 또는 다시 "대기"
  }

  return (
    <button onClick={handleApply} disabled={status !== "idle"}>
      {status === "idle" && "신청하기"}
      {status === "loading" && "신청 중…"}
      {status === "done" && "신청 완료 ✓"}
    </button>
  );
}
```

*(설명용 예시 코드예요. 실패 처리는 간단히 줄였어요.)*

| 코드 | 뜻 |
| --- | --- |
| `useState("idle")` | state를 하나 만든다. 처음 값은 `"idle"`(대기) |
| `[status, setStatus]` | 지금 값(`status`)과, 값을 바꾸는 함수(`setStatus`) |
| `setStatus("loading")` | 값을 바꾼다 → **React가 이 컴포넌트를 다시 그린다** |

> [!ASK]
> 그냥 `status = "loading"`이라고 쓰면 안 돼요? 왜 setStatus를 써요?
>
> 변수만 바꾸면 **React가 바뀐 걸 몰라서 화면이 안 바뀌어요.** `setStatus`로 바꿔야 React가 "아, 이 값이 바뀌었구나" 하고 그 컴포넌트를 다시 그려요. 엑셀에서 셀 값을 바꾸면 그 셀을 쓰는 그래프가 저절로 바뀌는 것처럼, **state를 바꾸면 그 state를 쓰는 화면이 저절로 바뀌어요.** 이게 React의 핵심이에요. 사람이 "이 글자를 지우고 저 글자를 넣어"라고 일일이 지시하지 않고, **"지금 상태가 이거야"만 말하면** 화면은 React가 맞춰 줘요.

> [!ASK]
> 화면에서 버튼 세 개가 다 다른 상태를 가질 수 있어요?
>
> 네, 그림 1처럼요. 같은 `ApplyButton` 컴포넌트를 세 번 쓰면 **각자 자기 state를 따로** 가져요. 첫 번째 카드는 "대기", 두 번째는 "신청 중", 세 번째는 "완료"일 수 있어요. 같은 설계도로 지은 집 세 채가 각자 다른 가구를 들이는 것과 같아요.

## 4. state는 어디에 둘까

state를 **어느 컴포넌트에 둘지**가 React 설계의 핵심 결정이에요.

| 원칙 | 예 |
| --- | --- |
| **그 값을 쓰는 곳 중 가장 가까운 곳에** | 버튼의 "신청 중"은 버튼 안에 |
| 여러 자식이 같이 써야 하면 **공통 부모로 올리기** | 필터(분야 선택)와 목록이 같은 값을 써야 하면 → 둘의 부모 페이지에 |
| 정말 앱 전체가 공유할 때만 **전역으로** | 로그인한 사람 정보 |

FORIF의 구조 문서도 같은 원칙을 써요. **폼·대화상자·필터 같은 state는 먼저 그 기능(화면) 안에 두고**, 서로 다른 기능이 정말로 같이 써야 할 때만 앱 전체로 올린다는 규칙이에요.

> [!TRAP]
> ==red:"편하니까 모든 state를 맨 위(전역)에 두자"==는 AI가 자주 하는 실수예요. 그러면 버튼 하나의 상태가 바뀌어도 **페이지 전체가 다시 그려져** 느려지고, 어디서 값이 바뀌었는지 찾기 어려워져요. "이 state는 이 컴포넌트 안에만 둬"라고 지시하세요.

## 5. 서버 데이터를 받아 오는 일 (useEffect 맛보기)

화면이 처음 뜰 때 서버에서 데이터를 받아 오는 일도 자주 있어요. 예전 React에서는 이렇게 했어요.

```tsx
useEffect(() => {
  fetchStudies().then(setStudies);   // 화면이 뜬 뒤 목록 받아 오기
}, []);
```

*`useEffect`는 "화면이 그려진 **뒤에** 이 일을 해"라는 뜻이에요.*

하지만 이 방식은 **화면이 먼저 비어 있다가 나중에 채워지는** 문제가 있어요(①-5의 "앱 방식"). 그래서 Next.js에서는 많은 경우 **서버에서 미리 받아 와서** 완성된 화면을 보내요. 다음 두 강의의 핵심이에요.

> [!ASK]
> AI가 만든 코드에 useEffect가 엄청 많던데, 괜찮은 거예요?
>
> 경고 신호일 수 있어요. useEffect는 꼭 필요할 때(브라우저에서만 할 수 있는 일, 외부와 연결하기)만 쓰는 게 좋아요. "데이터를 받아 오려고", "다른 state를 계산하려고" useEffect를 쓰는 코드는 **서버에서 받아 오기**(①-12)나 **그냥 계산하기**로 바꿀 수 있는 경우가 많아요. 많아질수록 화면이 여러 번 깜빡이고 버그가 생기기 쉬워요.

## 6. 정리

> [!BOARD]
> ==blue:컴포넌트== 이름 붙인 화면 조각 (대문자 시작) · ==blue:JSX== JS 안의 HTML 모양 (`className`, `{ }`) · ==blue:props== 부모가 내려 준 재료 (읽기만) · ==blue:state== 내가 기억하고 바꾸는 값 → `setState`하면 다시 그려짐 · state는 **쓰는 곳 가장 가까이**

## 확인 문제

> [!QUIZ]
> 스터디 카드가 받은 `study`(이름, 멘토)와, 신청 버튼의 "신청 중" 표시는 각각 props와 state 중 무엇인가?
>
> **A.** 둘 다 props
>
> **B.** study는 props, "신청 중"은 state
>
> **C.** study는 state, "신청 중"은 props
>
> **D.** 둘 다 state

> [!ANSWER]
> B. study는 props, "신청 중"은 state
>
> **해설** — study는 부모(목록)가 내려 준 재료라 props이고, 카드가 바꾸지 않는다. "신청 중"은 버튼이 스스로 기억하고 바꾸는 값이라 state다.

> [!QUIZ]
> `status = "done"`처럼 변수를 직접 바꾸면 화면이 바뀌지 않는 이유를 쓰고, 올바른 방법을 쓰시오.

> [!ANSWER]
> React는 **setState 함수로 바뀐 값만** 알아채고 다시 그린다. 변수를 직접 바꾸면 React가 바뀐 것을 몰라 화면이 그대로다. `setStatus("done")`처럼 **state를 바꾸는 함수**를 써야 한다.

> [!QUIZ]
> 분야 필터와 스터디 목록이 같은 "선택한 분야" 값을 써야 한다. 이 state는 어디에 두어야 하는가?

> [!ANSWER]
> 필터와 목록 **둘의 공통 부모**(예: 스터디 목록 페이지 컴포넌트)에 두고, 두 자식에게 props로 내려 준다. 앱 전체(전역)에 둘 필요는 없다.

> [!FLASHCARD]
> Q: props와 state의 차이는?
> A: props는 부모가 내려 주는 재료(자식은 읽기만), state는 컴포넌트가 스스로 기억하고 바꾸는 값(바뀌면 다시 그려짐)

> [!FLASHCARD]
> Q: JSX에서 `className`과 `{ }`는?
> A: `className`은 HTML의 class, `{ }` 안은 JavaScript 값(그 값이 화면에 들어감)

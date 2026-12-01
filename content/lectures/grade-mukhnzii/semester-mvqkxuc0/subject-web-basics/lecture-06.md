---
title: "06 · HTML·CSS 읽기"
description: "코드를 직접 쓰지 않아도 AI가 만든 화면 코드를 읽을 수 있도록 HTML의 태그·속성·중첩(DOM), 의미 있는 태그와 폼, CSS의 선택자·상자 모델·Flexbox·Grid, 그리고 FORIF가 쓰는 Tailwind CSS 읽는 법을 정리합니다."
order: 6
published: true
duration: 35
tags: [웹개발, HTML, CSS, DOM, 시맨틱 태그, 폼, Flexbox, Grid, Tailwind]
objectives:
  - 태그·속성·내용을 구분하고, 들여쓰기를 보고 부모·자식 관계를 읽는다.
  - 의미 있는 태그(header, nav, main, button, form 등)를 쓰는 이유를 설명한다.
  - CSS 규칙을 선택자·속성·값으로 나누어 읽고, 상자 모델을 설명한다.
  - Flexbox·Grid와 Tailwind 클래스를 보고 화면 배치를 대략 그린다.
---

## 이 강의를 읽으면

> [!CONCEPT]
> **한 문장 목표:** AI가 만든 화면 코드를 보고 **"이 상자 안에 무엇이 있고, 어떻게 배치되는지"**를 대략 읽을 수 있다.

외워서 쓸 필요는 없어요. **읽을 수 있으면** 충분해요. 바이브 코딩에서는 AI가 쓰고 사람은 읽고 고칠 곳을 짚어 주니까요.

## 1. HTML 한 줄 뜯어보기

```html
<a href="/studies" class="nav-link">스터디 보기</a>
```

| 부분 | 이름 | 뜻 |
| --- | --- | --- |
| `<a>` … `</a>` | **태그** (여는·닫는) | 이것이 무엇인지 (a = 링크) |
| `href="/studies"` | **속성** | 태그의 추가 설정 (어디로 가는 링크인지) |
| `class="nav-link"` | **속성** | CSS가 이 태그를 찾을 때 쓰는 이름표 |
| `스터디 보기` | **내용** | 화면에 보이는 글자 |

> **태그 = 무엇 · 속성 = 설정 · 내용 = 보이는 것**

> [!ASK]
> 태그 이름이 a, p, li처럼 너무 짧아서 뭔지 모르겠어요.
>
> 대부분 영어 단어의 앞글자예요. 자주 보는 것만 표로 정리할게요. 이 정도만 알면 화면 코드의 80%는 읽혀요.

| 태그 | 원래 단어 | 뜻 |
| --- | --- | --- |
| `div` | division | 구역 (의미 없는 상자) |
| `span` | span | 글자 일부를 감싸는 작은 상자 |
| `p` | paragraph | 문단 |
| `h1`~`h6` | heading | 제목 (1이 가장 큼) |
| `a` | anchor | 링크 |
| `img` | image | 그림 |
| `ul` / `ol` / `li` | unordered / ordered list / list item | 목록 / 번호 목록 / 항목 |
| `button` | button | 버튼 |
| `form` / `input` | form / input | 입력 양식 / 입력 칸 |
| `header` / `nav` / `main` / `footer` | — | 머리 / 메뉴 / 본문 / 바닥 |

## 2. 상자 안의 상자: 중첩과 DOM

HTML은 태그 안에 태그가 들어가는 **중첩** 구조예요. 들여쓰기가 "안에 들어 있다"는 표시예요.

[![article 태그 안에 h3, p, ul, button이 들어 있는 스터디 카드 HTML과, 그것을 부모와 자식 관계의 나무로 그린 그림](/materials/diagrams/web-06-dom-tree.svg)](/materials/diagrams/web-06-dom-tree.svg)

*그림 1 · HTML은 상자 안의 상자 — 누르면 크게 볼 수 있습니다.*

- 바깥 상자를 **부모**, 안의 상자를 **자식**이라고 해요. `article`이 부모, `h3`·`p`·`ul`·`button`이 자식이에요.
- 브라우저는 이걸 **나무(DOM)**로 만들어요(①-5). CSS와 JavaScript는 이 나무에서 원하는 상자를 찾아 꾸미고 바꿔요.

> [!ASK]
> 왜 굳이 이렇게 겹쳐요? 한 줄로 쭉 쓰면 안 돼요?
>
> 겹쳐야 **묶어서 다룰 수 있어요.** "이 카드 전체를 오른쪽으로 옮겨", "이 카드 안의 글자만 작게"처럼요. 카드라는 큰 상자가 있어야 카드 단위로 배치하고, 카드 여러 장을 반복해서 찍어 낼 수 있어요. React의 **컴포넌트**(①-10)도 이 "상자 묶음"을 이름 붙여 재사용하는 거예요.

## 3. 의미 있는 태그를 쓰는 이유

`div`만으로도 화면은 다 만들 수 있어요. 그런데 버튼을 `<div>`로 만들면 이런 일이 생겨요.

| | `<button>신청</button>` | `<div>신청</div>` + 클릭 코드 |
| --- | --- | --- |
| 마우스로 클릭 | 됨 | 됨 |
| **키보드(Tab, Enter)로 누르기** | **됨** | 안 됨 (따로 만들어야 함) |
| **화면 읽기 프로그램** | "신청, 버튼"이라고 읽음 | "신청"이라고만 읽음 |

> [!CONCEPT]
> **시맨틱(Semantic) 태그** — 생김새가 아니라 **의미**를 나타내는 태그. `button`, `nav`, `main`, `header`, `form` 등. 브라우저·검색 엔진·보조 기술이 의미를 알아서 기본 기능을 제공한다.

> [!TRAP]
> ==red:"눌리기만 하면 div로 만들어도 된다"==는 오답이에요. 키보드 사용자와 화면 읽기 프로그램 사용자는 그 버튼을 못 써요. AI가 `<div onClick=…>`으로 버튼을 만들면 `<button>`으로 바꾸게 하세요. 링크(다른 페이지로 이동)는 `<a>`, 동작(신청·저장)은 `<button>`이에요.

## 4. 폼: 사용자에게서 값을 받는 곳

신청서, 로그인, 글쓰기처럼 **값을 입력받는 곳**은 `form`으로 만들어요.

```html
<form>
  <label for="intro">자기소개</label>
  <textarea id="intro" name="intro" required></textarea>
  <button type="submit">신청하기</button>
</form>
```

| 부분 | 뜻 |
| --- | --- |
| `label` | 입력 칸의 이름표. `for`로 어느 칸인지 연결 (누르면 칸이 선택됨) |
| `textarea` / `input` | 입력 칸 (`name`은 서버로 보낼 때의 이름) |
| `required` | 비어 있으면 제출 못 함 (브라우저가 먼저 검사) |
| `type="submit"` | 이 버튼을 누르면 폼을 제출 |

> [!ASK]
> required가 있으면 서버에서 검사 안 해도 되죠?
>
> ==red:아니에요.== `required` 같은 브라우저 검사는 **사용자가 실수하지 않게 돕는 편의**일 뿐이에요. ①-1에서 봤듯 요청은 화면을 거치지 않고도 직접 보낼 수 있어요. 그래서 서버도 반드시 다시 검사해요. FORIF API 서버도 입력이 잘못되면 `FOR002-400 입력값이 유효하지 않습니다` 같은 오류를 돌려줘요. **화면 검사 = 친절, 서버 검사 = 안전.**

## 5. CSS 규칙 읽기

```css
.study-card {
  padding: 16px;
  border-radius: 12px;
  background: white;
}
```

| 부분 | 이름 | 뜻 |
| --- | --- | --- |
| `.study-card` | **선택자** | 어떤 상자를 꾸밀지 (class가 study-card인 상자) |
| `padding` | **속성** | 무엇을 바꿀지 (안쪽 여백) |
| `16px` | **값** | 얼마나 |

| 선택자 모양 | 뜻 |
| --- | --- |
| `button` | 모든 button 태그 |
| `.study-card` | class가 study-card인 것 (`.`은 class) |
| `#intro` | id가 intro인 것 (`#`은 id, 페이지에 하나뿐) |
| `.study-card button` | study-card **안에 있는** button |

### 상자 모델

CSS에서 모든 태그는 **상자**예요. 상자는 네 겹으로 되어 있어요.

```text
┌──────── margin (바깥 여백: 다른 상자와의 거리) ────────┐
│  ┌──────── border (테두리) ────────┐                    │
│  │  ┌──── padding (안쪽 여백) ────┐ │                    │
│  │  │        content (내용)       │ │                    │
│  │  └─────────────────────────────┘ │                    │
│  └──────────────────────────────────┘                    │
└──────────────────────────────────────────────────────────┘
```

> **안에서부터 내용 → 안쪽 여백(padding) → 테두리(border) → 바깥 여백(margin)**

> [!ASK]
> padding이랑 margin이 헷갈려요.
>
> 액자로 생각해 보세요. **padding은 그림과 액자 틀 사이의 흰 여백**(액자 안쪽), **margin은 액자와 옆 액자 사이의 벽 공간**(액자 바깥)이에요. 버튼 글자 주변이 답답하면 padding을, 버튼끼리 너무 붙어 있으면 margin을 늘려요.

## 6. 배치: Flexbox와 Grid

여러 상자를 **어떻게 늘어놓을지**는 주로 두 가지로 정해요.

| | Flexbox | Grid |
| --- | --- | --- |
| 방향 | **한 줄** (가로 또는 세로) | **바둑판** (가로 × 세로) |
| 잘 맞는 곳 | 메뉴 줄, 버튼 나란히, 카드 안 정렬 | 카드 목록, 페이지 전체 틀 |
| 핵심 단어 | `display: flex`, `gap`, `justify-content`, `align-items` | `display: grid`, `grid-template-columns` |

```css
.study-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);  /* 같은 너비로 세 칸 */
  gap: 16px;                               /* 칸 사이 간격 */
}
```

> [!ASK]
> 휴대폰에서 세 칸이면 너무 좁지 않아요?
>
> 그래서 **화면 너비에 따라 다르게** 써요. "넓으면 세 칸, 좁으면 한 칸"처럼요. 이걸 **반응형**이라고 해요(①-13). AI에게 화면을 시킬 때 "모바일에서는 한 칸"을 꼭 같이 말하세요. 말 안 하면 데스크톱 기준으로만 만드는 경우가 많아요.

## 7. Tailwind CSS 읽기 (FORIF가 쓰는 방식)

FORIF의 화면은 **Tailwind CSS**를 써요. CSS 파일에 규칙을 따로 쓰는 대신, **짧은 class 이름을 태그에 바로 붙이는** 방식이에요.

```html
<article class="rounded-xl bg-white p-4 shadow-sm">
  <h3 class="text-lg font-bold">웹 개발 입문</h3>
  <button class="mt-3 w-full rounded-lg bg-black py-2 text-white">신청하기</button>
</article>
```

*(설명용 예시 코드예요. 실제 FORIF 코드와 다릅니다.)*

| class | 뜻 | 일반 CSS로 쓰면 |
| --- | --- | --- |
| `p-4` | 안쪽 여백 4칸 | `padding: 16px` |
| `mt-3` | 위쪽 바깥 여백 3칸 | `margin-top: 12px` |
| `rounded-xl` | 모서리 크게 둥글게 | `border-radius: …` |
| `bg-black` / `text-white` | 배경 검정 / 글자 흰색 | `background` / `color` |
| `text-lg` / `font-bold` | 글자 조금 크게 / 굵게 | `font-size` / `font-weight` |
| `w-full` | 너비 꽉 채우기 | `width: 100%` |
| `md:grid-cols-3` | **중간 화면 이상에서** 세 칸 | 반응형 규칙 |

> [!ASK]
> class가 길어서 지저분해 보여요. 왜 이렇게 써요?
>
> 처음엔 그래 보여요. 장점은 **태그만 보면 모양이 다 보인다**는 거예요. CSS 파일을 따로 열어 "이 class가 어디서 뭘 바꾸지?" 찾을 필요가 없어요. 또 정해진 간격·색만 쓰니 **사이트 전체의 모양이 일정**해져요. AI도 Tailwind를 아주 잘 써서 바이브 코딩과 궁합이 좋아요. 읽는 요령은 **앞부분(p, m, bg, text, rounded)이 무엇, 뒷부분(4, lg, black)이 얼마나**예요.

## 8. 정리

> [!BOARD]
> **HTML 읽기:** ==blue:태그==(무엇) · ==blue:속성==(설정) · ==blue:내용== · 들여쓰기 = 부모·자식
>
> **CSS 읽기:** ==blue:선택자==(누구를) · ==blue:속성==(무엇을) · ==blue:값==(얼마나) · 상자 모델(내용→padding→border→margin) · 한 줄은 Flex, 바둑판은 Grid
>
> **Tailwind:** 앞은 무엇(p·m·bg·text), 뒤는 얼마나(4·lg·black), `md:`는 화면 크기 조건

## 확인 문제

> [!QUIZ]
> 신청 버튼을 `<div onClick={…}>신청</div>`로 만들었다. 무엇이 문제인가?
>
> **A.** 마우스로 클릭할 수 없다
>
> **B.** 키보드로 누를 수 없고 화면 읽기 프로그램이 버튼으로 알려 주지 않는다
>
> **C.** CSS를 적용할 수 없다
>
> **D.** 서버에 요청을 보낼 수 없다

> [!ANSWER]
> B. 키보드로 누를 수 없고 화면 읽기 프로그램이 버튼으로 알려 주지 않는다
>
> **해설** — `div`는 의미 없는 상자라 버튼의 기본 기능(키보드 조작, "버튼"이라는 정보)이 없다. 마우스 클릭과 CSS, 요청 보내기는 div로도 된다. 동작은 `<button>`으로 만든다.

> [!QUIZ]
> 버튼 글자 주변이 답답해 보일 때와, 버튼 두 개가 너무 붙어 있을 때 각각 무엇을 늘려야 하는가?

> [!ANSWER]
> 글자 주변이 답답하면 **padding(안쪽 여백)**, 버튼끼리 붙어 있으면 **margin(바깥 여백)**(또는 부모의 `gap`)을 늘린다.

> [!QUIZ]
> 폼에 `required`가 있으면 서버에서 입력값을 다시 검사하지 않아도 되는가? 이유를 쓰시오.

> [!ANSWER]
> 아니다. `required`는 **브라우저가 해 주는 편의 검사**일 뿐이고, 요청은 화면을 거치지 않고 직접 보낼 수 있다. 그래서 서버가 반드시 다시 검사해야 한다(FORIF: `FOR002-400 입력값이 유효하지 않습니다`).

> [!FLASHCARD]
> Q: CSS 상자 모델을 안쪽부터 바깥쪽으로?
> A: content(내용) → padding(안쪽 여백) → border(테두리) → margin(바깥 여백)

> [!FLASHCARD]
> Q: Flexbox와 Grid의 차이는?
> A: Flexbox는 한 줄(가로 또는 세로) 배치, Grid는 바둑판(가로×세로) 배치

> [!FLASHCARD]
> Q: Tailwind의 p-4, mt-3, md:grid-cols-3은?
> A: 안쪽 여백 4칸(16px), 위쪽 바깥 여백 3칸(12px), 중간 화면 이상에서 세 칸 그리드

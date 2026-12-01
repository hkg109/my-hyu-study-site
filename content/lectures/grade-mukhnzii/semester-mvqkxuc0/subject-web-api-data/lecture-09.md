---
title: "09 · SQL과 ORM(JPA)"
description: "DB에 말을 거는 언어 SQL의 네 동작(SELECT·INSERT·UPDATE·DELETE)과 JOIN을 읽고, Java 객체로 DB를 다루게 해 주는 ORM(JPA)이 그 SQL을 어떻게 대신 만들어 주는지 배웁니다. 트랜잭션, 동시 수정을 막는 version, 느려지는 N+1 문제까지 FORIF 코드로 정리합니다."
order: 9
published: true
duration: 40
tags: [웹개발, SQL, ORM, JPA, 트랜잭션, N+1, QueryDSL, FORIF]
objectives:
  - SELECT·INSERT·UPDATE·DELETE와 WHERE·JOIN이 들어간 SQL을 읽는다.
  - ORM이 객체 코드를 SQL로 바꿔 주는 원리와 장단점을 설명한다.
  - 트랜잭션이 여러 작업을 하나로 묶어 지키는 이유를 말한다.
  - version으로 동시 수정을 막는 법과 N+1 문제를 설명한다.
---

## 이 강의를 읽으면

> [!CONCEPT]
> **한 문장 목표:** `study.approve()` 한 줄이 **실제로 DB에 어떤 SQL로 전달되는지** 설명하고, AI가 쓴 SQL·JPA 코드를 대략 읽을 수 있다.

②-8에서 표를 봤어요. 이제 그 표에 **말을 거는 법**이에요. 직접 말하는 언어가 **SQL**, Java로 대신 말해 주는 통역사가 **ORM(JPA)**이에요.

## 1. SQL 네 동작

> [!CONCEPT]
> **SQL** — 관계형 DB에 일을 시키는 언어. 영어 문장처럼 "무엇을 / 어디서 / 어떤 조건으로"를 적는다.

| 동작 | SQL | HTTP 메서드와 짝 (②-2) |
| --- | --- | --- |
| 읽기 | `SELECT study_name FROM tb_study WHERE act_year = 2025;` | GET |
| 넣기 | `INSERT INTO tb_study_tag (name) VALUES ('C++');` | POST |
| 고치기 | `UPDATE tb_study SET study_status = 'APPROVED' WHERE study_id = 12;` | PATCH·PUT |
| 지우기 | `DELETE FROM tb_study_tag_mapping WHERE study_id = 12;` | DELETE |

*(SQL 예시는 설명용으로 단순화했어요.)*

> [!TRAP]
> ==red:WHERE 없는 UPDATE·DELETE==는 **표 전체**를 바꾸거나 지워요. `UPDATE tb_study SET study_status = 'APPROVED';`는 모든 스터디를 승인해 버려요. 운영 DB에 직접 SQL을 칠 일이 생기면 **먼저 같은 WHERE로 SELECT** 해서 몇 줄이 걸리는지 확인하고, 백업을 확인한 뒤에 해요.

## 2. JOIN: 표를 이어서 읽기

②-8에서 표를 나눴으니, 읽을 땐 다시 **이어 붙여야** 해요.

```sql
SELECT s.study_name, t.name
FROM tb_study s
JOIN tb_study_tag_mapping m ON m.study_id = s.study_id
JOIN tb_study_tag t        ON t.tag_id   = m.tag_id
WHERE s.act_year = 2025;
```

| 줄 | 뜻 |
| --- | --- |
| `FROM tb_study s` | 스터디 표에서 시작 (`s`는 별명) |
| `JOIN … ON m.study_id = s.study_id` | 연결표에서 **번호가 같은 줄**을 옆에 붙임 |
| `JOIN … ON t.tag_id = m.tag_id` | 태그 표도 붙임 → 태그 이름을 얻음 |
| `WHERE` | 2025년만 |

> [!ASK]
> 표를 나눠 놓고 다시 붙이면 번거롭잖아요. 처음부터 한 표면 JOIN이 필요 없지 않아요?
>
> 맞아요, 읽기는 조금 번거로워져요. 대신 ②-8에서 본 것처럼 **고칠 땐 한 곳만** 고치면 되고 규칙도 지킬 수 있어요. DB는 JOIN을 아주 잘하도록 만들어져 있어서, 번호(키)로 잇는 JOIN은 빨라요. "**저장은 나눠서, 읽을 땐 이어서**"가 관계형 DB의 기본 사고방식이에요.

## 3. ORM: 객체로 말하면 SQL로 통역

[![왼쪽 Java 코드에서 스터디를 꺼내 approve를 부르면 JPA가 SELECT와 version 조건이 붙은 UPDATE SQL로 바꿔 MySQL에 보내는 그림](/materials/diagrams/web-22-orm.svg)](/materials/diagrams/web-22-orm.svg)

*그림 1 · ORM이 객체 코드를 SQL로 바꾸는 모습 — 누르면 크게 볼 수 있습니다.*

> [!CONCEPT]
> **ORM (Object-Relational Mapping)** — 프로그램의 **객체**와 DB의 **표**를 짝지어, 객체를 다루면 SQL을 대신 만들어 주는 도구. Java에서는 **JPA**(구현체 Hibernate)가 대표적이다.

FORIF의 `Study` 클래스에는 이런 표시가 붙어 있어요.

| 표시 | 뜻 |
| --- | --- |
| `@Entity`, `@Table` | 이 클래스 = `tb_study` 표 |
| `@ManyToOne` | 멘토(User)와 N:1로 이어짐 |
| `@Enumerated(EnumType.STRING)` | 상태를 `'APPROVED'` 같은 글자로 저장 |
| `@Version` | 동시 수정 감지용 번호 (아래 5절) |

> [!ASK]
> `save()`를 안 불렀는데 어떻게 저장돼요? 그림에 "안 불러도 저장된다"고 쓰여 있던데요.
>
> JPA는 DB에서 꺼낸 객체를 **지켜보고** 있어요. 일(트랜잭션)이 끝나는 순간 "꺼낼 때와 지금이 달라진 칸"을 찾아 **UPDATE를 알아서** 보내요. 이걸 **변경 감지**라고 해요. 그래서 Service에서는 `study.approve()`만 부르면 돼요.
>
> 편하지만 함정도 있어요. **트랜잭션 안에서 실수로 값을 바꾸면 그것도 저장돼요.** "화면에 보여 주려고 잠깐 이름을 바꿨는데 DB까지 바뀌었다" 같은 일이 생길 수 있어요.

> [!ASK]
> ORM이 있으면 SQL은 몰라도 되나요?
>
> **읽을 줄은 알아야 해요.** ORM이 만든 SQL이 느리거나 이상할 때(아래 N+1) 원인을 찾으려면 SQL을 봐야 하거든요. FORIF도 단순한 건 JPA 메서드 이름(`findByActYearAndActSemester…`)이나 `@Query`로, **조건이 많은 목록 검색**(연도·학기·난이도·태그·검색어·커서)은 **QueryDSL**이라는 도구로 조건을 조립해요. 결국 다 SQL로 바뀌어요.

## 4. 트랜잭션: 전부 아니면 전무

> [!CONCEPT]
> **트랜잭션** — 여러 DB 작업을 **한 묶음**으로 처리해, **전부 성공하거나 전부 없던 일**이 되게 하는 것. Spring에서는 메서드에 `@Transactional`을 붙인다.

| 예: 스터디 승인 | 트랜잭션 없이 | 트랜잭션 안에서 |
| --- | --- | --- |
| ① 상태 → APPROVED | 저장됨 | — |
| ② 모집 상태 채우기 | **여기서 오류** | 오류 |
| 결과 | 승인은 됐는데 모집 상태는 비어 있음 (어중간) | **①도 취소** → 처음 상태 그대로 |

> [!ASK]
> 어중간한 상태가 그렇게 큰일이에요?
>
> 계좌 이체를 생각해 봐요. "내 계좌에서 빼기"는 됐는데 "상대 계좌에 넣기"에서 실패하면 돈이 사라져요. FORIF에서도 "신청서 저장은 됐는데 신청 인원 반영은 실패"면 정원 계산이 틀어져요. 트랜잭션은 이런 **반쪽짜리 상태를 원천 차단**해요. 그래서 ②-7에서 Service가 트랜잭션을 맡는다고 했어요.

## 5. 동시에 고치면: version

운영진 두 명이 **같은 스터디**를 거의 동시에 열었어요. A는 승인, B는 반려를 눌렀어요. 아무 장치가 없으면 **나중에 저장한 사람이 앞사람 결과를 덮어써요.** 둘 다 "성공"이라고 보는데 결과는 하나만 남죠.

FORIF `tb_study`에는 `version` 칸이 있어요 (`@Version`).

| 순서 | A | B |
| --- | --- | --- |
| 1 | version 3인 스터디를 읽음 | version 3인 스터디를 읽음 |
| 2 | `UPDATE … SET version = 4 WHERE … AND version = 3` → **성공** | |
| 3 | | `UPDATE … WHERE … AND version = 3` → **0줄** (이미 4) → **충돌!** |

> [!ASK]
> 충돌 나면 B는 어떻게 돼요?
>
> B의 요청은 실패로 끝나고, 화면은 "다른 사람이 먼저 바꿨어요. 새로고침 후 다시 확인해 주세요"를 띄우면 돼요. **조용히 덮어쓰는 것보다 시끄럽게 실패하는 게 훨씬 낫다**는 생각이에요. 이 방식을 **낙관적 잠금**이라고 해요 — "충돌은 드물 테니 미리 잠그지 말고, 저장할 때만 확인하자".

## 6. 느려지는 함정: N+1

스터디 목록 20개를 보여 주며 각 스터디의 태그도 보여 준다고 해 봐요.

| 방식 | SQL 횟수 |
| --- | --- |
| 목록 1번 + **스터디마다 태그 1번씩** | 1 + 20 = **21번** |
| 목록과 태그를 **한 번에 JOIN** | **1~2번** |

> [!CONCEPT]
> **N+1 문제** — 목록 1번을 읽은 뒤 항목 N개마다 연결된 데이터를 또 읽느라 SQL이 N+1번 나가는 문제. ORM이 연결 데이터를 **필요할 때 늦게 불러오는(LAZY)** 설정에서 자주 생긴다.

FORIF는 `LEFT JOIN FETCH s.tags`처럼 **"태그도 같이 가져와"**를 명시하거나, 여러 스터디를 **번호 목록으로 한 번에**(`WHERE s.id IN (…)`) 불러와 이를 피해요.

> [!ASK]
> 21번이면 그렇게 느려요? 컴퓨터는 빠르잖아요.
>
> 한 번은 빨라도 **DB까지 왕복하는 시간**이 쌓여요. 20개면 티가 안 나다가, 100개 목록에 부원 수백 명이 동시에 보면 SQL이 수만 번 나가요. 개발할 때는 데이터가 적어 **멀쩡해 보이다가 운영에서 갑자기 느려지는** 대표적인 문제라, 목록 API를 만들 땐 꼭 "SQL이 몇 번 나가나"를 확인해요.

> [!EXAMPLE]
> **AI에게 목록 조회 코드를 시킬 때**
>
> "스터디 목록에 멘토 이름과 태그를 함께 보여 줘야 해. JPA로 짜되 **N+1이 생기지 않게** fetch join이나 IN 조회로 한 번에 가져와 줘. 만든 뒤에 **실행되는 SQL 개수**를 테스트에서 확인하는 방법도 알려 줘. 상태를 바꾸는 메서드는 Service의 `@Transactional` 안에서만 부르게 해 줘."

## 7. 정리

> [!BOARD]
> ==blue:SQL== = SELECT·INSERT·UPDATE·DELETE + WHERE·JOIN · ==red:WHERE 없는 UPDATE·DELETE 주의== · ==blue:ORM(JPA)== = 객체 ↔ 표, 변경 감지로 UPDATE 자동 · 복잡한 검색은 QueryDSL · ==blue:트랜잭션== = 전부 아니면 전무 · ==blue:version== = 동시 수정 덮어쓰기 방지 · ==blue:N+1== = 목록에서 SQL 폭발 → JOIN FETCH·IN

## 확인 문제

> [!QUIZ]
> 운영진 두 명이 같은 스터디를 동시에 승인·반려했을 때, 뒤에 저장한 쪽이 앞의 결과를 조용히 덮어쓰지 않게 막는 장치는?
>
> **A.** JOIN
>
> **B.** version 칸을 이용한 낙관적 잠금
>
> **C.** N+1
>
> **D.** WHERE 없는 UPDATE

> [!ANSWER]
> B. version 칸을 이용한 낙관적 잠금
>
> **해설** — UPDATE에 `AND version = (읽을 때 값)` 조건이 붙어, 그사이 다른 사람이 먼저 바꿨다면 0줄이 바뀌고 충돌로 알려 준다.

> [!QUIZ]
> 스터디 승인 중 "상태 변경"은 저장됐는데 "모집 상태 채우기"에서 오류가 났다. 트랜잭션이 있을 때와 없을 때 결과를 비교하시오.

> [!ANSWER]
> 트랜잭션이 **없으면** 상태만 승인으로 바뀐 **어중간한 상태**가 남는다. 트랜잭션이 **있으면** 묶음 전체가 취소되어 **승인 전 상태 그대로** 남는다.

> [!QUIZ]
> 스터디 20개 목록을 보여 주는데 SQL이 21번 나간다. 이 문제의 이름과 해결 방법을 쓰시오.

> [!ANSWER]
> **N+1 문제**. 목록 1번 + 스터디마다 연결 데이터(태그 등)를 1번씩 더 읽어서 생긴다. **JOIN FETCH**로 함께 가져오거나, 번호 목록으로 **IN 조회 한 번**에 불러와 해결한다.

> [!FLASHCARD]
> Q: ORM(JPA)의 "변경 감지"란?
> A: 트랜잭션 안에서 DB에서 꺼낸 객체의 값이 바뀌면, 트랜잭션이 끝날 때 JPA가 바뀐 칸을 찾아 UPDATE SQL을 자동으로 보내는 것.

> [!FLASHCARD]
> Q: 트랜잭션을 한 줄로?
> A: 여러 DB 작업을 한 묶음으로, 전부 성공하거나 전부 없던 일로.

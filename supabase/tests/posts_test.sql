-- 블로그 글 테이블 권한과 제약 테스트. 실행: npx supabase test db
begin;
select plan(8);

set local role service_role;
insert into public.posts (id, draft) values ('b1000000-0000-0000-0000-000000000001', '{"title":"비공개","body":""}');
select is((select revision from public.posts where id = 'b1000000-0000-0000-0000-000000000001'), 1, '서버 키로 글을 만들 수 있다');
select throws_ok($$update public.posts set live = '{"title":"t"}' where id = 'b1000000-0000-0000-0000-000000000001'$$, '23514', null, '주소와 날짜 없이는 발행할 수 없다');
select lives_ok($$update public.posts set live = draft, slug = 'first-post', published_at = now() where id = 'b1000000-0000-0000-0000-000000000001'$$, '주소가 있으면 발행된다');
select throws_ok($$insert into public.posts (draft, slug) values ('{}', 'first-post')$$, '23505', null, '같은 주소를 두 번 쓸 수 없다');
select throws_ok($$insert into public.posts (draft, slug) values ('{}', '../x')$$, '23514', null, '이상한 주소는 막힌다');
reset role;

set local role anon;
select throws_ok('select * from public.posts', '42501', null, '방문자 키로는 읽지 못한다');
reset role;
set local role authenticated;
select throws_ok('select * from public.posts', '42501', null, '로그인한 사용자도 읽지 못한다');
select throws_ok($$insert into public.posts (draft) values ('{}')$$, '42501', null, '로그인한 사용자도 쓰지 못한다');
reset role;

select * from finish();
rollback;

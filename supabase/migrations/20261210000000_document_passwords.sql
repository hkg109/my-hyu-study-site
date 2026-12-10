-- 관리자 비밀번호 목록과 강의 잠금.
--
-- 1) 관리자가 정한 비밀번호를 관리자 화면에서 다시 볼 수 있게, 해시 옆에 암호문도 둔다.
--    암호화·복호화는 서버(AUTH_SECRET에서 만든 키)만 한다. DB에는 평문이 없고, practice_keys는
--    여전히 어떤 클라이언트 역할도 읽지 못한다(정책 없음). 비밀번호를 암호문 없이 바꾸면 암호문은 지워진다.
alter table public.practice_keys add column password_cipher text;

drop function public.set_practice_password(text, text);
create function public.set_practice_password(p_key text, p_password text, p_cipher text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not (private.is_admin() or (select auth.role()) = 'service_role') then
    raise exception '관리자만 비밀번호를 바꿀 수 있습니다.' using errcode = '42501';
  end if;
  if p_password is null or length(p_password) < 4 or length(p_password) > 100 then
    raise exception '비밀번호는 4~100자로 입력해 주세요.' using errcode = '22023';
  end if;
  insert into public.practice_keys (key, password_hash, locked, password_cipher)
  values (p_key, extensions.crypt(p_password, extensions.gen_salt('bf')), false, p_cipher)
  on conflict (key) do update set password_hash = excluded.password_hash, locked = false,
    password_cipher = excluded.password_cipher, updated_at = now();
end;
$$;
revoke all on function public.set_practice_password(text, text, text) from public, anon;
grant execute on function public.set_practice_password(text, text, text) to authenticated, service_role;

-- 2) 강의도 비밀번호로 잠글 수 있다. 강의는 access_key가 있을 때만 잠기고(없으면 공개),
--    족보는 지금처럼 access_key가 없으면 'default'를 쓴다.
create function public.verify_document_password(p_document_id uuid, p_password text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select k.password_hash = extensions.crypt(p_password, k.password_hash)
    from public.documents d
    join public.practice_keys k
      on k.key = case when d.kind = 'practice' then coalesce(d.access_key, 'default') else d.access_key end
    where d.id = p_document_id and d.published
  ), false)
$$;
revoke all on function public.verify_document_password(uuid, text) from public;
grant execute on function public.verify_document_password(uuid, text) to anon, authenticated, service_role;

-- 잠긴 강의의 본문은 공개 키(anon)로도 읽을 수 없게 한다.
drop policy "bodies: published lectures or admin" on public.document_bodies;
create policy "bodies: published open lectures or admin" on public.document_bodies for select to anon, authenticated
  using (
    private.is_admin()
    or exists (select 1 from public.documents d where d.id = document_id and d.published and d.kind = 'lectures' and d.access_key is null)
  );

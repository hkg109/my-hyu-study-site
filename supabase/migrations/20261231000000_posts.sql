-- 기술 블로그 글. 쓰는 중인 내용(draft)과 공개된 내용(live)을 따로 둔다:
-- 자동 저장은 draft만 바꾸고, "발행"을 눌러야 draft가 live로 복사된다.
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  draft jsonb not null check (jsonb_typeof(draft) = 'object' and length(coalesce(draft ->> 'body', '')) <= 500000),
  live jsonb check (jsonb_typeof(live) = 'object'),
  -- 저장할 때마다 1씩 오른다. 두 창에서 같은 글을 고칠 때 나중 저장이 먼저 것을 덮어쓰지 않게 한다.
  revision integer not null default 1,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (live is null or (slug is not null and published_at is not null))
);

create index posts_published on public.posts (published_at desc) where live is not null;

-- 정책 없음 = 브라우저 키로는 아무도 읽거나 쓰지 못한다. 서버(secret key)만 쓴다.
alter table public.posts enable row level security;
revoke all on public.posts from anon, authenticated;
grant select, insert, update, delete on public.posts to service_role;

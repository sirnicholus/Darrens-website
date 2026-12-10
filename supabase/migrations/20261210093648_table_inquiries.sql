-- A row is a received table inquiry, not a confirmed booking.
-- The three request times are preferences. They do not record availability.

create table public.table_inquiries (
  id bigint generated always as identity primary key,
  idempotency_key uuid not null,
  visit_date date not null,
  requested_time text not null,
  party_size text not null,
  guest_name text not null,
  guest_email text not null,
  received_at timestamptz not null default now(),
  constraint table_inquiries_idempotency_key_key unique (idempotency_key),
  constraint table_inquiries_requested_time_check
    check (requested_time in ('7:00 PM', '8:30 PM', '10:00 PM')),
  constraint table_inquiries_party_size_check
    check (party_size in ('2 guests', '3 guests', '4 guests', '5 guests', '6+ guests')),
  constraint table_inquiries_guest_name_check
    check (char_length(guest_name) between 1 and 120 and guest_name = btrim(guest_name)),
  constraint table_inquiries_guest_email_check
    check (
      char_length(guest_email) between 6 and 254
      and guest_email = lower(guest_email)
      and position('@' in guest_email) > 1
      and guest_email !~ '[[:space:]]'
    )
);

comment on table public.table_inquiries is
  'Received table requests. A stored row is an inquiry, not a confirmed booking.';

alter table public.table_inquiries enable row level security;

revoke all on table public.table_inquiries from public, anon, authenticated;
revoke all on sequence public.table_inquiries_id_seq from public, anon, authenticated;

grant select, insert on table public.table_inquiries to service_role;
grant usage, select on sequence public.table_inquiries_id_seq to service_role;

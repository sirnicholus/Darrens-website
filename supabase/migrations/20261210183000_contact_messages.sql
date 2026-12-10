-- A row is a received contact message, not a table inquiry or a confirmed booking.
-- The browser never writes this table. The server uses the service role.

create table public.contact_messages (
  id bigint generated always as identity primary key,
  idempotency_key uuid not null,
  guest_name text not null,
  guest_email text not null,
  message text not null,
  received_at timestamptz not null default now(),
  constraint contact_messages_idempotency_key_key unique (idempotency_key),
  constraint contact_messages_guest_name_check
    check (char_length(guest_name) between 1 and 120 and guest_name = btrim(guest_name)),
  constraint contact_messages_guest_email_check
    check (
      char_length(guest_email) between 6 and 254
      and guest_email = lower(guest_email)
      and position('@' in guest_email) > 1
      and guest_email !~ '[[:space:]]'
    ),
  constraint contact_messages_message_check
    check (
      char_length(message) between 1 and 2000
      and message = btrim(message, E' \t\n\r')
    )
);

comment on table public.contact_messages is
  'Received contact notes. A stored row is a message, not a table inquiry or a confirmed booking.';

alter table public.contact_messages enable row level security;

revoke all on table public.contact_messages from public, anon, authenticated;
revoke all on sequence public.contact_messages_id_seq from public, anon, authenticated;

grant select, insert on table public.contact_messages to service_role;
grant usage, select on sequence public.contact_messages_id_seq to service_role;

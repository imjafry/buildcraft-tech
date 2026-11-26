#!/usr/bin/env bash
# Creates a local admin login: create-admin.sh email password
set -euo pipefail
psql -h 127.0.0.1 -U postgres -d "${PGDATABASE:-buildcraft}" -v ON_ERROR_STOP=1 -q <<SQL
insert into auth.users (email, encrypted_password, raw_user_meta_data)
values ('$1', encode(extensions.digest('local:' || '$2', 'sha256'), 'hex'), '{"full_name":"Local Admin"}')
on conflict (email) do update set encrypted_password = excluded.encrypted_password;
insert into public.user_roles (user_id, role) select id, 'admin' from auth.users where email = '$1' on conflict do nothing;
SQL
echo "Admin $1 ready."

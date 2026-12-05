UPDATE auth.users
SET encrypted_password = crypt('Revven-Temp-2026!', gen_salt('bf')),
    updated_at = now()
WHERE email = 'katiecopeland76@yahoo.com';
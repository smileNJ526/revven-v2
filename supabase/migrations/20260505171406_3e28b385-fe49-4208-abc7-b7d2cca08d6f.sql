UPDATE auth.users 
SET encrypted_password = crypt('12345678', gen_salt('bf')),
    updated_at = now()
WHERE id = '6c866b00-3808-4663-b357-0ba1713a2808';
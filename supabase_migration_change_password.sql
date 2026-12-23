-- Kullanıcının kendi şifresini değiştirmesi (mevcut şifreyle doğrulanır)
CREATE OR REPLACE FUNCTION public.change_own_password(p_user_id uuid, p_old_password text, p_new_password text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE h text;
BEGIN
  SELECT password_hash INTO h FROM public.users WHERE id = p_user_id;
  IF h IS NULL THEN RAISE EXCEPTION 'Kullanıcı bulunamadı'; END IF;
  -- bcryptjs $2b$ ve pgcrypto $2a$ aynı algoritma; karşılaştırma için normalize et
  h := '$2a$' || substr(h, 5);
  IF extensions.crypt(p_old_password, h) <> h THEN RAISE EXCEPTION 'Mevcut şifre hatalı'; END IF;
  IF length(p_new_password) < 4 THEN RAISE EXCEPTION 'Şifre en az 4 karakter olmalı'; END IF;
  UPDATE public.users
  SET password_hash = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10))
  WHERE id = p_user_id;
END $$;

GRANT EXECUTE ON FUNCTION public.change_own_password(uuid, text, text) TO anon, authenticated;
